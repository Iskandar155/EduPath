import assert from 'node:assert/strict';
import { requirementVersion } from '../server/requirements.js';
import {randomUUID} from 'node:crypto';
export async function requirementsIntegrationCases({request,db,token,adminToken}) {
  await request('/student/entry-requirements',{expected:401});
  await request('/admin/entry-requirements',{token,expected:403});
  const listed=await request('/admin/entry-requirements?provider=UTM&level=BACHELOR_DEGREE&search=UT6481006',{token:adminToken});
  assert.equal(listed.total,await db.programmeOffering.count({where:{programme:{provider:{code:'UTM'},officialCode:'UT6481006'}}}));
  assert.ok(listed.offerings.every(o=>o.programme.officialCode==='UT6481006'));
  // A programme now has multiple mode/campus offerings. Exercise the verified
  // original session rather than assuming one programme means one offering.
  const original=listed.offerings.find(o=>o.academicSession==='2026/2027'&&o.verificationStatus==='VERIFIED'),route='OTHER';
  assert.ok(original);
  // Catalogue completion legitimately fills previously absent routes. Exercise
  // insert/version checks on a separate rollback-only offering, not a live gap.
  const o=await db.programmeOffering.create({data:{identityKey:'rollback-requirements-'+randomUUID(),programmeId:original.programmeId,sourceId:original.sourceId,academicSession:original.academicSession,campus:'Rollback test fixture only',verificationStatus:'VERIFIED',verifiedAt:new Date(),contentHash:'0'.repeat(64)},include:{programme:true,source:true}});
  await db.degreeProgramme.update({where:{id:o.programmeId},data:{catalogueMetadata:{...o.programme.catalogueMetadata,offeringDetails:{...o.programme.catalogueMetadata?.offeringDetails,[o.identityKey]:{duration:{value:'8 semesters'}}}}}});
  assert.equal(await db.programmeEntryRequirement.count({where:{offeringId:o.id,qualificationRoute:route}}),0);
  const requirement={qualificationRoute:route,scope:'PROGRAMME_SPECIFIC',verificationStatus:'VERIFIED',sourceUrl:o.source.url,academicSession:o.academicSession,verifiedAt:new Date().toISOString(),conditions:{officialText:'Rollback-only test, not an official requirement.',sourceTitle:'Rollback test evidence',sourceHash:'0'.repeat(64),completeness:'PARTIAL',rules:{type:'ALL',children:[{type:'GRADE',qualification:'SPM',subject:'Mathematics',minimum:'C'},{type:'MANUAL',text:'Verify official conditions'}]}}};
  const manifest={version:1,records:[{offeringId:o.id,provider:'UTM',programmeName:o.programme.name,requirement}]};
  await request('/admin/entry-requirements/preview',{token,method:'POST',body:manifest,expected:403});
  await request('/admin/entry-requirements/import',{token,method:'POST',body:{},expected:403});
  await request(`/admin/catalogue/offerings/${o.id}/requirements`,{token,method:'PUT',body:{confirm:true,requirement},expected:403});
  const p=await request('/admin/entry-requirements/preview',{token:adminToken,method:'POST',body:manifest});assert.equal(p.counts.NEW,1);
  await request('/admin/entry-requirements/import',{token:adminToken,method:'POST',body:{manifest,previewHash:'0'.repeat(64),confirmInsertOnly:true},expected:409});
  await request('/admin/entry-requirements/import',{token:adminToken,method:'POST',body:{manifest,previewHash:p.previewHash,confirmInsertOnly:true},expected:201});
  await request('/admin/entry-requirements/import',{token:adminToken,method:'POST',body:{manifest,previewHash:p.previewHash,confirmInsertOnly:true},expected:409});
  const repeat=await request('/admin/entry-requirements/preview',{token:adminToken,method:'POST',body:manifest});assert.equal(repeat.counts.MATCH,1);
  assert.equal((await request('/admin/entry-requirements/import',{token:adminToken,method:'POST',body:{manifest,previewHash:repeat.previewHash,confirmInsertOnly:true},expected:201})).inserted,0);
  const stored=await db.programmeEntryRequirement.findFirst({where:{offeringId:o.id,qualificationRoute:route}});
  const changed={...requirement,verificationStatus:'OUTDATED'};
  await request(`/admin/catalogue/offerings/${o.id}/requirements`,{token:adminToken,method:'PUT',body:{confirm:true,requirement:changed},expected:409});
  await request(`/admin/catalogue/offerings/${o.id}/requirements`,{token:adminToken,method:'PUT',body:{confirm:true,expectedVersion:requirementVersion(stored),requirement:changed},expected:409});
  await request(`/admin/catalogue/offerings/${o.id}/requirements`,{token:adminToken,method:'PUT',body:{confirm:true,confirmReplace:true,expectedVersion:requirementVersion(stored),requirement:changed}});
  await request(`/admin/catalogue/offerings/${o.id}/requirements`,{token:adminToken,method:'PUT',body:{confirm:true,confirmReplace:true,expectedVersion:requirementVersion(stored),requirement},expected:409});
  const history=await request(`/admin/entry-requirements/${o.id}/history`,{token:adminToken});
  assert.ok(history.history.some(h=>h.summary.before?.verificationStatus==='VERIFIED'&&h.summary.after.verificationStatus==='OUTDATED'));
  await request(`/admin/entry-requirements/${o.id}/history`,{token,expected:403});
  const mine=await request('/student/entry-requirements?provider=UTM&search=UT6481006&route=OTHER',{token});
  const own=mine.offerings.find(row=>row.id===o.id);assert.ok(own);
  assert.equal(own.preparation.currentEligible,null);
  assert.equal(own.requirements[0].verificationStatus,'OUTDATED');
  assert.equal(own.preparation.targets.length,0,'A route filter must not leak targets from other qualification routes');
  const invalid={version:1,records:[{...manifest.records[0],provider:'UiTM'}]};
  await request('/admin/entry-requirements/preview',{token:adminToken,method:'POST',body:invalid,expected:409});
  await request('/admin/entry-requirements/preview',{token:adminToken,method:'POST',body:{version:1,records:[{...manifest.records[0],requirement:{...requirement,academicSession:'2099/2100'}}]},expected:422});
  await request('/admin/entry-requirements?route=FAKE',{token:adminToken,expected:422});
  await request('/admin/entry-requirements?status=MISSING&level=DIPLOMA',{token:adminToken});
}
