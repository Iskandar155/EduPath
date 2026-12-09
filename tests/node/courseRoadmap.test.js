import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCourseRoadmap, saveCourseRoadmap } from '../../server/courseRoadmap.js';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { writeCourseRoadmapReport } from '../../server/roadmapReport.js';
import { registerCourseRecommendationRoutes } from '../../server/courseRecommendationRoutes.js';
import { mockRepository, mockContrastingOfferings, mockAttempt, mockOffering, mappedRecords } from '../fixtures/courseRecommendation.js';

function fixture(attempts = [mockAttempt('COMPUTING')]) {
 const rows=mockContrastingOfferings(), base=mockRepository({offerings:rows,attempts}), saved=[];
 const db={ academicResult:base.db.academicResult,assessmentAttempt:base.db.assessmentAttempt,programmeOffering:base.db.programmeOffering,
  $queryRaw:async()=>[{id:101}],recommendation:{findFirst:async({where})=>saved.find(r=>r.userId===where.userId&&r.decisionTrace.courseSaveKey===where.decisionTrace.equals),create:async({data})=>{const row={id:saved.length+1,...structuredClone(data)};saved.push(row);return row;}} };
 let queue=Promise.resolve();
 db.$transaction=(fn,options)=>{assert.equal(options.isolationLevel,'Serializable');const result=queue.then(()=>fn(db));queue=result.catch(()=>{});return result;};
 return {db,rows,saved};
}
async function input(db, mode='CUSTOM') {const request={mode,...(mode==='CUSTOM'?{selectedField:'COMPUTING'}:{})};const p=await previewCourseRecommendations(db,101,request);return {request,programmeId:p.courses[0].programmeId,offeringId:p.courses[0].offerings[1].offeringId,revision:p.revision};}
for(const mode of ['CUSTOM','ASSESSMENT'])test(mode+' generation preserves exact offering, grades, rules; no fabricated connections',async()=>{
 const {db}=fixture();const data=await input(db,mode),s=await generateCourseRoadmap(db,101,data);
 assert.equal(s.offering.offeringId,data.offeringId);assert.equal(s.offering.facts.campus,'SYNTHETIC Campus B');assert.equal(s.offering.facts.duration,'7 years');
 assert.equal(s.selection.field,'COMPUTING');assert.equal(s.currentEligible,null);assert.equal(s.pathways.length,0);assert.equal(s.careers.length,0);
 assert.equal(s.offering.requirements[0].conditions.rules.type,'ALL');assert.ok(s.academicEvidence.results.length);
});
test('CUSTOM works without assessment; ASSESSMENT tie does not invent selection',async()=>{
 const {db}=fixture([]);await generateCourseRoadmap(db,101,await input(db));
 const tied=fixture([mockAttempt('COMPUTING',['ICT'])]).db;
 await assert.rejects(generateCourseRoadmap(tied,101,{...(await input(db)),request:{mode:'ASSESSMENT'}}),{status:409});
});
test('stale preview, changed grades, forged offering and client identity are rejected',async()=>{
 const {db}=fixture(),data=await input(db),s=await generateCourseRoadmap(db,101,data);
 await assert.rejects(generateCourseRoadmap(db,101,{...data,offeringId:999999}),{status:409});
 await assert.rejects(generateCourseRoadmap(db,101,{...data,userId:202}));
 db.academicResult={findMany:async()=>[]};
 await assert.rejects(generateCourseRoadmap(db,101,data),{status:409});
 await assert.rejects(saveCourseRoadmap(db,101,{...data,revision:s.revision}),{status:409});
});
test('serialized concurrent saves are idempotent; new evidence creates new history',async()=>{
 const {db,saved}=fixture(),data=await input(db),s=await generateCourseRoadmap(db,101,data);
 const payload={...data,revision:s.revision};
 const results=await Promise.all([saveCourseRoadmap(db,101,payload),saveCourseRoadmap(db,101,payload)]);
 assert.equal(results[0].id,results[1].id);assert.equal(saved.length,1);assert.equal(results[1].reused,true);
 const original=structuredClone(saved[0]);db.academicResult={findMany:async()=>[]};
 const next=await input(db),newSnapshot=await generateCourseRoadmap(db,101,next);
 await saveCourseRoadmap(db,101,{...next,revision:newSnapshot.revision});
 assert.equal(saved.length,2);assert.deepEqual(saved[0],original);
 await assert.rejects(saveCourseRoadmap(db,202,payload),{status:409});
});
test('PDF writer uses frozen selected identity and compound requirements',async()=>{
 const {db}=fixture(),s=await generateCourseRoadmap(db,101,await input(db)),lines=[];
 const doc={fontSize(){return this;},text(v){lines.push(v);return this;}};
 writeCourseRoadmapReport(doc,s);const text=lines.join('\n');
 assert.match(text,/Campus B/);assert.match(text,/7 years/);assert.match(text,/All of:/);assert.match(text,/One of:/);assert.doesNotMatch(text,/Campus A|2 years/);
 assert.ok(text.includes('Offering ID: '+s.offering.offeringId));
});
test('only dated, documented progression reaches the exact offering; changed connection invalidates save',async()=>{
 const {db,rows}=fixture();
 const prior=mockOffering(mappedRecords('COMPUTING')[1],9998,'DIPLOMA');prior.academicSession=rows[1].academicSession;
 prior.nextSteps=[{id:1,fromOfferingId:prior.id,toOfferingId:rows[1].id,verificationStatus:'VERIFIED',academicSession:rows[1].academicSession,sourceUrl:'https://www.utm.my/research-test-source',conditions:{officialText:'SYNTHETIC conditional progression, not real admission evidence.'}}];
 rows.push(prior);
 const data=await input(db),s=await generateCourseRoadmap(db,101,data);
 assert.equal(s.pathways.length,1);assert.equal(s.pathways[0].connection.to,data.offeringId);
 prior.nextSteps[0].academicSession='different-session';
 await assert.rejects(saveCourseRoadmap(db,101,{...data,revision:s.revision}),{status:409});
 assert.equal((await generateCourseRoadmap(db,101,data)).pathways.length,0);
});
test('new endpoints reuse student auth and fail closed behind flag without database calls',async()=>{
 const routes=[],auth=()=>{},student=()=>{};
 registerCourseRecommendationRoutes({get(){},post:(...args)=>routes.push(args)},new Proxy({},{get(){throw Error('Unexpected DB');}}),auth,role=>{assert.equal(role,'STUDENT');return student;},fn=>fn,{enabled:false});
 for(const path of ['generate','save']){const route=routes.find(r=>r[0].endsWith('/'+path));assert.equal(route[1],auth);assert.equal(route[2],student);let status,body;const res={set(){},status(s){status=s;return this;},json(v){body=v;}};await route.at(-1)({user:{id:101}},res);assert.equal(status,404);assert.equal(body.code,'COURSE_PREVIEW_DISABLED');}
});
