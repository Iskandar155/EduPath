import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {saveRequirement,requirementManifest} from '../server/requirements.js';
import {verifyBackup} from './verify-backup.js';
import {protectedState} from './catalogue-audit-lib.js';
import {uitmProtectedState} from './uitm-enrichment-safety.js';
const db=new PrismaClient(),arg=k=>process.argv.find(a=>a.startsWith(`--${k}=`))?.slice(k.length+3);
try{
  const preview=JSON.parse(await fs.readFile(arg('preview')||'docs/catalogue-cleanup/enrichment-dry-run.json','utf8')),{manifestHash,...payload}=preview;
  assert.equal(hash(payload),manifestHash,'Preview checksum invalid');
  assert.equal(arg('apply'),manifestHash,'Supply the exact reviewed --apply=<manifestHash>');
  for(const s of preview.sources||[])assert.equal(createHash('sha256').update(await fs.readFile(s.file)).digest('hex'),s.sha256,'Reviewed source changed');
  const backup=await verifyBackup(arg('backup'));
  const result=await db.$transaction(async tx=>{
    if(await tx.programmeImportLog.findFirst({where:{mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash}}))return {alreadyApplied:true,facts:0,codes:0,requirements:0};
    const before=await protectedState(tx),oldRequirements=await tx.programmeEntryRequirement.findMany({orderBy:{id:'asc'}});
    const uitmOnly=preview.scope==='UITM_ONLY',protectedOther=uitmOnly?await uitmProtectedState(tx):null;
    if(uitmOnly){
      assert.deepEqual(protectedOther,preview.protectedState,'Protected baseline changed');
      for(const row of [...preview.facts,...preview.identities,...preview.requirements,...preview.campusOfferings])assert.equal(row.provider,'UiTM','Non-UiTM change refused');
    }
    // Validate the entire snapshot BEFORE any changes; no partial apply.
    for(const r of preview.facts)assert.equal(hash(await tx.programmeOffering.findUnique({where:{id:r.offeringId},include:offeringInclude})),r.expectedOfferingVersion,'Stale offering preview');
    for(const r of preview.identities)assert.equal(hash(await tx.degreeProgramme.findUnique({where:{id:r.programmeId},include:{provider:true,university:true}})),r.expectedVersion,'Stale programme preview');
    const seenCampuses=new Set();
    for(const r of preview.campusOfferings||[]){
      assert.ok(typeof r.campus==='string'&&r.campus.trim(),'A new campus reference requires an explicit campus');
      const p=await tx.degreeProgramme.findUnique({where:{id:r.programmeId},include:{provider:true,university:true}});
      assert.equal(hash(p),r.expectedProgrammeVersion,'Stale campus programme preview');assert.equal(p.provider.code,r.provider);assert.equal(p.name,r.programmeName);
      assert.equal(r.identityKey,hash([p.catalogueKey,r.campus,r.studyMode,r.academicSession,r.intake,r.managingUnit]));
      assert.ok(!seenCampuses.has(r.identityKey),'Duplicate campus in manifest');seenCampuses.add(r.identityKey);
      assert.equal(await tx.programmeOffering.count({where:{OR:[{identityKey:r.identityKey},{programmeId:p.id,campus:r.campus,studyMode:r.studyMode,academicSession:r.academicSession,intake:r.intake,managingUnit:r.managingUnit}]}}),0,'Campus offering already exists');
    }
    for(const row of preview.facts){
      const {expectedOfferingVersion,...r}=row;detailsManifestSchema.parse({version:1,records:[r]});
      const o=await tx.programmeOffering.findUnique({where:{id:r.offeringId},include:offeringInclude});
      assert.equal(o.programme.provider.code,r.provider);assert.equal(o.programme.name,r.programmeName);assert.equal(o.academicSession,r.provenance.academicSession);
      const current=publicCourse(o).facts,details={...o.programme.catalogueMetadata?.offeringDetails?.[o.identityKey]};
      for(const [field,value] of Object.entries(r.facts)){assert.ok(current[field]==null||current[field]==='','Refuse to overwrite an existing fact');details[field]={value,provenance:r.provenance};}
      const changed=await tx.degreeProgramme.updateMany({where:{id:o.programmeId,updatedAt:o.programme.updatedAt},data:{catalogueMetadata:{...o.programme.catalogueMetadata,offeringDetails:{...o.programme.catalogueMetadata?.offeringDetails,[o.identityKey]:details}}}});assert.equal(changed.count,1);
    }
    for(const r of preview.identities){
      const p=await tx.degreeProgramme.findUnique({where:{id:r.programmeId},include:{provider:true}});assert.equal(p.officialCode,null);assert.equal(p.provider.code,r.provider);assert.equal(p.name,r.programmeName);
      assert.equal(await tx.degreeProgramme.count({where:{providerId:p.providerId,officialCode:r.officialCode}}),0,'Code already linked to another programme');
      assert.equal((await tx.degreeProgramme.updateMany({where:{id:p.id,officialCode:null,updatedAt:p.updatedAt},data:{officialCode:r.officialCode,catalogueMetadata:{...p.catalogueMetadata,officialIdentityEvidence:r.evidence}}})).count,1);
    }
    // Validate bounded chunks but apply ALL chunks within this same transaction.
    for(let start=0;start<preview.requirements.length;start+=1500)
      for(const r of requirementManifest.parse({version:1,records:preview.requirements.slice(start,start+1500)}).records)
        await saveRequirement(tx,r.offeringId,r.requirement,'catalogue-safe-enrichment');
    const newOfferings=[];
    for(const r of preview.campusOfferings||[]){
      const s=r.source,sourceKey=hash([s.url,s.sha256]);
      const source=await tx.programmeSource.upsert({where:{identityKey:sourceKey},update:{},create:{identityKey:sourceKey,url:s.url,title:s.title,retrievedAt:new Date(s.checkedAt),contentHash:s.sha256,scope:'Programme-specific campus reference; undated'}});
      const o=await tx.programmeOffering.create({data:{identityKey:r.identityKey,programmeId:r.programmeId,sourceId:source.id,campus:r.campus,studyMode:r.studyMode,academicSession:r.academicSession,intake:r.intake,managingUnit:r.managingUnit,applicationStatus:'UNKNOWN',verificationStatus:'PENDING_VERIFICATION',contentHash:hash(r)}});
      if(r.duration){const ds=r.durationSource||s;
        assert.ok((preview.sources||[]).some(x=>x.url===ds.url&&x.sha256===ds.sha256),'Duration source must be pinned');
        const p=await tx.degreeProgramme.findUnique({where:{id:r.programmeId}}),provenance={sourceUrl:ds.url,sourceTitle:ds.title,sourceHash:ds.sha256,verifiedAt:ds.checkedAt,academicSession:r.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence:r.durationEvidence||r.evidence};
        detailsManifestSchema.parse({version:1,records:[{offeringId:o.id,provider:r.provider,programmeName:r.programmeName,facts:{duration:r.duration},provenance}]});
        assert.equal((await tx.degreeProgramme.updateMany({where:{id:p.id,updatedAt:p.updatedAt},data:{catalogueMetadata:{...p.catalogueMetadata,offeringDetails:{...p.catalogueMetadata?.offeringDetails,[r.identityKey]:{duration:{value:r.duration,provenance}}}}}})).count,1);
      }
      if(r.requirements?.length)for(const row of requirementManifest.parse({version:1,records:r.requirements.map(requirement=>({offeringId:o.id,provider:r.provider,programmeName:r.programmeName,requirement}))}).records)
        await saveRequirement(tx,o.id,row.requirement,'catalogue-safe-enrichment');
      newOfferings.push({id:o.id,programmeId:o.programmeId,campus:o.campus,identityKey:o.identityKey});
    }
    const after=await protectedState(tx);assert.deepEqual(after,before,'Student data changed: rollback');
    if(uitmOnly)assert.deepEqual(await uitmProtectedState(tx),protectedOther,'Non-UiTM data changed: rollback');
    assert.deepEqual(await tx.programmeEntryRequirement.findMany({where:{id:{in:oldRequirements.map(r=>r.id)}},orderBy:{id:'asc'}}),oldRequirements,'Existing requirements changed');
    const summary={facts:preview.facts.length,codes:preview.identities.length,requirements:preview.requirements.length+(preview.campusOfferings||[]).reduce((n,o)=>n+(o.requirements?.length||0),0),campusOfferings:newOfferings.length,newOfferings,protectedBefore:before,protectedAfter:after,existingRequirementsUnchanged:oldRequirements.length,backup:{path:backup.path,sha256:backup.sha256},changes:preview};
    await tx.programmeImportLog.create({data:{actor:'user-request-'+preview.generatedAt.slice(0,10),mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash,summary}});
    if(process.argv.includes('--rollback'))throw Object.assign(new Error('Reviewed enrichment rollback test'),{rollbackResult:{...summary,rolledBack:true}});
    return summary;
  },{timeout:120000}).catch(e=>{if(e.rollbackResult)return e.rollbackResult;throw e;});
  const prefix=arg('result-prefix')||'enrichment';assert.match(prefix,/^[a-z0-9-]+$/);const file=result.rolledBack?`${prefix}-rollback-result.json`:result.alreadyApplied?`${prefix}-idempotency-result.json`:`${prefix}-result.json`;await fs.writeFile(`docs/catalogue-cleanup/${file}`,JSON.stringify(result,null,2));
  console.log(JSON.stringify({facts:result.facts,codes:result.codes,requirements:result.requirements,campusOfferings:result.campusOfferings,rolledBack:!!result.rolledBack,alreadyApplied:!!result.alreadyApplied,protectedDataUnchanged:result.protectedBefore?.hash===result.protectedAfter?.hash},null,2));
}finally{await db.$disconnect();}
