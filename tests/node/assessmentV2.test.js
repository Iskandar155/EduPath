import test from 'node:test';
import assert from 'node:assert/strict';
import {V2_VERSION,V2_FIELDS,V2_QUESTIONS,LIKERT_OPTIONS} from '../../shared/assessmentV2.js';
import {ASSESSMENT_VERSION,QUESTIONS} from '../../shared/assessment.js';
import {questionnaire,validateVersionAnswers,scoreVersion} from '../../server/assessmentVersions.js';
import {scoreAssessment} from '../../server/assessmentScoring.js';
import {historicalAssessment} from '../../server/assessmentHistory.js';
import {roadmapAssessment} from '../../server/roadmapAssessment.js';
import {dashboardProgress} from '../../server/studentDashboard.js';
import {pathwayGuidance,pathwayInsight} from '../../src/pathwayGuidance.js';
import {comparisonFixture} from '../fixtures/compareRoadmaps.js';
import {buildReportModel} from '../../server/reportData.js';
const answers=(values=[3,3,3,3,3])=>Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,values[V2_FIELDS.indexOf(q.field)]]));
const score=a=>scoreVersion(V2_VERSION,a);

test('V2 has exactly 15 owner-supplied questions, three per field and bilingual Likert labels',()=>{
 assert.deepEqual(V2_QUESTIONS.map(q=>q.text.en),[
  'I enjoy creating applications, websites, or computer programs.',
  'I like solving problems using coding and logical thinking.',
  'I am interested in learning how software and digital applications are developed.',
  'I enjoy identifying and fixing problems with computers or internet connections.',
  'I am interested in how computer networks and connected devices work.',
  'I like setting up, configuring, and managing computer systems.',
  'I enjoy planning ideas for selling products or providing services.',
  'I like organising activities and making decisions with a team.',
  'I am interested in understanding how businesses attract customers and grow.',
  'I enjoy organising numbers and checking calculations for accuracy.',
  'I am interested in tracking income, expenses, and savings.',
  'I like analysing financial records to identify mistakes or differences.',
  'I am curious about how machines, structures, or electronic devices work.',
  'I enjoy designing or building things to solve practical problems.',
  'I am interested in using Mathematics and Science to understand real-world problems.'
 ]);
 assert.equal(new Set(V2_QUESTIONS.map(q=>q.id)).size,15);
 for(const field of V2_FIELDS)assert.equal(V2_QUESTIONS.filter(q=>q.field===field).length,3);
 assert.ok(V2_QUESTIONS.every(q=>q.text.bm.length>20));
 assert.deepEqual(LIKERT_OPTIONS.map(o=>o.value),[1,2,3,4,5]);
 assert.ok(LIKERT_OPTIONS.every(o=>o.text.en&&o.text.bm));
 assert.equal(questionnaire(V2_VERSION).questions,V2_QUESTIONS);
});
test('V2 validates every integer response, rejects missing/unknown fields and never coerces strings',()=>{
 assert.deepEqual(validateVersionAnswers(V2_VERSION,{V2_Q1:4}),{V2_Q1:4});
 for(const value of [0,6,2.5,'4',true,null,[],{},undefined])assert.throws(()=>validateVersionAnswers(V2_VERSION,{V2_Q1:value}));
 for(const value of [null,[],{}, {...answers(),Q1:['Q1_A']}])assert.throws(()=>validateVersionAnswers(V2_VERSION,value,true));
 for(const q of V2_QUESTIONS){const a=answers();delete a[q.id];assert.throws(()=>score(a));}
 assert.throws(()=>questionnaire('unknown'));
 assert.throws(()=>scoreVersion('unknown',answers()));
});
for(const [value,raw,percentage] of [[1,3,20],[3,9,60],[5,15,100]])test(`V2 all ${value}: five independent ${percentage}% scores, full tie, no unique winner`,()=>{
 const r=score(answers(Array(5).fill(value)));
 assert.equal(r.primary,null);assert.deepEqual(r.primaryTies,V2_FIELDS);assert.equal(r.ranking.length,5);
 for(const row of r.ranking){assert.equal(row.score,raw);assert.equal(row.percentage,percentage);assert.equal(row.rank,1);assert.equal(row.tied,true);}
});
test('V2 preserves a two-way top tie, separate parent-related subfields and uneven raw scores',()=>{
 const a=answers([5,1,4,2,5]);a.V2_Q7=3;
 const r=score(a);assert.deepEqual(r.scores,{COMPUTING:15,ICT:3,BUSINESS_STUDIES:11,ACCOUNTING:6,ENGINEERING:15});
 assert.deepEqual(r.primaryTies,['COMPUTING','ENGINEERING']);assert.equal(r.primary,null);
 assert.deepEqual(r.ranking.map(x=>x.rank),[1,1,3,4,5]);
 assert.equal(r.ranking.find(x=>x.category==='BUSINESS_STUDIES').percentage,11/15*100);
 assert.equal(score(answers([5,1,4,2,3])).primary,'COMPUTING');
});
test('V1 scoring and questionnaire remain unchanged and cannot be interpreted as V2',()=>{
 const a=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options[0].id]]));
 assert.deepEqual(scoreVersion(ASSESSMENT_VERSION,a),scoreAssessment(a));
 assert.equal(questionnaire(ASSESSMENT_VERSION).questions,QUESTIONS);
 assert.throws(()=>score(a));assert.throws(()=>scoreVersion(ASSESSMENT_VERSION,answers()));
});
test('V2 history displays stored analysis and bilingual question/scale snapshot without rescoring',()=>{
 const a=answers(),analysis={...score(a),questionnaireSnapshot:structuredClone(questionnaire(V2_VERSION))};
 analysis.ranking[0].percentage=61;analysis.questionnaireSnapshot.questions[0].text.en='Archived wording';
 const attempt={id:'history',questionnaireVersion:V2_VERSION,answers:a,analysis,completedAt:new Date()},before=JSON.stringify(attempt);
 const r=historicalAssessment(attempt,2);
 assert.equal(r.analysis.ranking[0].percentage,61);assert.equal(r.questions[0].text.en,'Archived wording');
 assert.equal(r.questions[0].answer.en,'Neutral');assert.equal(r.questionSource,'snapshot');assert.equal(r.questions.length,15);
 assert.equal(JSON.stringify(attempt),before);
});
test('V2 roadmap reads stored exact-field scores, ignores draft answers and safely handles malformed results',async()=>{
 const analysis=score(answers([5,1,4,2,3]));let query;
 const attempt={id:'saved',questionnaireVersion:V2_VERSION,completedAt:new Date(),answers:{},analysis};
 const db={assessmentAttempt:{findFirst:async q=>{query=q;return attempt;}}};
 const r=await roadmapAssessment(db,7);assert.equal(query.where.userId,7);assert.deepEqual(query.where.completedAt,{not:null});
 assert.deepEqual(r.ranking,analysis.ranking);assert.equal(r.status,'COMPLETED');assert.deepEqual(r.skills,[]);
 for(const bad of [null,{...analysis,ranking:{}},{...analysis,primaryTies:[]},{...analysis,ranking:[null,...analysis.ranking.slice(1)]}]){
  attempt.analysis=bad;assert.equal((await roadmapAssessment(db,7)).status,'UNAVAILABLE');
 }
});
test('dashboard V2 progress uses 15 valid numeric answers and keeps prior completion',()=>{
 const draft={activeUserId:7,questionnaireVersion:V2_VERSION,answers:{V2_Q1:5,V2_Q2:'5',Q1:['Q1_A']}};
 const run=attempts=>dashboardProgress({user:{id:7},attempts});
 assert.equal(run([draft]).draftProgress,7);draft.answers=answers();assert.equal(run([draft]).draftProgress,100);assert.equal(run([draft]).assessmentCompleted,0);
 assert.equal(run([{completedAt:new Date(),questionnaireVersion:ASSESSMENT_VERSION},draft]).assessmentCompleted,0);
 assert.equal(run([{completedAt:new Date(),questionnaireVersion:V2_VERSION},draft]).assessmentCompleted,1);
});
test('Compare uses independent V2 scores in English and Malay, retains academic grades and requirement rules',()=>{
 for(const language of ['en','bm'])for(const [left,right] of [['COMPUTING','ICT'],['BUSINESS_STUDIES','ACCOUNTING'],['ENGINEERING','COMPUTING']]){
  const t=(bm,en)=>language==='bm'?bm:en,d=comparisonFixture();
  d.recommended.field=left;d.interest.field=right;d.careerAssessment={status:'COMPLETED',...score(answers([5,1,4,2,3]))};
  const before=JSON.stringify(d),g=[d.recommended,d.interest].map(p=>pathwayGuidance(d,p,p.postSpm[0]?.id,t,language));
  for(let i=0;i<2;i++)assert.ok(g[i].assessmentText.includes(d.careerAssessment.scores[[left,right][i]]+'/15'));
  const insight=pathwayInsight(d,g,t,language);
  assert.doesNotMatch(insight,/does not distinguish|algorithm|classification|Decision Tree/i);
  assert.equal(JSON.stringify(d),before);
 }
});
test('Compare all-low ties never invent strong interest; incomplete assessment is explicit',()=>{
 const d=comparisonFixture(),t=(bm,en)=>en;d.recommended.field='COMPUTING';d.interest.field='ICT';
 d.careerAssessment={status:'COMPLETED',...score(answers([1,1,1,1,1]))};
 const g=[d.recommended,d.interest].map(p=>pathwayGuidance(d,p,null,t));
 assert.match(g[0].assessmentText,/20% \(3\/15\)/);assert.match(g[0].assessmentText,/does not necessarily indicate strong/);
 assert.match(pathwayInsight(d,g,t),/equal/);
 d.careerAssessment={status:'NOT_COMPLETED'};
 assert.equal(pathwayGuidance(d,d.recommended,null,t).assessmentText,'Complete your Career Assessment for more personalised guidance.');
});
test('assessment report distinguishes V2 ties and all five stored scores without reinterpreting V1',()=>{
 const attempts=[{id:'old',userId:1,completedAt:'2026-12-01',questionnaireVersion:ASSESSMENT_VERSION,analysis:{primary:'TECHNOLOGY',secondary:'BUSINESS'}},{id:'new',userId:2,completedAt:'2026-12-02',questionnaireVersion:V2_VERSION,analysis:score(answers([5,1,4,2,5]))}];
 const model=buildReportModel({id:1,category:'Assessment',name:'Assessment Summary'},{language:'en'},{students:[{id:1,name:'Old'},{id:2,name:'New'}],attempts});
 const rows=model.sections.find(s=>s.id==='attempts').rows;
 assert.match(rows.find(r=>r[0]==='New')[2],/V2 · Computing \/ Engineering/);
 assert.equal(rows.find(r=>r[0]==='New')[3],'Not applicable (V2)');
 assert.match(rows.find(r=>r[0]==='Old')[2],/Technology/);
 assert.equal(model.sections.find(s=>s.id==='v2-interests').rows.length,5);
});
