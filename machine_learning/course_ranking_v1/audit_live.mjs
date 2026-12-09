// SELECT real catalogue only; all student inputs and saves are in-memory mocks.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {previewCourseRecommendations} from '../../server/courseRecommendation.js';
import {generateCourseRoadmap,saveCourseRoadmap} from '../../server/courseRoadmap.js';
import {writeCourseRoadmapReport} from '../../server/roadmapReport.js';
import {offeringInclude} from '../../server/catalogue.js';
import {referenceOfferingWhere} from '../../server/catalogueVisibility.js';
import {ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
import {mockAttempt} from '../../tests/fixtures/courseRecommendation.js';
process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED='true'; // this process only
const prisma=new PrismaClient();
try {
 const rows=await prisma.programmeOffering.findMany({where:referenceOfferingWhere,include:offeringInclude,orderBy:{id:'asc'}});
 const rowsBefore=JSON.stringify(rows),report=[];
 let grade='A',field='ENGINEERING';const saved=[];
 const db={programmeOffering:{findMany:async()=>structuredClone(rows)},
  academicResult:{findMany:async()=>['MATH','SCI','BI','BM','HIST'].map((code,i)=>({id:i+1,subjectId:i+1,grade,updatedAt:'2026-12-08T00:00:00Z',subject:{id:i+1,code,name:code}}))},
  assessmentAttempt:{findFirst:async()=>mockAttempt(field)},
  $queryRaw:async()=>[{id:101}],recommendation:{findFirst:async({where})=>saved.find(r=>r.decisionTrace.courseSaveKey===where.decisionTrace.equals),
    create:async({data})=>{const row={id:saved.length+1,...structuredClone(data)};saved.push(row);return row;}}};
 db.$transaction=async fn=>fn(db);
 for(field of ACTIVE_STUDENT_FIELDS) for(const level of ['DIPLOMA','BACHELOR_DEGREE']){
  const input={mode:'CUSTOM',selectedField:field,targetQualificationLevel:level,experimentalRanking:true};
  const a=await previewCourseRecommendations(db,101,input);
  const b=await previewCourseRecommendations(db,101,{...input,mode:'ASSESSMENT'});
  assert.deepEqual(a.courses,b.courses);assert.equal(a.selection.field,field);
  report.push({field,level,available:a.availableCourseCount,modelInvoked:a.ranking.modelInvoked,
    recommended:a.courses.map(c=>({programmeId:c.programmeId,offeringId:c.experimental.recommendedOfferingId,label:c.experimental.label})),browseable:a.browseCourses.length});
  if(!a.courses.length)continue;
  const c=a.courses[0],payload={request:input,programmeId:c.programmeId,offeringId:c.experimental.recommendedOfferingId,revision:a.revision};
  const s=await generateCourseRoadmap(db,101,payload);assert.equal(s.offering.offeringId,payload.offeringId);
  assert.equal(s.experimentalRanking.selectedOfferingHasPrediction,true);
  const savedResult=await saveCourseRoadmap(db,101,{...payload,revision:s.revision});
  const repeat=await saveCourseRoadmap(db,101,{...payload,revision:s.revision});assert.equal(savedResult.id,repeat.id);
  const lines=[],doc={fontSize(){return this;},text(s){lines.push(s);return this;}};writeCourseRoadmapReport(doc,s);
  assert.ok(lines.some(l=>l.includes('synthetic')||l.includes('Synthetic')));
  grade='D';const weak=await previewCourseRecommendations(db,101,input);assert.notEqual(weak.courses[0].experimental.label,c.experimental.label);
  await assert.rejects(generateCourseRoadmap(db,101,payload),{status:409});grade='A';
  if(a.browseCourses.length){const other=a.browseCourses[0];const exploration=await generateCourseRoadmap(db,101,{...payload,programmeId:other.programmeId,offeringId:other.offerings[0].offeringId});assert.equal(exploration.offering.offeringId,other.offerings[0].offeringId);assert.equal(exploration.experimentalRanking.selectedOfferingHasPrediction,false);}
 }
 assert.equal(JSON.stringify(rows),rowsBefore);
 const result={studentInputs:'SYNTHETIC_MOCK_ONLY',catalogue:'LIVE_MYSQL_READ_ONLY',studentQueries:0,databaseWrites:0,
  inMemorySaveCount:saved.length,checks:'Both modes, exact offerings, model invocation, changed grades, stale rejection, exploration, save reuse and PDF writer',report};
 await writeFile(new URL('live-audit-v1.json',import.meta.url),JSON.stringify(result,null,2),{flag:'wx'});
 console.log(JSON.stringify(result));
}finally{await prisma.$disconnect();}
