import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {auditCatalogue} from './catalogue-audit-lib.js';
import {hash} from '../server/catalogue.js';
const db=new PrismaClient();
try{
  const audit=await auditCatalogue(db),before=process.argv.includes('--before');
  await fs.mkdir('docs/catalogue-cleanup',{recursive:true});
  await fs.writeFile(`docs/catalogue-cleanup/${before?'before':'after'}-audit.json`,JSON.stringify(audit,null,2));
  if(before||process.argv.includes('--plan')){
    const plan={generatedAt:audit.generatedAt,programmesToInsert:[],requirementsToInsert:[],requirementsToUpdate:[],deletions:[],relationshipMigrations:[],
      archives:audit.duplicateCandidates.filter(d=>d.classification==='CONFIRMED_IDENTITY_ARCHIVE_PROPOSED').map(d=>({...d,action:'ARCHIVE_ONLY',expectedVersion:audit.programmes.find(p=>p.id===d.programmeId).version,retainedVersion:audit.programmes.find(p=>p.id===d.candidateRetainedId).version,relationships:audit.programmes.find(p=>p.id===d.programmeId).relationships})),
      ambiguousDuplicates:audit.duplicateCandidates.filter(d=>d.classification==='MANUAL_REVIEW'),unsupported:[],unresolved:audit.programmes.filter(p=>p.classification==='IDENTITY_UNRESOLVED').map(p=>p.id),missingInformation:audit.programmes.filter(p=>p.gaps.length).map(p=>({programmeId:p.id,gaps:p.gaps})),
      note:'Archive only after separate approval. All historical recommendation FKs and JSON snapshots remain on their original IDs. No deletion, merge, or migration is necessary for archival. Missing requirements are not proof of invalidity. Non-destructive insert/fill preview is a separate file.'};
    plan.planHash=hash(plan);await fs.writeFile('docs/catalogue-cleanup/cleanup-dry-run.json',JSON.stringify(plan,null,2));
  }
  console.log(JSON.stringify({totals:audit.totals,byUniversity:audit.byUniversity,duplicateCandidates:audit.duplicateCandidates,protectedState:audit.protectedState},null,2));
}finally{await db.$disconnect();}
