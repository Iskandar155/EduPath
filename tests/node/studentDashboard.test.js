import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardProgress,dashboardNextSteps} from '../../server/studentDashboard.js';
import {dashboardProgrammeTitle,dashboardRecommendation} from '../../src/dashboardPresentation.js';
import {ASSESSMENT_VERSION} from '../../shared/assessment.js';
import {V2_VERSION,V2_QUESTIONS} from '../../shared/assessmentV2.js';
const user={id:5,name:'Student',email:'test@example.invalid',phone:'+12025550160',studentProfile:{icNumber:'TEST',dateOfBirth:'2011-01-01',gender:'Female',nationality:'Malaysia'}};
const answers=Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,4]));
const draft=(data={})=>({activeUserId:5,questionnaireVersion:V2_VERSION,answers:{},...data});
test('completed assessment stays 100% when a new empty draft is started',()=>{
 const s=dashboardProgress({user,attempts:[{completedAt:new Date(),questionnaireVersion:V2_VERSION},draft()]});
 assert.equal(s.assessmentCompleted,1);assert.equal(s.assessmentAttempts,2);assert.equal(s.assessmentProgress,100);assert.equal(s.draftProgress,0);assert.ok(s.hasDraft);
});
test('all submitted attempts are counted, not a boolean 0/1',()=>{
 const s=dashboardProgress({user,attempts:[{completedAt:new Date(),questionnaireVersion:V2_VERSION},{completedAt:new Date(),questionnaireVersion:V2_VERSION},draft({answers})]});
 assert.equal(s.assessmentCompleted,2);assert.equal(s.assessmentAttempts,3);assert.equal(s.draftProgress,100);
});
test('unsubmitted complete answer set is a draft, not a completed attempt',()=>{
 const s=dashboardProgress({user,attempts:[draft({answers})]});assert.equal(s.assessmentCompleted,0);assert.equal(s.assessmentProgress,100);assert.equal(s.assessmentComplete,false);
});
test('draft progress uses only current valid integer answers',()=>{
 const s=dashboardProgress({user,attempts:[draft({answers:{V2_Q1:5,V2_Q2:'5',V2_Q3:6,invented:5}})]});
 assert.equal(s.draftProgress,7);assert.equal(s.assessmentProgress,7);
});
test('unknown questionnaire versions are not guessed and inactive drafts are not current',()=>{
 const s=dashboardProgress({user,attempts:[draft({questionnaireVersion:'future-version',answers})]});assert.equal(s.draftProgress,null);
 assert.equal(dashboardProgress({user,attempts:[draft({activeUserId:null})]}).hasDraft,false);
});
test('historical answers, completed attempts and old drafts do not count as current completion',()=>{
 const input={user,questionIds:[1,2],legacyAnswers:[{questionId:1,selections:['A']},{questionId:2,selections:['B']}],attempts:[{questionnaireVersion:ASSESSMENT_VERSION,completedAt:new Date()},draft({questionnaireVersion:ASSESSMENT_VERSION,answers})]};
 const before=JSON.stringify(input),s=dashboardProgress(input);
 assert.equal(s.assessmentCompleted,0);assert.equal(s.assessmentProgress,0);assert.equal(s.assessmentAttempts,0);assert.equal(s.hasDraft,false);
 const withDraft=dashboardProgress({...input,attempts:[...input.attempts,draft({answers})]});
 assert.equal(withDraft.assessmentCompleted,0);assert.equal(withDraft.assessmentProgress,100);assert.equal(withDraft.assessmentAttempts,1);assert.equal(withDraft.hasDraft,true);
 assert.equal(JSON.stringify(input),before);
});

test('empty student has no fake completion and optional bio/race do not reduce completion',()=>{
 assert.equal(dashboardProgress({user:{id:1}}).profileProgress,0);assert.equal(dashboardProgress({user:{id:1}}).assessmentProgress,0);
 assert.equal(dashboardProgress({user}).profileProgress,100);
});
test('next steps change with real progress and have no fictional due dates',()=>{
 const fresh=dashboardNextSteps({results:0,favorites:0,profileProgress:20});assert.deepEqual(fresh.map(s=>s.id),['assessment','academics','profile','favorites']);
 const ready=dashboardNextSteps({results:5,favorites:1,profileProgress:100,assessmentComplete:true,hasDraft:false});assert.deepEqual(ready.map(s=>s.id),['roadmap','reviewAcademics','universities']);
 assert.ok([...fresh,...ready].every(s=>!('due' in s)&&s.href.startsWith('/student/')));
});
test('programme casing preserves acronyms, mixed-case official names and original records',()=>{
 assert.equal(dashboardProgrammeTitle('BACHELOR OF SCIENCE IN IT (HONS.)'),'Bachelor Of Science In IT (Hons.)');
 assert.equal(dashboardProgrammeTitle('DIPLOMA UiTM in TESL'),'DIPLOMA UiTM in TESL');
 assert.equal(dashboardProgrammeTitle('IJAZAH UTHM AI'),'Ijazah UTHM AI');
});
test('recommendation preview uses immutable saved snapshot and never exposes a match percentage',()=>{
 const r={id:4,matchPercentage:99,programme:{name:'Changed'},decisionTrace:{catalogueSnapshot:{programme:{name:'SAVED PROGRAMME',university:{name:'University'}}}}};const before=JSON.stringify(r);
 const row=dashboardRecommendation(r);assert.equal(row.title,'Saved Programme');assert.equal(row.href,'/student/roadmap/4');assert.equal(row.matchPercentage,undefined);assert.equal(JSON.stringify(r),before);
 assert.equal(dashboardRecommendation({id:5}).title,'');
});
test('academic roadmap previews use saved programme names and open the saved plan',()=>{
 const item={id:8,programme:{name:'Changed live title'},decisionTrace:{roadmapSnapshot:{recommended:{degrees:[{name:'SAVED DEGREE',providerName:'UTM'}]}}}};
 const row=dashboardRecommendation(item);assert.equal(row.title,'Saved Degree');assert.equal(row.university,'UTM');assert.equal(row.href,'/student/roadmap?plan=8');
});
