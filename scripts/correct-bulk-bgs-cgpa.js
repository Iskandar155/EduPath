// Correct an omission in this import ONLY; never replace pre-existing criteria.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {load} from 'cheerio';
import {hash} from '../server/catalogue.js';
import {requirementVersion,saveRequirement} from '../server/requirements.js';
import {protectedState} from './catalogue-audit-lib.js';
import {verifyBackup} from './verify-backup.js';
const root='docs/bulk-completion-2026-11-07',db=new PrismaClient();
try{
 const m=JSON.parse(await fs.readFile(root+'/bulk-preview.json','utf8')),baseline=JSON.parse(await fs.readFile(root+'/before.json','utf8'));
 const source=m.sources.find(s=>s.url==='https://space.utm.my/bgs/'),bytes=await fs.readFile(source.file);assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256);
 const text=load(bytes)('body').text().replace(/\s+/g,' ');assert.match(text,/Pass STPM or equivalent with a minimum PNGK of 2\.00/);
 const targets=m.requirements.filter(r=>[508,552].includes(r.offeringId)&&r.requirement.qualificationRoute==='STPM'&&r.requirement.scope==='PROGRAMME_SPECIFIC');assert.equal(targets.length,2);
 const changes=targets.map(r=>({...r,requirement:{...r.requirement,conditions:{...r.requirement.conditions,officialText:'Minimum CGPA (PNGK) 2.00 AND Grade C (NGMP 2.00) in General Studies AND Grade C in two other subjects.',sourcePages:'Main Malaysian entry requirements and FAQ'}}}));
 const correction={reason:'The main BGS entry section explicitly includes CGPA 2.00; the FAQ excerpt omitted it. Add that condition to the two rows newly created by this import.',originalManifestHash:m.manifestHash,changes};const key=hash(correction);
 await fs.writeFile(root+'/bgs-correction-preview.json',JSON.stringify({...correction,hash:key},null,2));
 if(!process.argv.includes('--apply')){console.log('Preview prepared; no database changes');process.exitCode=0;}
 else{
  await verifyBackup(process.argv.find(a=>a.startsWith('--backup='))?.slice(9));
  const result=await db.$transaction(async tx=>{
   if(await tx.programmeImportLog.findFirst({where:{mode:'BULK_SOURCE_CORRECTION',manifestHash:key}}))return{alreadyApplied:true};
   assert.ok(await tx.programmeImportLog.findFirst({where:{mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash:m.manifestHash}}));const protectedBefore=await protectedState(tx);
   for(let i=0;i<targets.length;i++){const r=targets[i];assert.ok(!baseline.offerings.find(o=>o.id===r.offeringId).requirements.some(q=>q.qualificationRoute==='STPM'&&q.scope==='PROGRAMME_SPECIFIC'));
    const current=await tx.programmeEntryRequirement.findUnique({where:{offeringId_qualificationRoute_scope:{offeringId:r.offeringId,qualificationRoute:'STPM',scope:'PROGRAMME_SPECIFIC'}}});assert.deepEqual(current.conditions,r.requirement.conditions);
    await saveRequirement(tx,r.offeringId,changes[i].requirement,'bulk-source-correction',{expectedVersion:requirementVersion(current)});
   }
   assert.deepEqual(await protectedState(tx),protectedBefore);await tx.programmeImportLog.create({data:{mode:'BULK_SOURCE_CORRECTION',manifestHash:key,actor:'bulk-source-review',summary:correction}});return{updated:2,studentDataUnchanged:true};
  });console.log(JSON.stringify(result));
 }
}finally{await db.$disconnect();}
