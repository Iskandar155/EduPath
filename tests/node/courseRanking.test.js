// All academic rows and test course masks here are SYNTHETIC fixtures, not
// approved mappings. Tests invoke the actual trained sklearn artifact.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rankCourseOptions, rankingFingerprint, courseRankingEnabled } from '../../server/courseRanking.js';
import { courseCandidateCatalogue, previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { mockRepository, mockOffering, mappedRecords, mockGrades, mockAttempt } from '../fixtures/courseRecommendation.js';
import { selectedCourseOffering, coursePreviewReducer, initialCoursePreview, coursePreviewRequest } from '../../src/coursePreviewModel.js';

const records=mappedRecords('COMPUTING').slice(0,5);
const courses=()=>courseCandidateCatalogue(records.map(r=>mockOffering(r)),{targetQualificationLevel:'BACHELOR_DEGREE'},'COMPUTING',true).courses;
const registry=cs=>({mappings:cs.flatMap((c,i)=>c.offerings.map(o=>({key:`${c.programmeId}:${o.offeringId}`,fingerprint:rankingFingerprint(c,o),subjects:[i%2?'SCI':'MATH'],sources:[],limitations:['SYNTHETIC TEST MAPPING ONLY']})))});
const academics=(math='A',science='D')=>({results:[{subjectCode:'MATH',grade:math},{subjectCode:'SCI',grade:science}]});

test('flag off by default; forged opt-in rejected before DB access',async()=>{
 assert.equal(courseRankingEnabled({}),false);
 const prior=process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;delete process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;
 try{await assert.rejects(previewCourseRecommendations(new Proxy({},{get(){throw Error('DB accessed');}}),101,{mode:'CUSTOM',selectedField:'COMPUTING',experimentalRanking:true}),{code:'COURSE_PREVIEW_ML_DISABLED'});}
 finally{if(prior===undefined)delete process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;else process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=prior;}
});
test('actual model invoked; academics change Top 3 within field; all other courses remain browseable',async()=>{
 const cs=courses(), reg=registry(cs), before=structuredClone(cs);
 const a=await rankCourseOptions(cs,academics(),{registry:reg}),b=await rankCourseOptions(cs,academics('D','A'),{registry:reg});
 assert.equal(a.ranking.modelInvoked,true);assert.match(a.ranking.modelSha256,/^[a-f0-9]{64}$/);
 assert.equal(a.courses.length,3);assert.equal(new Set(a.courses.map(c=>c.programmeId)).size,3);
 assert.notEqual(a.courses[0].programmeId,b.courses[0].programmeId);
 assert.equal(a.courses.length+a.browseCourses.length,cs.length);
 for(const c of a.courses){assert.equal(c.field,'COMPUTING');assert.ok(c.offerings.some(o=>o.offeringId===c.experimental.recommendedOfferingId));}
 assert.deepEqual(cs,before);
});
test('missing/duplicate grades abstain, never converted to failure',async()=>{
 const cs=courses(),reg=registry(cs);
 for(const evidence of [{results:[]},{results:[{subjectCode:'MATH',grade:'A'},{subjectCode:'MATH',grade:'D'}]}]){
  const r=await rankCourseOptions(cs,evidence,{registry:reg});assert.equal(r.courses.length,0);assert.equal(r.browseCourses.length,cs.length);assert.equal(r.ranking.modelInvoked,false);
 }
});
test('unmapped, changed offering and failed model keep browsing, no pretend ranking',async()=>{
 const cs=courses();
 const none=await rankCourseOptions(cs,academics(),{registry:{mappings:[]}});assert.equal(none.courses.length,0);
 const reg=registry(cs);for(const m of reg.mappings)m.fingerprint='changed';
 assert.equal((await rankCourseOptions(cs,academics(),{registry:reg})).courses.length,0);
 const broken=await rankCourseOptions(cs,academics(),{registry:registry(cs),invoke:async()=>{throw Error('fixture');}});
 assert.equal(broken.ranking.status,'MODEL_UNAVAILABLE');assert.equal(broken.browseCourses.length,cs.length);
});
test('requirements and alternative rules remain byte-equivalent; no pass/fail gates on grades',async()=>{
 const cs=courses(),result=await rankCourseOptions(cs,academics('F','F'),{registry:registry(cs)});
 assert.equal(result.courses.length,3);
 for(const c of [...result.courses,...result.browseCourses]){
  assert.deepEqual(c.offerings,cs.find(old=>old.programmeId===c.programmeId).offerings);
  assert.equal(c.currentEligible,null);assert.equal(c.offerings[0].requirements[0].conditions.rules.children[1].type,'AT_LEAST');
 }
});
test('campus alternatives deduplicate and unrelated offering cannot inherit prediction',async()=>{
 const cs=courses().slice(0,1),copy=structuredClone(cs[0].offerings[0]);copy.offeringId++;
 cs[0].offerings.push(copy);const reg=registry(cs);reg.mappings.pop();
 const r=await rankCourseOptions(cs,academics(),{registry:reg});assert.equal(r.courses.length,1);
 assert.equal(r.courses[0].experimental.recommendedOfferingId,cs[0].offerings[0].offeringId);
 assert.notEqual(r.courses[0].experimental.recommendedOfferingId,copy.offeringId);
});
test('exploration selection uses exact identities and request opt-in is explicit',()=>{
 const cs=courses(),data={courses:[],browseCourses:cs},state={...initialCoursePreview(),field:'COMPUTING',data};
 const c=cs[0],o=c.offerings[0],selected=coursePreviewReducer(state,{type:'SELECT',programmeId:c.programmeId,offeringId:o.offeringId});
 assert.equal(selectedCourseOffering(data,selected.selection).offering.offeringId,o.offeringId);
 assert.equal(coursePreviewRequest(state).experimentalRanking,undefined);
 assert.equal(coursePreviewRequest({...state,experimentalRanking:true}).experimentalRanking,true);
});
test('assessment ties and custom field unchanged when experimental mode enabled',async()=>{
 const old=process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED='true';
 try{
  const {db,calls}=mockRepository({attempts:[mockAttempt('COMPUTING',['ICT'])],grades:mockGrades()});
  const tie=await previewCourseRecommendations(db,101,{mode:'ASSESSMENT',experimentalRanking:true});assert.equal(tie.status,'NEEDS_FIELD_SELECTION');
  const custom=await previewCourseRecommendations(db,101,{mode:'CUSTOM',selectedField:'ENGINEERING',experimentalRanking:true});assert.equal(custom.selection.field,'ENGINEERING');
  assert.equal(calls.filter(c=>c[0]==='assessment').length,1);
  await assert.rejects(previewCourseRecommendations(db,101,{mode:'ASSESSMENT',selectedField:'ACCOUNTING',experimentalRanking:true}),{code:'COURSE_PREVIEW_FIELD_NOT_TOP_INTEREST'});
 }finally{if(old===undefined)delete process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;else process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=old;}
});
