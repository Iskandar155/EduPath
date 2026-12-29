// Read-only audit: catalogue queries + synthetic grade inputs. Never writes SQL.
import 'dotenv/config';
import { Prisma } from '@prisma/client';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { offeringInclude } from '../server/catalogue.js';
import { programmeCompleteness } from '../shared/catalogueCompleteness.js';
import { programmeSubfield, ACTIVE_STUDENT_FIELDS, historyOutsideScope } from '../shared/studentScope.js';
import { courseCandidateCatalogue, previewCourseRecommendations } from '../server/courseRecommendation.js';
import { createApp } from '../server/index.js';
import { publicCourse } from '../server/courseDetails.js';
import { recommendationFacts } from '../server/reportData.js';
import { readIsolation, connectIsolation } from './phase4g-isolation.mjs';
import { randomBytes } from 'node:crypto';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
const output = 'docs/phase5a'; mkdirSync(output, { recursive: true });
const report = { scope: 'READ_ONLY_DATABASE_AUDIT_WITH_SYNTHETIC_GRADE_INFERENCE', sqlWrites: 0, endpoints: [], catalogue: {} };
const {db} = await fixtureDatabase(process.env.EDUPATH_AUDIT_DEMO_ENV);
try {
  report.flags = Object.fromEntries(['COURSE_RECOMMENDATION_PREVIEW_ENABLED','COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED','COURSE_RECOMMENDATION_MODEL'].map(k => [k, process.env[k] || 'UNSET']));
  for (const url of ['http://localhost:5173','http://localhost:4000/api/health','http://edupath.test:8080','http://edupath.test:8080/api/health']) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(5000) }); const body = await r.text(); report.endpoints.push({url,status:r.status,reactVite:body.includes('/@vite/client'),databaseConnected:body.includes('"database":"connected"')}); }
    catch { report.endpoints.push({url,status:'UNREACHABLE'}); }
  }
  report.schemaChecks = [];
  for (const model of Prisma.dmmf.datamodel.models) {
    const delegate = model.name[0].toLowerCase() + model.name.slice(1);
    // Select the mapped columns with a contradictory predicate: no personal rows.
    const key = model.fields.find(f => f.isId);
    const id = key.type === 'String' ? '' : 0;
    await db[delegate].findFirst({ where: { [key.name]: { equals: id, not: id } } });
    report.schemaChecks.push(model.name);
  }
  const rows = await db.programmeOffering.findMany({include:offeringInclude});
  const unique = list => new Set(list.map(r=>r.programmeId)).size;
  report.catalogue = { programmes:await db.degreeProgramme.count(),offerings:rows.length,progressionLinks:await db.pathwayProgrammeRelation.count(),visibility:{},byUniversity:{},fields:{} };
  for(const row of rows) {
    const c=programmeCompleteness(row),u=row.programme.university?.universityCode||row.programme.provider?.code||'UNKNOWN';
    report.catalogue.visibility[c.visibility]=(report.catalogue.visibility[c.visibility]||0)+1;
    const group=report.catalogue.byUniversity[u]??={offerings:0,missingCampus:0,missingDuration:0,missingRequirements:0};group.offerings++;
    for(const [key,field] of [['missingCampus','campus'],['missingDuration','duration'],['missingRequirements','requirements']])if(c.missing.includes(field))group[key]++;
  }
  report.catalogue.visibleScopedProgrammes=unique(rows.filter(r=>programmeSubfield(r.programme)&&programmeCompleteness(r).visibility==='VISIBLE'));
  const originalFlags={...process.env};
  process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED='true';process.env.COURSE_RECOMMENDATION_MODEL='five-field-v1';
  for(const field of ACTIVE_STUDENT_FIELDS){
    const item=report.catalogue.fields[field]={};
    for(const level of ['BACHELOR_DEGREE','DIPLOMA']){
      const catalogue=courseCandidateCatalogue(rows,{targetQualificationLevel:level},field,true);
      item[level]={availableProgrammes:catalogue.availableCourseCount,unavailable:catalogue.unavailable,modelExamples:[]};
      for(const values of [['A','E','C','C','B'],['C','A','A','A','B'],[null,null,null,null,null]]){
        const grades=['MATH','SCI','BI','BM','HIST'].flatMap((code,i)=>values[i]?[{id:i+1,subjectId:i+1,grade:values[i],subject:{id:i+1,code,name:code}}]:[]);
        const preview=await previewCourseRecommendations({programmeOffering:{findMany:async()=>rows},academicResult:{findMany:async()=>grades}},101,{mode:'CUSTOM',selectedField:field,targetQualificationLevel:level,experimentalRanking:true});
        item[level].modelExamples.push({syntheticGrades:values,selectedField:preview.selection.field,modelInvoked:preview.ranking.modelInvoked,recommended:preview.courses.map(c=>({programmeId:c.programmeId,code:c.officialCode,name:c.name,offeringId:c.experimental?.recommendedOfferingId,label:c.experimental?.label,rank:c.experimental?.modelTierRank})),browseCount:preview.browseCourses?.length||0});
      }
    }
  }
  for(const key of ['COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED','COURSE_RECOMMENDATION_MODEL'])if(originalFlags[key]===undefined)delete process.env[key];else process.env[key]=originalFlags[key];
  const source=JSON.parse(readFileSync('machine_learning/five_field_experiment_v1/run-v1/source.json'));
  report.pilot=source.profiles.map(p=>{const r=rows.find(o=>o.id===p.recordedFacts.offeringId&&o.programmeId===p.recordedFacts.programmeId);return {programmeId:p.recordedFacts.programmeId,offeringId:p.recordedFacts.offeringId,name:r?.programme.name,officialCode:r?.programme.officialCode,university:r?.programme.university?.universityCode,field:r&&programmeSubfield(r.programme),level:r?.programme.level,campus:r?publicCourse(r).facts.campus:null,hasCareerEnrichment:!!r?.programme.catalogueMetadata?.roadmapEnrichment?.fields?.includes('careers')};});
  const supported=rows.find(r=>r.programmeId===414).programme;
  report.historyScopeProbe={fullProgrammeOutsideScope:historyOutsideScope({programme:supported}),courseSaveShapeOutsideScope:historyOutsideScope({decisionTrace:{courseRoadmap:{programme:{programmeId:414}},catalogueSnapshot:{programme:{name:supported.name,university:supported.university}}}})};
  const facts=recommendationFacts({programme:supported,decisionTrace:{courseRoadmap:{selection:{field:'COMPUTING'},programme:{programmeId:414,level:'BACHELOR_DEGREE',name:supported.name}},catalogueSnapshot:{programme:{name:supported.name,university:supported.university}}}});
  report.adminReportCourseSnapshotProbe={expectedField:'COMPUTING',reportedField:facts.field,expectedDegreeCount:1,reportedDegreeCount:facts.degrees.length};
  const marker=process.env.EDUPATH_AUDIT_DEMO_ENV;
  if(marker){
    const config=readIsolation(marker);
    if(!config.ready)throw Error('Ready isolated synthetic environment required');
    const isolated=await connectIsolation(config),secret=randomBytes(48).toString('hex');
    const server=createApp(isolated,{jwtSecret:secret,uploadsDir:'tmp/phase5a-uploads',courseRecommendationPreviewEnabled:true}).listen(0,'127.0.0.1');
    await new Promise(resolve=>server.once('listening',resolve));
    try{
      report.isolatedReadOnlyApi=[];
      // Compare the adapters with actual stored synthetic snapshots, not student data.
      const saved=await isolated.recommendation.findMany({
        select:{decisionTrace:true,programme:{include:{university:true,provider:true}}}
      });
      report.isolatedSnapshotChecks=saved.filter(r=>r.decisionTrace?.courseRoadmap).map(r=>{
        const snapshot=r.decisionTrace.courseRoadmap, facts=recommendationFacts(r);
        return {
          programmeId:snapshot.programme.programmeId,offeringId:snapshot.offering.offeringId,
          mappedField:programmeSubfield(r.programme),snapshotField:snapshot.selection.field,
          snapshotLevel:snapshot.programme.level,outsideScope:historyOutsideScope(r),
          reportField:facts.field,reportedDegreeCount:facts.degrees.length
        };
      });
      for(const role of ['STUDENT','ADMIN']){
        const owner=config.accounts.find(a=>a.role===role),token=await fixtureSession(isolated,owner.id,secret);
        const paths=role==='STUDENT'?['/student/dashboard','/student/profile','/student/academic-results','/student/assessments','/student/roadmaps/current','/student/recommendations','/student/favorites','/universities','/catalogue','/admin/dashboard']:['/admin/dashboard','/admin/students?search=demo','/admin/programmes?search=computer','/admin/catalogue/offerings','/admin/requirement-options','/admin/requirement-programmes','/admin/reports','/admin/subject-packages','/admin/pathways','/admin/universities'];
        for(const path of paths){const response=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{headers:{Authorization:`Bearer ${token}`}});const body=await response.json();report.isolatedReadOnlyApi.push({role,path,status:response.status,...(path==='/admin/dashboard'?{reportedAssessments:body.metrics?.assessments,currentCompletedAttempts:await isolated.assessmentAttempt.count({where:{completedAt:{not:null}}})}:{})});}
      }
      const unauth=await fetch(`http://127.0.0.1:${server.address().port}/api/student/profile`);report.unauthenticatedProfileStatus=unauth.status;
    }finally{await new Promise(resolve=>server.close(resolve));await isolated.$disconnect();}
  }
  report.completed=true;
}catch(error){report.completed=false;report.errorCode=error.code||error.name;process.exitCode=1;}
finally{await db.$disconnect();writeFileSync(`${output}/runtime-evidence.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({completed:report.completed,errorCode:report.errorCode,output:`${output}/runtime-evidence.json`}));}
