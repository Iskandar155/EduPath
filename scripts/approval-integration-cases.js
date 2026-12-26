import assert from 'node:assert/strict';
import {offeringInclude} from '../server/catalogue.js';
import {approvalValidation,previewApproval,applyApproval,isApproved} from '../server/catalogueApproval.js';
import {isReferenceVisible,referenceProgrammeWhere,legacyReference} from '../server/catalogueVisibility.js';
import {expectedDiscoverableReference as studentVisibleOffering} from './current-catalogue-integration-cases.js';
// This helper is called only inside test-integration's outer rollback transaction.
export async function approveRollbackFixtures(db) {
 const rows=await db.programmeOffering.findMany({include:offeringInclude});
 const ids=rows.filter(o=>approvalValidation(o).eligible).map(o=>o.id);
 const preview=await previewApproval(db,{ids});await applyApproval(db,{ids},preview.previewHash,'ROLLBACK_ONLY_TEST_FIXTURE',true);
}
export async function approvalIntegrationCases({request,db,token,adminToken}) {
 await request('/admin/catalogue/approval/preview',{token,method:'POST',body:{ids:[1]},expected:403});
 await request('/admin/catalogue/approval/apply',{token,method:'POST',body:{},expected:403});
 const all=await db.programmeOffering.findMany({include:offeringInclude});
 const pending=all.find(o=>!approvalValidation(o).eligible),verified=all.find(o=>approvalValidation(o).eligible);
 const selection={ids:[pending.id,verified.id]};
 const blocked=await request('/admin/catalogue/approval/preview',{token:adminToken,method:'POST',body:selection});assert.equal(blocked.blocked,1);
 await request('/admin/catalogue/approval/apply',{token:adminToken,method:'POST',body:{selection,previewHash:blocked.previewHash,confirmReviewedOfficialSources:true},expected:422});
 await request('/admin/catalogue/approval/preview',{token:adminToken,method:'POST',body:{ids:[verified.id,verified.id]},expected:422});
 const one={ids:[verified.id]},preview=await request('/admin/catalogue/approval/preview',{token:adminToken,method:'POST',body:one});
 await request('/admin/catalogue/approval/apply',{token:adminToken,method:'POST',body:{selection:one,previewHash:preview.previewHash},expected:422});
 await request('/admin/catalogue/approval/apply',{token:adminToken,method:'POST',body:{selection:one,previewHash:'0'.repeat(64),confirmReviewedOfficialSources:true},expected:409});
 const saved=await request('/admin/catalogue/approval/apply',{token:adminToken,method:'POST',body:{selection:one,previewHash:preview.previewHash,confirmReviewedOfficialSources:true}});assert.equal(saved.unchanged,1);
 // Legacy approval tools remain compatible, but never gate educational viewing.
 const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,offerings:{none:{}}},include:{provider:true,university:true}});
 all.push(...legacy.map(legacyReference));
 for(const provider of ['UiTM','UPSI','UTHM','UTM']) {
  const expected=all.filter(o=>o.programme.university?.universityCode===provider&&studentVisibleOffering(o)).map(o=>String(o.id)).sort(),ids=[];
  const first=await request('/courses?provider='+provider,{token});assert.equal(first.total,expected.length);
  for(let page=1;page<=first.pages;page++)ids.push(...(page===1?first:await request(`/courses?provider=${provider}&page=${page}`,{token})).courses.map(o=>o.id));
  assert.deepEqual(ids.map(String).sort(),expected);
 }
 await request('/courses/'+pending.id,{token,expected:studentVisibleOffering(pending)?200:404});
}
