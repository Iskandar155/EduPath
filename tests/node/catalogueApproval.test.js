import test from 'node:test';
import assert from 'node:assert/strict';
import {approvalFingerprint,approvalState,approvalValidation,previewApproval} from '../../server/catalogueApproval.js';
export const fixture=()=>({id:1,programmeId:2,identityKey:'one',academicSession:'2026/2027',verificationStatus:'VERIFIED',verifiedAt:new Date('2026-01-01'),
 source:{url:'https://online.uitm.edu.my/degree.cfm',contentHash:'a'.repeat(64),scope:'SESSION_PROGRAMME_LIST'},requirements:[],
 programme:{id:2,name:'Reviewed programme',level:'BACHELOR_DEGREE',status:'ACTIVE',verificationStatus:'VERIFIED',provider:{code:'UiTM'},university:{status:'ACTIVE'},catalogueMetadata:{}}});
test('verified identity/session does not implicitly approve display; optional gaps are explicit',()=>{
 const o=fixture();assert.equal(approvalState(o),'PENDING_REVIEW');assert.ok(approvalValidation(o).eligible);assert.ok(approvalValidation(o).missing.includes('verifiedEntryRequirements'));
 o.programme.catalogueMetadata.offeringApprovals={one:{status:'APPROVED',fingerprint:approvalFingerprint(o)}};assert.equal(approvalState(o),'APPROVED');
});
test('changes to prerequisites, identity, source and facts invalidate prior approval',()=>{
 for(const change of [o=>o.programme.name='Changed',o=>o.requirements.push({id:9,conditions:{officialText:'Changed'}}),o=>o.source.contentHash='b'.repeat(64),o=>o.programme.catalogueMetadata.offeringDetails={one:{duration:{value:'Changed'}}}]){
  const o=fixture();o.programme.catalogueMetadata.offeringApprovals={one:{status:'APPROVED',fingerprint:approvalFingerprint(o)}};change(o);assert.equal(approvalState(o),'PENDING_REVIEW');
 }
});
test('unknown sessions, mismatched sources and inactive offerings fail approval',()=>{
 for(const change of [o=>o.academicSession=null,o=>o.academicSession='2020/2021',o=>o.verificationStatus='PENDING_VERIFICATION',o=>o.source.scope='OFFICIAL_DIRECTORY',o=>o.source.url='https://www.utm.my/',o=>o.source.url='invalid',o=>o.programme.status='INACTIVE']){
  const o=fixture();change(o);assert.equal(approvalValidation(o).eligible,false);
 }
});
test('duplicate and missing IDs cannot pass approval preview',async()=>{
 const db={programmeOffering:{findMany:async()=>[]}};
 await assert.rejects(previewApproval(db,{ids:[1,1]}),/Duplicate/);await assert.rejects(previewApproval(db,{ids:[1]}),/no longer exists/);
});
