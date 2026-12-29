import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { mockSession, mockCredential } from '../fixtures/session.js';
import { createApp } from '../../server/index.js';
import { dashboardProgress } from '../../server/studentDashboard.js';
import { dashboardRecommendation, dashboardProgrammeTitle } from '../../src/dashboardPresentation.js';
import { adminText } from '../../src/adminPresentation.js';
import { historyOutsideScope } from '../../shared/studentScope.js';
import { V2_VERSION } from '../../shared/assessmentV2.js';
import { buildReportModel, recommendationFacts, readReportData } from '../../server/reportData.js';
import { reportCsv, reportPdf } from '../../server/reportExport.js';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { generateCourseRoadmap } from '../../server/courseRoadmap.js';
import { mappedRecords, mockContrastingOfferings, mockRepository, mockAttempt } from '../fixtures/courseRecommendation.js';

test('A1: authenticated admin dashboard and system report count submitted current attempts like student progress', async t => {
  const attempts = [mockAttempt(), mockAttempt('ICT'), {...mockAttempt(), completedAt:null},
    {...mockAttempt(), questionnaireVersion:'retired'}];
  const empty = {count:async()=>0, findMany:async()=>[]};
  const queries = [];
  const db = {
    user:{...empty,findUnique:async()=>({id:1,role:'ADMIN',sessionVersion:0,revokedSessions:[],password:mockCredential,status:'ACTIVE'})},
    academicResult:empty, recommendation:empty, university:empty, degreeProgramme:empty,
    educationPathway:empty, subjectPackage:empty,
    assessmentAttempt:{count:async({where})=>{
      queries.push(where);
      return attempts.filter(a=>a.questionnaireVersion===where.questionnaireVersion && a.completedAt!==where.completedAt.not).length;
    }}
  };
  const jwtSecret=randomBytes(32).toString('hex');
  const server=createApp(db,{jwtSecret,uploadsDir:'tmp/phase5b-test-uploads'}).listen(0,'127.0.0.1');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  await once(server,'listening');
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/admin/dashboard',
    {headers:{Authorization:'Bearer '+mockSession(1,jwtSecret)}});
  assert.equal(response.status,200);
  const expected=dashboardProgress({user:{id:101},attempts}).assessmentCompleted;
  assert.equal(expected,2);
  assert.equal((await response.json()).metrics.assessments,expected);
  assert.equal((await readReportData(db,'system',{})).counts[1],expected);
  assert.equal(queries.length,2);
  for(const where of queries)assert.deepEqual(where,{questionnaireVersion:V2_VERSION,completedAt:{not:null},user:{role:'STUDENT'}});
  assert.equal(adminText('bm','Completed Career Assessments'),'Penilaian Kerjaya Selesai');
});

async function record(level='BACHELOR_DEGREE') {
  const identity=mappedRecords('COMPUTING',level)[0];
  const offerings=mockContrastingOfferings(identity,level);
  const {db}=mockRepository({offerings,attempts:[mockAttempt()]});
  const request={mode:level==='DIPLOMA'?'ASSESSMENT':'CUSTOM',targetQualificationLevel:level};
  if(request.mode==='CUSTOM')request.selectedField='COMPUTING';
  const preview=await previewCourseRecommendations(db,101,request);
  const courseRoadmap=await generateCourseRoadmap(db,101,{request,programmeId:identity.id,
    offeringId:offerings[1].id,revision:preview.revision});
  return {id:12,userId:101,createdAt:'2026-12-01',programme:{name:'Changed live title'},
    decisionTrace:{courseRoadmap,catalogueSnapshot:{programme:{name:'Incomplete summary'}}}};
}

test('A2: saved programme and campus win over summary/live rows; conflicts and legacy warnings survive',async()=>{
  const row=await record(), original=structuredClone(row);
  const view=dashboardRecommendation(row);
  assert.equal(view.outsideCurrentScope,false);
  assert.equal(view.title,dashboardProgrammeTitle(row.decisionTrace.courseRoadmap.programme.name));
  assert.equal(view.href,'/student/roadmap/12');
  assert.deepEqual(row,original);
  for(const change of [s=>s.offering.programmeId++,s=>s.offering.offeringId=null,
    s=>s.programme.university.code='OTHER',s=>s.selection.field='ACCOUNTING',s=>s.programme.officialCode='OTHER']){
    const bad=structuredClone(row);change(bad.decisionTrace.courseRoadmap);
    assert.equal(historyOutsideScope(bad),true);
  }
  assert.equal(historyOutsideScope({programme:{id:-1,name:'Unmapped'}}),true);
  assert.equal(historyOutsideScope({decisionTrace:{roadmapSnapshot:{recommended:{field:'UNSUPPORTED'}}}}),true);
});

