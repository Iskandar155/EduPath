import test from 'node:test';
import assert from 'node:assert/strict';
import {REPORT_TYPES,reportType} from '../../shared/reports.js';
import {buildReportModel,recommendationFacts,readReportData} from '../../server/reportData.js';
import {reportQuery} from '../../server/reportRoutes.js';
import {reportCsv,reportPdf} from '../../server/reportExport.js';
const report=category=>({id:1,category,name:REPORT_TYPES.find(t=>t.category===category).title[1],createdAt:'2026-11-24T00:00:00Z',user:{name:'Test Admin'}});
const students=[{id:1,name:'Test Student',status:'ACTIVE',createdAt:'2026-01-01T00:00:00Z',studentProfile:{studentId:'TEST001',formClass:'3A'},password:'NEVER_EXPOSE',email:'PRIVATE_EMAIL'}];
const rec=(id,field,date='2026-11-01T00:00:00Z')=>({id,userId:1,createdAt:date,decisionTrace:{roadmapSnapshot:{prediction:{field},recommended:{packages:[{name:'STEM'},{name:'STEM'}],postSpm:[{name:'Asasi',provider:'UiTM'}],degrees:[{name:'Software Engineering',provider:'UTM'}]}}}});
test('legacy Student Recommendation Summary is routed to recommendations, not raw student data',()=>assert.equal(reportType({category:'Students',name:'Student Recommendation Summary'}).id,'recommendations'));
test('all nine report categories render meaningful typed sections and honest empty data',()=>{
 for(const type of REPORT_TYPES){const m=buildReportModel(report(type.category),{language:'en'},{});assert.equal(m.type,type.id);assert.ok(m.sections.length);assert.ok(m.sections.every(s=>s.columns.length>=2&&s.rows.every(r=>r.length===s.columns.length)));assert.ok(m.metrics.every(v=>v.value===0));}
});
test('recommendation history and latest-per-student breakdown are separate, ties resolved by ID',()=>{
 const m=buildReportModel(report('Recommendations'),{language:'en'},{students,recommendations:[rec(2,'BUSINESS'),rec(3,'TECHNOLOGY'),rec(1,'ENGINEERING','2026-10-01T00:00:00Z')]});
 assert.equal(m.metrics[1].value,3);assert.equal(m.sections.find(s=>s.id==='recommendations').rows.length,1);assert.match(m.sections[0].rows[0][0],/Technology/i);assert.equal(m.sections.find(s=>s.id==='packages').rows[0][1],'1');assert.ok(!JSON.stringify(m).includes('NEVER_EXPOSE'));assert.ok(!JSON.stringify(m).includes('PRIVATE_EMAIL'));
});
test('university filters use matching snapshots and do not mix manual interest roadmaps',()=>{
 const r=rec(1,'TECHNOLOGY');r.decisionTrace.roadmapSnapshot.interest={field:'BUSINESS',degrees:[{name:'Unrelated',provider:'UPSI'}]};
 assert.deepEqual(recommendationFacts(r).universities,['UiTM','UTM']);const m=buildReportModel(report('Recommendations'),{language:'bm',university:'UPSI'},{students,recommendations:[r]});assert.equal(m.metrics[0].value,0);assert.equal(m.metrics[1].value,0);assert.ok(!JSON.stringify(m).includes('Unrelated'));
});
test('legacy diploma does not become a bachelor recommendation, missing fields are not guessed',()=>{
 const r={id:1,userId:1,programme:{name:'Diploma Test',level:'DIPLOMA',university:{universityCode:'UTHM'}},decisionTrace:{}};assert.deepEqual(recommendationFacts(r).degrees,[]);assert.equal(recommendationFacts(r).field,null);
});
test('assessment completion counts attempts; interest distribution uses latest completed per student',()=>{
 const attempts=[{id:'a',userId:1,completedAt:'2026-01-01',analysis:{primary:'BUSINESS'}},{id:'b',userId:1,completedAt:'2026-02-01',analysis:{primary:'TECHNOLOGY',secondary:'ENGINEERING'}},{id:'c',userId:1,createdAt:'2026-03-01',completedAt:null}];
 const m=buildReportModel(report('Assessment'),{language:'en'},{students,attempts});assert.deepEqual(m.metrics.map(v=>v.value),[1,2,1,1]);assert.equal(m.sections[0].rows.length,1);assert.match(m.sections[0].rows[0][0],/Technology/i);
});
test('academic distribution counts actual grades and no assumed passing threshold',()=>{
 const academics=[{userId:1,grade:'A',subject:{id:1,name:'Math'}},{userId:1,grade:'C+',subject:{id:2,name:'Custom subject'}}];const m=buildReportModel(report('Academic Performance'),{language:'en'},{students,academics});assert.deepEqual(m.metrics.map(x=>x.value),[1,1,2,2]);assert.equal(m.sections[0].rows.length,2);
});
test('strict filters reject bad dates, inverted periods and unknown fields',()=>{
 for(const q of [{from:'2026-02-30'},{from:'2026-11-02',to:'2026-11-01'},{status:'DELETED'},{university:'OTHER'},{password:'secret'}])assert.equal(reportQuery.safeParse(q).success,false);
 assert.equal(reportQuery.safeParse({from:'2024-02-29',to:'2026-11-24',language:'bm'}).success,true);
});
test('date filtering is inclusive of Malaysian end date and selects no private user fields',async()=>{
 let query;const db={user:{findMany:async q=>{query=q;return []; }},academicResult:{findMany:async()=>[]}};await readReportData(db,'students',{from:'2026-11-01',to:'2026-11-24',status:'ACTIVE'});
 assert.equal(query.where.createdAt.gte.toISOString(),'2026-10-31T16:00:00.000Z');assert.equal(query.where.createdAt.lt.toISOString(),'2026-11-24T16:00:00.000Z');assert.equal(query.where.status,'ACTIVE');for(const k of ['password','email','phone','icNumber'])assert.ok(!(k in query.select));
});
test('CSV is flattened, quoted, and formula-safe with no nested objects',()=>{
 const m=buildReportModel(report('Students'),{language:'en'},{students:[{...students[0],name:'=HYPERLINK("bad")'}]});const csv=reportCsv(m);assert.ok(csv.startsWith('\uFEFF'));assert.ok(csv.includes("'=HYPERLINK"));assert.ok(!csv.includes('[object Object]'));assert.ok(!csv.includes('PRIVATE_EMAIL'));
});
test('PDF is generated as a structured document for BM and EN',async()=>{
 for(const language of ['bm','en']){const bytes=await reportPdf(buildReportModel(report('Recommendations'),{language},{students,recommendations:[rec(1,'TECHNOLOGY')]}));assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>10000);}
});
