import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVE_STUDENT_FIELDS,programmeSubfield,supportedSubfields,REVIEWED_PROGRAMME_SCOPE,historyOutsideScope} from '../../shared/studentScope.js';
import {generateRoadmaps} from '../../server/roadmapEngine.js';
import {predictAcademicDirection} from '../../server/academicTree.js';
import {pathwayGuidance,pathwayInsight} from '../../src/pathwayGuidance.js';
import {assessmentRecommendation} from '../../server/assessmentRoutes.js';
import {QUESTIONS} from '../../shared/assessment.js';
import {scoreAssessment} from '../../server/assessmentScoring.js';
import {verifiedOptions} from '../../server/catalogue.js';
import {registerRoadmapRoutes} from '../../server/roadmapRoutes.js';
const academics=(values)=>Object.entries(values).map(([code,grade],i)=>({id:i+1,grade,subject:{id:i+1,code,name:code==='MATH'?'Mathematics':code==='SCI'?'Science':code}}));
const mock=grades=>({academicResult:{findMany:async()=>grades},subjectPackage:{findMany:async()=>[]},programmeOffering:{findMany:async()=>[]}});
test('five reversible display keys do not redefine the six-category classifier',()=>{
 assert.deepEqual(ACTIVE_STUDENT_FIELDS,['COMPUTING','ICT','BUSINESS_STUDIES','ACCOUNTING','ENGINEERING']);
 assert.deepEqual(supportedSubfields('TECHNOLOGY'),['COMPUTING','ICT']);assert.deepEqual(supportedSubfields('BUSINESS'),['BUSINESS_STUDIES','ACCOUNTING']);assert.deepEqual(supportedSubfields('ENGINEERING'),['ENGINEERING']);
});
test('reviewed identity is required; broad labels and ambiguous awards never infer a mapping',()=>{
 assert.equal(new Set(REVIEWED_PROGRAMME_SCOPE.map(p=>p.id)).size,135);assert.equal(REVIEWED_PROGRAMME_SCOPE.filter(p=>p.field!=='ENGINEERING').length,62);
 for(const row of REVIEWED_PROGRAMME_SCOPE){const p={...row,provider:{code:row.provider}};assert.equal(programmeSubfield(p),row.field);assert.equal(programmeSubfield({...p,name:p.name+' changed'}),null);assert.equal(programmeSubfield({...p,officialCode:'UNREVIEWED'}),null);assert.equal(programmeSubfield({...p,provider:{code:'OTHER'}}),null);assert.equal(programmeSubfield({...p,fieldOfStudy:'Other'}),null);}
 for(const id of [80,81,82,188,189,192,193,194,195,196,197,299,175,524,472,473,489])assert.equal(programmeSubfield({id,name:'Business Computing',categories:['TECHNOLOGY','BUSINESS']}),null);
 assert.equal(programmeSubfield(null),null);
});
test('academic parents require explicit exploration, never an invented subfield prediction',async()=>{
 for(const grades of [academics({MATH:'A',SCI:'A',CS:'A'}),academics({MATH:'B',SCI:'D',BM:'B'})]){
  const db=mock(grades),before=JSON.stringify(grades),original=predictAcademicDirection(grades),r=await generateRoadmaps(db,1);
  assert.deepEqual(r.prediction,original);assert.equal(r.recommended.field,null);assert.equal(r.recommended.degrees.length,0);assert.equal(r.academicOptions.length,2);
  for(const field of r.academicOptions){const chosen=await generateRoadmaps(db,1,null,field);assert.deepEqual(chosen.prediction,original);assert.equal(chosen.recommended.field,field);assert.equal(chosen.recommended.scopeSelection,true);}
  assert.equal(JSON.stringify(grades),before);
 }
});
test('outside-scope or missing academic result remains intact; all five interests can be explored read-only',async()=>{
 for(const grades of [[],academics({PSV:'A',MATH:'C',BM:'C'})]){
  const db=mock(grades),original=predictAcademicDirection(grades);
  for(const field of ACTIVE_STUDENT_FIELDS){const r=await generateRoadmaps(db,1,field);assert.deepEqual(r.prediction,original);assert.deepEqual(r.academicOptions,[]);assert.equal(r.recommended.field,null);assert.equal(r.interest.field,field);assert.deepEqual(r.interest.degrees,[]);}
  await assert.rejects(generateRoadmaps(db,1,'HEALTH_SCIENCE'),{status:422});await assert.rejects(generateRoadmaps(db,1,null,'ICT'),{status:422});
 }
});
test('original history is labelled, not mutated or silently reclassified',()=>{
 const legacy={decisionTrace:{roadmapSnapshot:{recommended:{field:'HEALTH_SCIENCE',postSpm:[],degrees:[]}}}},before=JSON.stringify(legacy);assert.equal(historyOutsideScope(legacy),true);assert.equal(JSON.stringify(legacy),before);
 const p=REVIEWED_PROGRAMME_SCOPE[0];assert.equal(historyOutsideScope({programme:{...p,provider:{code:p.provider}}}),false);
});
test('assessment interests remain broad; subfields get distinct guidance without invented scores',()=>{
 const t=(bm,en)=>en,plan=field=>({field,packages:[],postSpm:[],degrees:[],careers:[]}),d={academics:academics({MATH:'A',SCI:'D'}),recommended:plan('COMPUTING'),interest:plan('ICT'),careerAssessment:{status:'COMPLETED',ranking:[{category:'TECHNOLOGY',score:10,rank:1}],skills:[]}};
 const a=pathwayGuidance(d,d.recommended,null,t),b=pathwayGuidance(d,d.interest,null,t);assert.match(a.assessmentText,/broad interests/);assert.doesNotMatch(a.assessmentText,/Computing is among/);assert.notDeepEqual(a.study,b.study);assert.match(pathwayInsight(d,[a,b],t),/does not distinguish/);
 d.careerAssessment={status:'NOT_COMPLETED'};assert.match(pathwayGuidance(d,d.interest,null,t).assessmentText,/Complete your Career Assessment/);
});
test('unsupported assessment is preserved and cannot create a new recommendation',async()=>{
 const answers=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options.find(o=>o.category==='HEALTH_SCIENCE').id]])),attempt={userId:1,completedAt:new Date(),answers},before=JSON.stringify(attempt);
 await assert.rejects(assessmentRecommendation({},1,attempt),e=>e.assessmentCode==='OUTSIDE_SCOPE');assert.equal(JSON.stringify(attempt),before);
});
test('cross-parent interest explanations name the observed broad area, not a predicted subtype',()=>{
 const plan=field=>({field,packages:[],postSpm:[],degrees:[],careers:[]}),t=(bm,en)=>en,d={academics:[],recommended:plan('COMPUTING'),interest:plan('ACCOUNTING'),careerAssessment:{status:'COMPLETED',ranking:[{category:'BUSINESS',score:10,rank:1},{category:'TECHNOLOGY',score:4,rank:2}]}};
 const guidance=[d.recommended,d.interest].map(p=>pathwayGuidance(d,p,null,t)),insight=pathwayInsight(d,guidance,t);assert.match(insight,/stronger interest in Business/);assert.doesNotMatch(insight,/stronger interest in Accounting/);
 d.recommended.field=null;const missing=pathwayInsight(d,[pathwayGuidance(d,d.recommended,null,t),guidance[1]],t);assert.match(missing,/unavailable until both pathways/);assert.doesNotMatch(missing,/stronger interest/);
});
test('existing Engineering prediction directly produces an Engineering roadmap, never rewrites grades or other outcomes',async()=>{
 const grades=academics({MATH:'A',SCI:'A',DT:'A'}),before=JSON.stringify(grades),prediction=predictAcademicDirection(grades);
 assert.equal(prediction.field,'ENGINEERING');
 for(const field of ACTIVE_STUDENT_FIELDS){const r=await generateRoadmaps(mock(grades),42,field);assert.deepEqual(r.prediction,prediction);assert.equal(r.academicField,'ENGINEERING');assert.deepEqual(r.academicOptions,['ENGINEERING']);assert.equal(r.recommended.scopeSelection,false);assert.equal(r.interest.field,field);}
 assert.equal(JSON.stringify(grades),before);
 await assert.rejects(generateRoadmaps(mock(academics({MATH:'A',SCI:'A',CS:'A'})),42,null,'ENGINEERING'),{status:422});
});
test('Engineering comparisons reuse only actual completed assessment findings in both languages',()=>{
 const grades=academics({MATH:'A',SCI:'D',DT:'B'}),plan=field=>({field,packages:[],postSpm:[],degrees:[],careers:[]});
 for(const field of ACTIVE_STUDENT_FIELDS)for(const language of ['en','bm']){
  const t=(bm,en)=>language==='bm'?bm:en,d={academics:grades,recommended:plan('ENGINEERING'),interest:plan(field),careerAssessment:{status:'COMPLETED',ranking:[{category:'ENGINEERING',score:8,rank:1}]}};
  const left=pathwayGuidance(d,d.recommended,null,t,language),right=pathwayGuidance(d,d.interest,null,t,language);assert.equal(left.signal,8);assert.ok(left.study.length&&left.skills.length&&left.preparation.length);assert.equal(left.careers.length,0);assert.doesNotMatch(pathwayInsight(d,[left,right],t,language),/algorithm|Decision Tree|probability/i);
  d.careerAssessment={status:'NOT_COMPLETED'};assert.equal(pathwayGuidance(d,d.recommended,null,t,language).signal,null);
 }
});
test('Engineering catalogue identity uses award, provider and level; software stays Computing',()=>{
 for(const id of [21,361,413,414]){const p=REVIEWED_PROGRAMME_SCOPE.find(p=>p.id===id);assert.equal(programmeSubfield(p),'COMPUTING');}
 for(const id of [76,142,185,192,196,289,335,435,436,437,472,489])assert.ok(!REVIEWED_PROGRAMME_SCOPE.some(p=>p.id===id&&p.field==='ENGINEERING'));
 const p=REVIEWED_PROGRAMME_SCOPE.find(p=>p.id===376);assert.equal(programmeSubfield(p),'ENGINEERING');assert.equal(programmeSubfield({...p,level:'EDUCATION'}),null);
 assert.equal(REVIEWED_PROGRAMME_SCOPE.filter(p=>p.field==='ENGINEERING'&&p.provider==='UPSI').length,0);
});
test('Engineering recommendation creation uses reviewed pending-field catalogue identity and unchanged assessment scoring',async()=>{
 const p=REVIEWED_PROGRAMME_SCOPE.find(p=>p.id===326),answers=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options.find(o=>o.category==='ENGINEERING').id]]));
 const row={id:558,programmeId:p.id,identityKey:'fixture',campus:'Campus fixture',academicSession:null,verificationStatus:'PENDING_VERIFICATION',source:{url:'https://uthm.edu.my/fixture.pdf',contentHash:'a'.repeat(64)},nextSteps:[],programme:{...p,status:'ACTIVE',verificationStatus:'VERIFIED',duration:'4 years',provider:{code:'UTHM'},university:{universityCode:'UTHM',status:'ACTIVE'},catalogueMetadata:{sourceIdentity:'fixture'},careers:['Civil Engineer']},requirements:[{id:1,offeringId:558,qualificationRoute:'SPM',scope:'PROGRAMME_SPECIFIC',sourceUrl:'https://uthm.edu.my/fixture.pdf',conditions:{officialText:'Minimum grade C in Mathematics at SPM.',rules:{type:'GRADE',subject:'Mathematics',minimum:'C',qualification:'SPM'}}}]};
 let saved;const db={...mock(academics({MATH:'A',SCI:'A',BM:'A'})),subjectPackage:{findFirst:async()=>null},educationPathway:{findFirst:async()=>null,findMany:async()=>[]},degreeProgramme:{findMany:async()=>[]},programmeOffering:{findMany:async()=>[row]},recommendation:{create:async args=>{saved=args.data;return args.data;}}};
 const attempt={id:'fixture',userId:42,completedAt:new Date(),answers},before=JSON.stringify(attempt);await assessmentRecommendation(db,42,attempt);
 assert.equal(saved.programmeId,326);assert.deepEqual(saved.decisionTrace.inputSnapshot.analysis,scoreAssessment(answers));assert.deepEqual(saved.careers,['Civil Engineer']);assert.equal(JSON.stringify(attempt),before);
 assert.deepEqual(await verifiedOptions(db,{programmeFields:['Engineering']},{primary:'TECHNOLOGY'}),[]);
 row.requirements=[];assert.deepEqual(await verifiedOptions(db,{programmeFields:[]},{primary:'ENGINEERING'}),[]);
});
test('save handler accepts an exact Engineering preview without inventing an interest choice (mock database only)',async()=>{
 const db=mock(academics({MATH:'A',SCI:'A',DT:'A'})),routes=new Map();let stored,response;
 db.$transaction=async f=>f(db);db.recommendation={create:async({data})=>{stored=data;return {...data,id:999};}};
 const app={get:()=>{},post:(path,...handlers)=>routes.set(path,handlers.at(-1))};
 registerRoadmapRoutes(app,db,()=>{},()=>()=>{},f=>f);
 const preview=await generateRoadmaps(db,42),res={status(code){assert.equal(code,201);return this;},json(value){response=value;}};
 await routes.get('/api/student/roadmaps')({user:{id:42},body:{revision:preview.revision}},res);
 assert.equal(response.id,999);assert.equal(stored.decisionTrace.roadmapSnapshot.academicField,'ENGINEERING');assert.deepEqual(stored.decisionTrace.roadmapSnapshot.prediction,preview.prediction);assert.deepEqual(stored.interestAreas,[]);assert.equal(stored.programmeId,null);
});
