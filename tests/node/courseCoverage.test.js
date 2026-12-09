import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {rankCourseOptions,rankingFingerprint} from '../../server/courseRanking.js';
import {courseCandidateCatalogue} from '../../server/courseRecommendation.js';
import {mockOffering,mappedRecords} from '../fixtures/courseRecommendation.js';

// Artificial course masks ONLY to test tie behaviour. Not catalogue evidence.
test('equal model predictions remain ties even across the Top 3 display boundary',async()=>{
 const courses=courseCandidateCatalogue(mappedRecords('COMPUTING').slice(0,5).map(r=>mockOffering(r)),{targetQualificationLevel:'BACHELOR_DEGREE'},'COMPUTING',true).courses;
 const registry={mappings:courses.flatMap(c=>c.offerings.map(o=>({key:`${c.programmeId}:${o.offeringId}`,fingerprint:rankingFingerprint(c,o),subjects:['MATH'],sources:[],limitations:['SYNTHETIC TEST ONLY']})))};
 const r=await rankCourseOptions(courses,{results:[{subjectCode:'MATH',grade:'A'}]},{registry});
 assert.equal(r.ranking.modelInvoked,true);assert.equal(r.ranking.top3BoundaryTie,true);assert.equal(r.ranking.withinFieldDifferentiation,false);
 assert.equal(r.courses.length,3);assert.equal(r.browseCourses.length,2);
 for(const c of [...r.courses,...r.browseCourses]){assert.equal(c.experimental.modelTierRank,1);assert.equal(c.experimental.equalPredictionCount,5);assert.equal(c.experimental.orderWithinTier,'DISPLAY_ONLY_NOT_ACADEMIC');}
});
test('v2 selector loads audited real registry without changing the trained artifact or creating features',async()=>{
 const courses=JSON.parse(await readFile(new URL('../../machine_learning/course_coverage_v2/catalogue-2026-12-08/visible-courses.json',import.meta.url),'utf8')).filter(c=>c.field==='BUSINESS_STUDIES'&&c.level==='DIPLOMA');
 const prior=process.env.COURSE_RECOMMENDATION_FEATURE_REGISTRY_VERSION;
 try{
  process.env.COURSE_RECOMMENDATION_FEATURE_REGISTRY_VERSION='v2';
  const r=await rankCourseOptions(courses,{results:[{subjectCode:'MATH',grade:'A'}]});
  assert.equal(r.ranking.modelInvoked,true);assert.equal(r.courses.length,1);assert.equal(r.browseCourses.length,6);
  const manifest=JSON.parse(await readFile(new URL('../../machine_learning/course_ranking_v1/bundle-v1/manifest.json',import.meta.url),'utf8'));
  assert.equal(r.ranking.modelSha256,manifest.modelSha256);
  process.env.COURSE_RECOMMENDATION_FEATURE_REGISTRY_VERSION='../../arbitrary-path';
  const bad=await rankCourseOptions(courses,{results:[{subjectCode:'MATH',grade:'A'}]});
  assert.equal(bad.ranking.status,'MAPPING_UNAVAILABLE');assert.equal(bad.courses.length,0);assert.equal(bad.browseCourses.length,7);
 }finally{if(prior===undefined)delete process.env.COURSE_RECOMMENDATION_FEATURE_REGISTRY_VERSION;else process.env.COURSE_RECOMMENDATION_FEATURE_REGISTRY_VERSION=prior;}
});
