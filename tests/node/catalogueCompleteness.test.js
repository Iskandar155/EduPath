import test from 'node:test';
import assert from 'node:assert/strict';
import {programmeCompleteness,studentVisibleOffering,displayRequirements} from '../../shared/catalogueCompleteness.js';
const fixture=()=>({id:1,identityKey:'one',campus:'UTM Johor Bahru',academicSession:null,verificationStatus:'PENDING_VERIFICATION',programme:{id:2,name:'Computer Science',officialCode:'TEST',status:'ACTIVE',duration:'8 semesters',provider:{code:'UTM'},university:{universityCode:'UTM',status:'ACTIVE'},catalogueMetadata:{}},requirements:[{id:3,offeringId:1,qualificationRoute:'STPM',scope:'PROGRAMME_SPECIFIC',sourceUrl:'https://admission.utm.my/requirements.pdf',conditions:{programmeCode:'TEST',officialText:'PNGK 2.80 dan Gred B- Mathematics.'}}]});
test('complete educational references need no intake or verification approval',()=>{
 const o=fixture();assert.equal(studentVisibleOffering(o),true);assert.equal(programmeCompleteness(o).allRoutesComplete,false);
});
test('every placeholder field prevents student display',()=>{
 for(const v of [null,'','Unknown','Not available','N/A','TBD','Placeholder','Unspecified']){
  for(const field of ['name','campus','duration']){const o=fixture();if(field==='campus')o.campus=v;else o.programme[field]=v;assert.equal(studentVisibleOffering(o),false,field+':'+v);}
 }
 for(const v of ['0 years','4','four','4 credits','4 years unknown']){const o=fixture();o.programme.duration=v;assert.equal(studentVisibleOffering(o),false);}
});
test('homepages, generic disclaimers, foreign codes/routes/offering IDs and session mismatches fail',()=>{
 for(const change of [{sourceUrl:'https://admission.utm.my/'},{qualificationRoute:'FAKE'},{offeringId:2},{academicSession:'2027'},{conditions:{programmeCode:'OTHER',officialText:'CGPA 3.00'}},{conditions:{officialText:'Refer to the university website for SPM requirements.'}}]){
  const o=fixture();Object.assign(o.requirements[0],change);assert.equal(studentVisibleOffering(o),false,JSON.stringify(change));
 }
});
test('structured real thresholds count; archived/hidden override completeness without deleting data',()=>{
 const o=fixture();o.requirements[0].conditions={officialText:'Keperluan khas program',rules:{type:'CGPA',minimum:2.8,qualification:'STPM'}};
 assert.equal(studentVisibleOffering(o),true);
 for(const state of ['HIDDEN','ARCHIVED']){o.programme.catalogueMetadata.studentVisibility={state};assert.equal(programmeCompleteness(o).visibility,state);assert.equal(o.requirements.length,1);}
});
test('a complete sibling cannot make an incomplete campus or unrelated route visible',()=>{
 const o=fixture();o.campus=null;o.relatedOfferings=[fixture()];assert.equal(studentVisibleOffering(o),false);
 const valid=fixture();valid.requirements.push({...valid.requirements[0],id:4,qualificationRoute:'DIPLOMA',scope:'GENERAL',conditions:{officialText:'Refer to website for diploma criteria.'}});
 assert.deepEqual(displayRequirements(valid).map(r=>r.id),[3]);
 valid.programme.provider.code='UiTM';assert.equal(studentVisibleOffering(valid),false);
});