test('A2/A3: mixed history keeps classic plans and old catalogue snapshots independent of course saves',async()=>{
  const current=await record();
  const classic={id:4,userId:102,createdAt:'2026-10-10',decisionTrace:{roadmapSnapshot:{
    prediction:{field:'TECHNOLOGY'},
    recommended:{degrees:[{name:'Classic degree',provider:'UTM'}]},
    interest:{degrees:[{name:'Other interest',provider:'UPSI'}]}
  }}};
  const original={id:1,userId:103,createdAt:'2026-09-01',decisionTrace:{profile:'GENERAL_EXPLORATION',
    catalogueSnapshot:{programme:{name:'Original diploma',level:'DIPLOMA',university:{universityCode:'UPSI'}}}}};
  const recommendations=[current,classic,original], before=structuredClone(recommendations);
  assert.equal(dashboardRecommendation(classic).href,'/student/roadmap?plan=4');
  assert.equal(dashboardRecommendation(original).href,'/student/roadmap/1');
  assert.equal(historyOutsideScope(original),true);
  assert.deepEqual(recommendationFacts(classic).universities,['UTM']);
  assert.deepEqual(recommendationFacts(original).degrees,[]);
  const students=recommendations.map(r=>({id:r.userId,name:'Test '+r.userId}));
  const model=buildReportModel({category:'Recommendations'},{language:'en'},{students,recommendations});
  assert.equal(model.metrics[1].value,3);
  assert.equal(model.sections.find(s=>s.id==='destinations').rows.length,1);
  assert.equal(model.sections.find(s=>s.id==='recommendations').rows.length,3);
  const degrees=model.sections.find(s=>s.id==='degrees').rows.map(r=>r[0]);
  assert.deepEqual(degrees.sort(),['Classic degree',current.decisionTrace.courseRoadmap.programme.name].sort());
  assert.deepEqual(recommendations,before);
});

for(const level of ['BACHELOR_DEGREE','DIPLOMA'])test('A3: exact saved destination, routes, exports and filters: '+level,async()=>{
  const row=await record(level),s=row.decisionTrace.courseRoadmap;
  const req=s.offering.requirements[0];
  s.offering.requirements.push({...req,qualificationRoute:'STPM',offeringId:s.offering.offeringId+1},
    {...req,qualificationRoute:'FOUNDATION',academicSession:'different'},structuredClone(req));
  const original=structuredClone(row), facts=recommendationFacts(row);
  assert.equal(historyOutsideScope(row),false);
  assert.equal(facts.programmeId,s.programme.programmeId);
  assert.equal(facts.offeringId,s.offering.offeringId);
  assert.equal(facts.field,'COMPUTING');
  assert.equal(facts.campus,'SYNTHETIC Campus B');
  assert.deepEqual(facts.universities,[s.programme.university.code]);
  assert.deepEqual(facts.degrees,level==='DIPLOMA'?[]:[s.programme.name]);
  assert.deepEqual(facts.diplomas,level==='DIPLOMA'?[s.programme.name]:[]);
  assert.deepEqual(facts.qualificationRoutes,['SPM','DIPLOMA']);
  assert.deepEqual(facts.pathways,[]);
  const report={category:'Recommendations'},data={students:[{id:101,name:'Fixture'}],recommendations:[row]};
  assert.equal(buildReportModel(report,{university:'OTHER'},data).metrics[1].value,0);
  for(const language of ['en','bm']){
    const model=buildReportModel(report,{language,university:s.programme.university.code},data);
    const csv=reportCsv(model);
    assert.match(csv,/SYNTHETIC Campus B/);
    assert.doesNotMatch(csv,/Campus A|Incomplete summary|Changed live title/);
    assert.equal(model.sections.find(v=>v.id==='fields').rows[0][0],language==='bm'?'Pengkomputeran':'Computing');
    assert.equal(model.sections.find(v=>v.id==='degrees').rows.length,level==='DIPLOMA'?0:1);
    assert.equal((await reportPdf(model)).subarray(0,5).toString(),'%PDF-');
  }
  assert.deepEqual(row,original);
  s.offering.programmeId++;
  assert.deepEqual(recommendationFacts(row).universities,[]);
});
