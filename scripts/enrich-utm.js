// Explicitly approved, scoped enrichment of the 56 newly imported UTM records.
// Default is read-only. IDs, legacy records and recommendation snapshots survive.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { hash } from '../server/catalogue.js';
const db=new PrismaClient();
try {
  const preview=JSON.parse(await fs.readFile('docs/utm-enrichment-preview.json','utf8'));
  const file=await fs.readFile('tmp/pdfs/utm-requirements.pdf');
  const sourceHash=hash(file.toString('base64'));
  const rows=[];
  for(const row of preview.rows) {
    const matches=await db.degreeProgramme.findMany({where:{provider:{code:'UTM'},level:'BACHELOR_DEGREE',
      catalogueMetadata:{path:'$.sourceIdentity',equals:row.sourceIdentity}}});
    if(matches.length!==1 || !row.proposedOfficialCode || row.status!=='MATCH_REQUIRES_APPROVAL')throw new Error('Non-unique or unreviewed match.');
    const p=matches[0];
    if(p.officialCode && p.officialCode!==row.proposedOfficialCode)throw new Error('Conflicting existing official code.');
    if(p.name!==row.currentName && p.name!==row.officialName)throw new Error('Name changed since preview. Review again.');
    rows.push({id:p.id,code:row.proposedOfficialCode,name:row.officialName,oldName:p.name,oldCode:p.officialCode,updatedAt:p.updatedAt});
  }
  if(rows.length!==56 || new Set(rows.map(r=>r.id)).size!==56 || new Set(rows.map(r=>r.code)).size!==56)throw new Error('Expected exactly 56 unique programmes.');
  console.log(JSON.stringify({mode:process.argv.includes('--apply-approved')?'APPROVED_ENRICHMENT':'DRY_RUN',matched:rows.length,
    changes:rows.filter(r=>r.oldCode!==r.code||r.oldName!==r.name).length,source:preview.source},null,2));
  if(process.argv.includes('--apply-approved'))await db.$transaction(async tx=>{
    let updated=0;
    for(const r of rows) {
      if(r.oldCode===r.code&&r.oldName===r.name)continue;
      const p=await tx.degreeProgramme.findUnique({where:{id:r.id}});
      const duplicate=await tx.degreeProgramme.findFirst({where:{providerId:p.providerId,officialCode:r.code,id:{not:p.id}}});
      if(duplicate)throw new Error('Official code already assigned to another record.');
      const changed=await tx.degreeProgramme.updateMany({where:{id:r.id,updatedAt:r.updatedAt},data:{officialCode:r.code,name:r.name,nameBm:r.name,
        catalogueMetadata:{...p.catalogueMetadata,officialIdentityEvidence:{url:preview.source,pages:'14-15 (printed)',verifiedAt:new Date().toISOString(),fileHashBase64:sourceHash}}}});
      if(changed.count!==1)throw new Error('Concurrent edit; transaction cancelled.');
      updated++;
    }
    if(updated)await tx.programmeImportLog.create({data:{actor:'user-approved-utm-enrichment',mode:'ENRICH_UTM_56',manifestHash:hash(preview),
      summary:{updated,source:preview.source,sourceHash,changes:rows.map(({updatedAt,...r})=>r)}}});
    console.log(JSON.stringify({updated,preservedProgrammeIds:true,studentRecordsTouched:0}));
  },{timeout:30000});
}finally{await db.$disconnect();}
