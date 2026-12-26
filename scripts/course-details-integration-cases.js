import assert from 'node:assert/strict';
import { offeringInclude } from '../server/catalogue.js';
import {referenceProgrammeWhere,legacyReference} from '../server/catalogueVisibility.js';
import {expectedDiscoverableReference} from './current-catalogue-integration-cases.js';
function sharedDetail({scopeFields,...detail}){
  assert.ok(Array.isArray(scopeFields)&&scopeFields.includes(detail.scopeField));
  return detail;
}
export async function courseDetailsIntegrationCases({request,db,token,adminToken}) {
  await request('/courses',{expected:401});
  for(const provider of ['UiTM','UPSI','UTHM','UTM']){
    const list=await request('/courses?provider='+provider,{token});
    const stored=await db.programmeOffering.findMany({where:{programme:{provider:{code:provider}}},include:offeringInclude});
    const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,university:{status:'ACTIVE',universityCode:provider},offerings:{none:{}}},include:{university:true,provider:true}});
    assert.equal(list.total,[...stored,...legacy.map(legacyReference)].filter(expectedDiscoverableReference).length,'Student discovery is independent of approval');
    if(!list.total)continue;
    assert.ok(list.courses.every(o=>o.programme.provider.code===provider));
    const direct=await request('/courses/'+list.courses[0].id,{token});assert.deepEqual(direct.course,sharedDetail(list.courses[0]));
    assert.equal(direct.course.preparation.currentEligible,null);
  }
  const software=await request('/courses?provider=UTM&search=UT6481006',{token});assert.ok(software.total>=1);
  const o=software.courses.find(c=>c.academicSession==='2026/2027');assert.ok(o.requirements.some(r=>r.qualificationRoute==='STPM'));assert.ok(o.requirements.some(r=>r.qualificationRoute==='DIPLOMA'));
  assert.equal((await request('/courses?provider=UTM&search=not-a-real-course-zzz',{token})).total,0);
  await request('/courses?provider=OTHER',{token,expected:422});await request('/courses/99999999',{token,expected:404});
  await request('/admin/course-details/'+o.id,{token,expected:403});await request('/admin/course-details/preview',{token,method:'POST',body:{},expected:403});await request('/admin/course-details/apply',{token,method:'POST',body:{},expected:403});
  const admin=await request('/admin/course-details/'+o.id,{token:adminToken});
  assert.equal(admin.currentFacts.studyMode,o.facts.studyMode);
  const fixtureCampus=o.facts.campus||'Rollback Campus';
  const manifest={version:1,records:[{offeringId:o.id,provider:'UTM',programmeName:o.programme.name,facts:{description:'Rollback fixture only',creditUnits:120,campus:fixtureCampus,campusLocation:'Rollback Location',campusState:'Rollback State',applicationUrl:'https://admission.utm.my/'},
    provenance:{sourceUrl:admin.offering.source.url,sourceTitle:'Rollback evidence, not official facts',sourceHash:'0'.repeat(64),verifiedAt:new Date().toISOString(),academicSession:o.academicSession,sessionBasis:'EXPLICIT_SESSION',evidence:'Rollback-only test fixture; not an official programme claim.',status:'VERIFIED'}}]};
  const preview=await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:manifest});assert.equal(preview.counts.UPDATE_REQUIRES_APPROVAL,1);
  await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest,previewHash:preview.previewHash},expected:422});
  await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest,previewHash:'0'.repeat(64),confirmUpdates:true},expected:409});
  assert.equal((await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest,previewHash:preview.previewHash,confirmUpdates:true}})).updated,1);
  await request('/courses/'+o.id,{token}); // Reference remains visible after edits.
  const planning=await request('/courses/'+o.id+'?view=planning',{token});
  assert.deepEqual(planning.course.requirements,o.requirements,'Existing verified requirements remain readable without silently granting session approval');
  assert.equal(planning.course.approvalStatus,'PENDING_REVIEW');
  const approval=await request('/admin/catalogue/approval/preview',{token:adminToken,method:'POST',body:{ids:[o.id]}});
  await request('/admin/catalogue/approval/apply',{token:adminToken,method:'POST',body:{selection:{ids:[o.id]},previewHash:approval.previewHash,confirmReviewedOfficialSources:true}});
  const updated=await request('/courses/'+o.id,{token});assert.equal(updated.course.facts.creditUnits,120);assert.equal(updated.course.facts.campus,fixtureCampus);assert.equal(updated.course.preparation.currentEligible,null);
  const filtered=await request('/courses?provider=UTM&campus='+encodeURIComponent(fixtureCampus)+'&search=UT6481006',{token});assert.ok(filtered.total>=1);assert.deepEqual(sharedDetail(filtered.courses.find(c=>c.id===o.id)),updated.course);
  assert.ok(filtered.courses.every(c=>c.facts.campus===fixtureCampus||!c.facts.campus&&c.campuses.some(v=>v.name===fixtureCampus)),'Campus filter may include explicitly labelled related references, never an unrelated campus');
  await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest,previewHash:preview.previewHash,confirmUpdates:true},expected:409});
  const repeat=await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:manifest});assert.equal(repeat.counts.MATCH,1);
  assert.equal((await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest,previewHash:repeat.previewHash,confirmUpdates:true}})).updated,0);
  const invalid=structuredClone(manifest);invalid.records[0].facts.creditUnits=null;
  const badPreview=await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:invalid});
  await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest:invalid,previewHash:badPreview.previewHash,confirmUpdates:true},expected:422});
  const other=structuredClone(manifest);other.records[0].facts.campus='Different Campus';await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:other,expected:409});
  const unsafe=structuredClone(manifest);unsafe.records[0].facts.applicationUrl='javascript:alert(1)';await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:unsafe,expected:422});
  const wrongInstitution=structuredClone(manifest);wrongInstitution.records[0].facts.applicationUrl='https://online.uitm.edu.my/';await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:wrongInstitution,expected:422});
  const blankBase=structuredClone(manifest);blankBase.records[0].facts={studyMode:null};
  const blankPreview=await request('/admin/course-details/preview',{token:adminToken,method:'POST',body:blankBase});
  await request('/admin/course-details/apply',{token:adminToken,method:'POST',body:{manifest:blankBase,previewHash:blankPreview.previewHash,confirmUpdates:true},expected:422});
  assert.ok(await db.programmeImportLog.findFirst({where:{mode:'COURSE_DETAILS',summary:{path:'$.offeringId',equals:o.id}}}));
}
