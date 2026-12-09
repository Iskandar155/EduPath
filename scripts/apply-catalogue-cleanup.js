// ARCHIVE ONLY. Requires explicit user approval for the exact dry-run hash.
// Never rewrites history, deletes rows or migrates foreign keys.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {hash} from '../server/catalogue.js';
import {protectedState} from './catalogue-audit-lib.js';
import {verifyBackup} from './verify-backup.js';
const db=new PrismaClient(),arg=k=>process.argv.find(a=>a.startsWith(`--${k}=`))?.slice(k.length+3);
try{
  const p=JSON.parse(await fs.readFile('docs/catalogue-cleanup/cleanup-dry-run.json','utf8')),{planHash,...content}=p;
  assert.equal(hash(content),planHash);assert.equal(arg('approved-plan'),planHash,'Separate approval for this exact plan is required.');
  assert.equal(p.deletions.length,0);assert.equal(p.relationshipMigrations.length,0);
  const backup=await verifyBackup(arg('backup'));
  const result=await db.$transaction(async tx=>{
    const prior=await tx.programmeImportLog.findFirst({where:{mode:'CATALOGUE_ARCHIVE_ONLY',manifestHash:planHash}});
    if(prior)return {alreadyApplied:true,archived:prior.summary.archived,deleted:0,migratedReferences:0,protectedDataUnchanged:true};
    const before=await protectedState(tx),archived=[];
    for(const row of p.archives){
      assert.equal(row.action,'ARCHIVE_ONLY');assert.equal(row.classification,'CONFIRMED_IDENTITY_ARCHIVE_PROPOSED');
      const old=await tx.degreeProgramme.findUnique({where:{id:row.programmeId},include:{provider:true,university:true}}),keep=await tx.degreeProgramme.findUnique({where:{id:row.candidateRetainedId},include:{provider:true,university:true}});
      assert.equal(hash(old),row.expectedVersion,'Archive source changed; regenerate and review plan.');assert.equal(hash(keep),row.retainedVersion,'Retained programme changed; regenerate and review plan.');
      assert.equal(old.universityId,keep.universityId);assert.equal(keep.status,'ACTIVE');assert.ok(keep.officialCode);
      assert.equal((await tx.degreeProgramme.updateMany({where:{id:old.id,updatedAt:old.updatedAt,status:old.status},data:{status:'INACTIVE',catalogueMetadata:{...old.catalogueMetadata,catalogueReview:{classification:'DUPLICATE',retainedProgrammeId:keep.id,sourceUrl:row.sourceUrl,archivedAt:new Date().toISOString(),planHash}}}})).count,1);
      archived.push(old.id);
    }
    const after=await protectedState(tx);assert.deepEqual(after,before,'Historical/student data changed; rollback');
    await tx.programmeImportLog.create({data:{actor:'explicit-user-approval',mode:'CATALOGUE_ARCHIVE_ONLY',manifestHash:planHash,summary:{plan:p,archived,protectedBefore:before,protectedAfter:after,backup:{path:backup.path,sha256:backup.sha256}}}});
    return {archived,deleted:0,migratedReferences:0,protectedDataUnchanged:true};
  },{timeout:120000});
  await fs.writeFile('docs/catalogue-cleanup/cleanup-result.json',JSON.stringify(result,null,2));console.log(result);
}finally{await db.$disconnect();}
