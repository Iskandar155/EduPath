// Narrow, approved update only: official code and faculty. Never rename awards,
// infer current sessions or copy prerequisites. Default is a read-only preview.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { hash, offeringInclude } from '../server/catalogue.js';
import { isApproved,previewApproval,applyApproval } from '../server/catalogueApproval.js';
import { verifyBackup } from './verify-backup.js';
const arg=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const db=new PrismaClient(),file='docs/uthm-code-faculty-preview.json';
async function preview(tx) {
 const evidence=JSON.parse(await fs.readFile('docs/uthm-identity-enrichment-preview.json','utf8'));
 const bytes=await fs.readFile('tmp/pdfs/uthm-book-2026.pdf');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'5e59a19df7daeb41d9bedf7a51d75ee20b513b895e5c015d43e48ed47faa4d1b');
 const rows=[];
 for(const r of evidence.rows.filter(r=>r.matchedProgrammeId)) {
  const p=await tx.degreeProgramme.findUnique({where:{id:r.matchedProgrammeId},include:{provider:true}});
  assert.equal(p.provider.code,'UTHM');assert.equal(p.name,r.currentName);
  assert.ok(!p.officialCode||p.officialCode===r.officialCode,'Conflicting official code');
  const duplicate=await tx.degreeProgramme.findFirst({where:{providerId:p.providerId,officialCode:r.officialCode,id:{not:p.id}}});assert.ok(!duplicate,'Duplicate official code');
  rows.push({id:p.id,name:p.name,internalCode:r.internalCode,updatedAt:p.updatedAt,before:{officialCode:p.officialCode,faculty:p.faculty},after:{officialCode:r.officialCode,faculty:r.proposedFaculty},sourcePage:r.page,
   action:p.officialCode===r.officialCode&&p.faculty===r.proposedFaculty?'MATCH':'UPDATE_REQUIRES_APPROVAL'});
 }
 assert.equal(rows.length,61);assert.equal(new Set(rows.map(r=>r.after.officialCode)).size,61);
 const offerings=await tx.programmeOffering.findMany({where:{programmeId:{in:rows.map(r=>r.id)}},include:offeringInclude});
 const retainedApprovals=offerings.filter(isApproved).map(o=>({id:o.id,programmeId:o.programmeId}));
 return {previewHash:hash({rows,retainedApprovals}),rows,retainedApprovals,source:evidence.source,sourceHash:evidence.rows[0].sourceHash,
  scope:'Official programme code and faculty only; campus, mode, names, prerequisites, identity keys and student history unchanged. Previously approved offerings alone are revalidated atomically; pending offerings remain pending.'};
}
try {
 const current=await preview(db);
 if(!arg('apply-approved')) {
  await fs.writeFile(file,JSON.stringify(current,null,2));
  console.log(JSON.stringify({dryRun:true,previewHash:current.previewHash,updates:current.rows.filter(r=>r.action!=='MATCH').length,retainedApprovals:current.retainedApprovals.length,file}));
 } else {
  const saved=JSON.parse(await fs.readFile(file,'utf8'));
  assert.equal(arg('apply-approved'),saved.previewHash);assert.equal(current.previewHash,saved.previewHash,'Stale preview');await verifyBackup(arg('backup'));
  const result=await db.$transaction(async tx=>{
   const p=await preview(tx);assert.equal(p.previewHash,saved.previewHash,'Concurrent edit');let updated=0;
   for(const row of p.rows.filter(r=>r.action!=='MATCH')) {
    const old=await tx.degreeProgramme.findUnique({where:{id:row.id}});
    const locked=await tx.degreeProgramme.updateMany({where:{id:row.id,updatedAt:row.updatedAt},data:{...row.after,
      catalogueMetadata:{...old.catalogueMetadata,officialIdentityEvidence:{url:p.source,sourceHash:p.sourceHash,page:row.sourcePage,internalCode:row.internalCode,verifiedAt:new Date().toISOString()}},
      updatedAt:new Date(Math.max(Date.now(),old.updatedAt.getTime()+1))}});assert.equal(locked.count,1);updated++;
   }
   // Revalidation is part of this explicitly reviewed update, never blanket approval.
   const transactionDb=new Proxy(tx,{get(target,key){if(key==='$transaction')return fn=>fn(transactionDb);const v=target[key];return typeof v==='function'?v.bind(target):v;}});
   let revalidated=0;
   if(p.retainedApprovals.length){const selection={ids:p.retainedApprovals.map(r=>r.id)},review=await previewApproval(tx,selection);assert.equal(review.blocked,0);
    const applied=await applyApproval(transactionDb,selection,review.previewHash,'user-approved-uthm-identity-revalidation',true);revalidated=applied.approved;}
   await tx.programmeImportLog.create({data:{actor:'user-approved-uthm-identities',mode:'ENRICH_UTHM_IDENTITY',manifestHash:p.previewHash,summary:{updated,revalidated,rows:p.rows,source:p.source,sourceHash:p.sourceHash}}});
   return {updated,revalidated,studentRecordsTouched:0};
  },{timeout:120000});
  await fs.writeFile('docs/uthm-code-faculty-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
}finally{await db.$disconnect();}
