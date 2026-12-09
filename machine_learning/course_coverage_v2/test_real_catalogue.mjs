// Actual catalogue courses; ONLY student profiles below are synthetic scenarios.
// No MySQL connection, training-label generation, or production data mutations.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {rankCourseOptions} from '../../server/courseRanking.js';
import {ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
const base=new URL('./',import.meta.url),read=async name=>JSON.parse(await readFile(new URL(name,base),'utf8'));
const courses=await read('catalogue-2026-12-08/visible-courses.json'),registry=await read('review-v2/registry-v2.json');
const before=JSON.stringify(courses),profiles=[
 {name:'Strong Mathematics, weaker Science',grades:{MATH:'A',SCI:'D',BI:'B',BM:'B',HIST:'B'}},
 {name:'Stronger Science, weaker Mathematics',grades:{MATH:'D',SCI:'A',BI:'B',BM:'B',HIST:'B'}},
 {name:'Both strong',grades:{MATH:'A',SCI:'A',BI:'B',BM:'B',HIST:'B'}},
 {name:'Both need preparation',grades:{MATH:'D',SCI:'D',BI:'B',BM:'B',HIST:'B'}},
 {name:'Missing academic evidence',grades:{}}
];
const results=[];
for(const field of ACTIVE_STUDENT_FIELDS)for(const level of ['DIPLOMA','BACHELOR_DEGREE']){
 const options=courses.filter(c=>c.field===field&&c.level===level),scenarios=[];
 for(const profile of profiles){
  const evidence={results:Object.entries(profile.grades).map(([subjectCode,grade])=>({subjectCode,grade}))};
  const r=await rankCourseOptions(options,evidence,{registry});
  assert.ok(r.courses.length<=3);assert.equal(new Set(r.courses.map(c=>c.programmeId)).size,r.courses.length);
  assert.equal(r.courses.length+r.browseCourses.length,options.length);
  for(const c of [...r.courses,...r.browseCourses]){assert.equal(c.field,field);assert.equal(c.currentEligible,null);assert.deepEqual(c.offerings,options.find(o=>o.programmeId===c.programmeId).offerings);}
  for(const c of r.courses)assert.ok(c.offerings.some(o=>o.offeringId===c.experimental.recommendedOfferingId));
  if(!Object.keys(profile.grades).length)assert.equal(r.courses.length,0);
  scenarios.push({profile:profile.name,grades:profile.grades,modelInvoked:r.ranking.modelInvoked,withinFieldDifferentiation:r.ranking.withinFieldDifferentiation,
   predictedCourses:r.courses.map(c=>({programmeId:c.programmeId,officialCode:c.officialCode,name:c.name,offeringId:c.experimental.recommendedOfferingId,label:c.experimental.label,modelTierRank:c.experimental.modelTierRank})),
   browsable:r.browseCourses.length});
 }
 const changedClass=scenarios[2].predictedCourses.some(p=>scenarios[3].predictedCourses.find(q=>q.programmeId===p.programmeId)?.label!==p.label);
 const realComparison=scenarios.some(s=>s.withinFieldDifferentiation);
 results.push({field,level,visibleProgrammes:options.length,classChangesForRealCourse:changedClass,
  realWithinFieldRankingDemonstrated:realComparison,top3Acceptance:realComparison&&scenarios.some(s=>s.predictedCourses.length===3)?'DEMONSTRATED':'BLOCKED_NOT_DEMONSTRATED',
  blocker:options.length<3?'Fewer than three catalogue programmes at this destination level; features also incomplete.':'At most one evidence-backed programme; cannot compare multiple real courses academically.',scenarios});
 console.log(`${field}/${level}: ${realComparison?'DIFFERENTIATED':'BLOCKED real within-field ranking'}; real-course class change=${changedClass}`);
}
assert.equal(JSON.stringify(courses),before);
assert.equal(results.filter(r=>r.classChangesForRealCourse).length,3);
assert.equal(results.filter(r=>r.realWithinFieldRankingDemonstrated).length,0);
const report={dataOrigin:'REAL_CATALOGUE_WITH_SYNTHETIC_PROFILE_SCENARIOS',model:'Actual existing trained sklearn DecisionTreeClassifier invoked',
 modelSha256:createHash('sha256').update(await readFile(new URL('../course_ranking_v1/bundle-v1/model.joblib',base))).digest('hex'),
 checksPassed:'Identity, scope, maximum three distinct programmes, missing-grade abstention, preserved requirements, all-course exploration, actual model invocation and grade-sensitive real-course class predictions.',
 acceptancePassed:false,realTop3Demonstrations:0,blockedCombinations:10,results};
await writeFile(process.argv[2]?resolve(process.argv[2]):new URL('real-catalogue-test-results.json',base),JSON.stringify(report,null,2),{flag:'wx'});
