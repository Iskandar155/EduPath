import test from 'node:test';
import assert from 'node:assert/strict';
import {pathwayGuidance,pathwayInsight} from '../../src/pathwayGuidance.js';
import {FIELD_LEARNING} from '../../src/pathwayLearning.js';
import {comparisonFixture} from '../fixtures/compareRoadmaps.js';
import {roadmapAssessment} from '../../server/roadmapAssessment.js';
import {QUESTIONS,ASSESSMENT_VERSION} from '../../shared/assessment.js';
import {scoreAssessment} from '../../server/assessmentScoring.js';
const t=(bm,en)=>en;
const result=(d,plan=d.recommended,id=plan.postSpm[0]?.id)=>pathwayGuidance(d,plan,id,t);
const text=r=>[...r.strengths,...r.interests,...r.study,...r.challenges,...r.skills,...r.preparation].join(' ');
const assessment=(category)=>({status:'COMPLETED',ranking:[{category,score:10,rank:1}],skills:[],activities:[]});
test('high grades below the highest are not weaknesses; low grades receive supportive preparation',()=>{
 const d=comparisonFixture();d.academics[0].grade='A+';d.academics[1].grade='A';d.academics[2].grade='B';let r=result(d);
 assert.equal(r.foundation.length,0);assert.equal(r.challenges.length,1);assert.match(r.strengths.join(' '),/Mathematics \(A\+\)/);assert.doesNotMatch(text(r),/weak|need more attention|below/);
 d.academics[1].grade='D';r=result(d);assert.match(r.challenges.join(' '),/Science \(D\).*basics/);assert.match(r.preparation[0],/Science/);
 const before=JSON.stringify(d);d.recommended.postSpm[0].course.requirements[0].conditions.rules.children[0].minimum='A+';assert.deepEqual(result(d).foundation,r.foundation);assert.deepEqual(result(d).strengths,r.strengths);assert.notEqual(JSON.stringify(d),before);
});
for(const [a,b] of [['ENGINEERING','BUSINESS'],['TECHNOLOGY','ENGINEERING'],['HEALTH_SCIENCE','BUSINESS']])test(`${a} vs ${b}: all fields have distinct learning, challenges, skills and evidence-based insight`,()=>{
 const d=comparisonFixture();d.recommended.field=a;d.interest.field=b;d.careerAssessment=assessment(b);const before=JSON.stringify(d),left=result(d),right=result(d,d.interest),insight=pathwayInsight(d,[left,right],t);
 assert.notDeepEqual(left.study,right.study);assert.notDeepEqual(left.challenges,right.challenges);assert.notDeepEqual(left.skills,right.skills);assert.match(insight,/stronger interest/);assert.match(insight,/Compare the experience/);assert.doesNotMatch(text(left)+text(right)+insight,/Decision Tree|algorithm|classification|recommendation engine|probability/i);assert.equal(JSON.stringify(d),before);
});
test('six fields work in both languages without invented courses or careers',()=>{
 for(const field of Object.keys(FIELD_LEARNING))for(const language of ['en','bm']){const d=comparisonFixture();d.interest.field=field;d.interest.careers=[];const r=pathwayGuidance(d,d.interest,210,(bm,en)=>language==='bm'?bm:en,language);assert.ok(r.study.length);assert.ok(r.skills.length);assert.ok(r.preparation.length>=2&&r.preparation.length<=3);assert.equal(r.careers.length,0);}
});
test('same field, ties and absent assessments never invent an interest advantage',()=>{
 const d=comparisonFixture();d.interest.field=d.recommended.field;d.careerAssessment=assessment('ENGINEERING');assert.match(pathwayInsight(d,[result(d),result(d,d.interest)],t),/same field/);
 d.careerAssessment={status:'COMPLETED',ranking:[{category:'ENGINEERING',score:5,rank:1},{category:'BUSINESS',score:5,rank:1}]};d.interest.field='BUSINESS';assert.match(result(d).assessmentText,/tied/);assert.match(pathwayInsight(d,[result(d),result(d,d.interest)],t),/equal/);
 d.careerAssessment={status:'NOT_COMPLETED'};assert.equal(result(d).assessmentText,'Complete your Career Assessment for more personalised guidance.');
 d.careerAssessment={status:'UNAVAILABLE'};assert.match(result(d).assessmentText,/unavailable/);assert.equal(result(d).signal,null);
});
test('actual chosen activities and nested self-reported skills only, no fabricated themes',()=>{
 const d=comparisonFixture();d.careerAssessment=assessment('ENGINEERING');d.careerAssessment.activities=[{category:'ENGINEERING',text:{en:'Building models.',bm:'Membina model.'}},{category:'BUSINESS',text:{en:'Selling products.'}}];assert.match(result(d).interests.join(' '),/Building models/);assert.doesNotMatch(result(d).interests.join(' '),/Selling/);
 d.careerAssessment.activities=[];d.careerAssessment.skills=[{category:'ENGINEERING',text:{en:'Hands-on Development',bm:'Pembangunan Amali'}}];assert.match(result(d).interests.join(' '),/Hands-on Development/);
 d.careerAssessment.status='NOT_COMPLETED';assert.doesNotMatch(text(result(d)),/Building models|Hands-on/);
});
test('catalogue text, selected requirements and career names stay scoped, complete and immutable',()=>{
 const d=comparisonFixture();d.recommended.postSpm[0].course.facts.structure='Recorded lab module; optional studio.';d.recommended.careers=[{name:'Civil Engineer'},{name:'Software Developer'},{name:'Unknown Role'},{name:'Teacher'}];const before=JSON.stringify(d),r=result(d);
 assert.equal(r.recordedText,'Recorded lab module; optional studio.');assert.match(r.study[0],/Not a required module list/);assert.equal(r.careers.length,3);assert.match(r.careers[0].description,/infrastructure/);assert.match(r.careers[2].description,/not available/);
 assert.match(r.preparation[1],/AND\/OR/);assert.doesNotMatch(r.preparation[1],/Physics|Chemistry|History|Music/);assert.match(result(d,d.recommended,111).preparation[1],/ENGINEERING 2/);assert.equal(result(d,d.recommended,111).recordedText,null);assert.equal(JSON.stringify(d),before);
});
test('missing grades, text-only and missing requirements have honest fallbacks',()=>{
 const d=comparisonFixture();d.academics=[];let r=result(d);assert.equal(r.best.length,0);assert.match(r.strengths[0],/missing subject is not a failed/);
 assert.match(result(d,d.recommended,112).preparation[1],/full requirements/);d.recommended.postSpm[0].course.requirements=[];r=result(d);assert.match(r.preparation[1],/requirements for this selection are unavailable/);assert.doesNotMatch(text(r),/minimum grade [A-F]|target grade [A-F]/);
});
test('current assessment read filters owner, completion and current question set, never converts historical answers',async()=>{
 const {V2_VERSION}=await import('../../shared/assessmentV2.js');
 const answers=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options[0].id]]));let query;
 const db={assessmentAttempt:{findFirst:async q=>{query=q;return {id:'old',completedAt:'2026-12-01',questionnaireVersion:ASSESSMENT_VERSION,answers};}}};
 const r=await roadmapAssessment(db,42);
 assert.deepEqual(query.where,{userId:42,completedAt:{not:null},questionnaireVersion:V2_VERSION});
 assert.equal(r.status,'NOT_COMPLETED');assert.equal(r.ranking,undefined);
 db.assessmentAttempt.findFirst=async()=>null;assert.equal((await roadmapAssessment(db,42)).status,'NOT_COMPLETED');
 db.assessmentAttempt.findFirst=async()=>{throw Error('connection failed');};await assert.rejects(roadmapAssessment(db,42),/connection failed/);
});
