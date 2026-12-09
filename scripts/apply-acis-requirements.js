import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PrismaClient, Prisma } from '@prisma/client';
import { previewRequirements, importRequirements } from '../server/requirements.js';
import { hash, offeringInclude } from '../server/catalogue.js';
import { isApproved, previewApproval, applyApproval } from '../server/catalogueApproval.js';
import { verifyBackup } from './verify-backup.js';
const db=new PrismaClient(), arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const protectedModels=['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report'];
async function fingerprint(models) {
  const rows={};for(const key of models)rows[key]=await db[key].findMany({orderBy:{id:'asc'}});
  return hash(rows);
}
async function apply(tx,bundle) {
  const proxy=new Proxy(tx,{get(target,key){if(key==='$transaction')return fn=>fn(proxy);const value=target[key];return typeof value==='function'?value.bind(target):value;}});
  const before=await tx.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}), approved=before.filter(isApproved).map(o=>o.id);
  const ids=[...new Set(bundle.manifest.records.map(r=>r.offeringId))];
  assert.deepEqual(before.filter(o=>ids.includes(o.id)&&isApproved(o)).map(o=>o.id),bundle.retainedApprovals);
  const fresh=await previewRequirements(tx,bundle.manifest);
  assert.equal(fresh.previewHash,bundle.preview.previewHash,'Stale preview');
  assert.equal(fresh.counts.REQUIRES_APPROVAL,0,'No existing requirement may be overwritten');
  assert.equal(fresh.counts.DUPLICATE_IN_FILE,0);
  const imported=await importRequirements(proxy,bundle.manifest,fresh.previewHash,'user-approved-ACIS-requirements');
  const selection={ids:bundle.retainedApprovals}, preview=await previewApproval(tx,selection);
  assert.equal(preview.blocked,0);
  const approval=await applyApproval(proxy,selection,preview.previewHash,'user-approved-retain-ACIS-display',true);
  const after=await tx.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
  assert.deepEqual(after.filter(isApproved).map(o=>o.id),approved,'Global publication approval set must remain unchanged');
  assert.equal((await previewRequirements(tx,bundle.manifest)).counts.MATCH,bundle.manifest.records.length);
  return {...imported,revalidated:approval.approved,totalApproved:approved.length};
}
try {
  const bundle=JSON.parse(await fs.readFile('docs/acis-requirements-preview.json','utf8'));
  if(process.argv.includes('--rollback-test')) {
    const models=Prisma.dmmf.datamodel.models.map(m=>m.name[0].toLowerCase()+m.name.slice(1)), before=await fingerprint(models), sentinel=new Error('ROLLBACK_APPROVED_ACIS_TEST');
    let result;
    try {await db.$transaction(async tx=>{result=await apply(tx,bundle);throw sentinel;},{timeout:120000});}catch(e){if(e!==sentinel)throw e;}
    await db.$disconnect();assert.equal(await fingerprint(models),before);
    console.log(JSON.stringify({passed:true,rollback:true,...result,fullDatabaseUnchanged:true}));
  } else if(arg('apply-approved')) {
    assert.equal(arg('apply-approved'),bundle.preview.previewHash);
    const receipt=await verifyBackup(arg('backup')),before=await fingerprint(protectedModels);
    const result=await db.$transaction(tx=>apply(tx,bundle),{timeout:120000});
    await db.$disconnect();assert.equal(await fingerprint(protectedModels),before);
    const report={completedAt:new Date().toISOString(),previewHash:bundle.preview.previewHash,backupHash:receipt.sha256,...result,protectedFingerprintUnchanged:true};
    await fs.writeFile('docs/acis-requirements-result.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
  } else {
    const p=await previewRequirements(db,bundle.manifest);console.log(JSON.stringify({dryRun:true,previewHash:p.previewHash,counts:p.counts}));
  }
} finally {await db.$disconnect();}
