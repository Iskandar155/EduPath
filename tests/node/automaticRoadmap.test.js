import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticCatalogueRanking,collectCandidates} from '../../server/roadmapCandidates.js';
import {catalogueConfiguration} from '../../server/catalogueTree.js';
import {rankCourseOptions} from '../../server/courseRanking.js';
import {generateUnifiedRoadmap} from '../../server/unifiedRoadmap.js';
import {fiveFieldFixture} from '../fixtures/fiveFieldIntegration.js';
import {mockAttempt} from '../fixtures/courseRecommendation.js';
import {preparationGroups} from '../../shared/schoolPreparation.js';

const local={
  NODE_ENV:'development',COURSE_RECOMMENDATION_PREVIEW_ENABLED:'true',
  COURSE_RECOMMENDATION_MODEL:'five-field-v1',COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED:'true',
  COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED:'true',COURSE_RECOMMENDATION_CATALOGUE_VERSION:'v2'
};
test('automatic inference requires an enabled local v2 configuration',()=>{
  assert.equal(automaticCatalogueRanking(local),true);
  for(const key of Object.keys(local)){
    assert.equal(automaticCatalogueRanking({...local,[key]:key==='NODE_ENV'?'production':'false'}),false,key);
  }
  assert.equal(automaticCatalogueRanking({}),false);
});

test('ordinary Assessment and Custom use verified v2; changing only Mathematics, missing grades and operator rollback',async t=>{
  const previous=process.env;
  process.env={...previous,...local};
  t.after(()=>{process.env=previous;});
  const f=fiveFieldFixture();
  f.attempts[0]=mockAttempt('COMPUTING');
  const generate=async mode=>{
    const {snapshot,explore}=await generateUnifiedRoadmap(f.db,101,{format:'unified-v1',
      request:mode==='CUSTOM'?{mode,selectedField:'COMPUTING'}:{mode}});
    assert.equal(snapshot.selection.field,'COMPUTING');
    assert.ok(explore.some(p=>!p.experimental&&!p.offerings.some(o=>o.prediction)));
    return snapshot;
  };
  const results=[];
  for(const [mode,grades] of [['CUSTOM','AACCB'],['ASSESSMENT','EACCB']]){
    f.setGrades([...grades]);
    const s=await generate(mode);
    assert.equal(s.recommendationBasis,'DECISION_TREE');
    for(const group of [s.ranking,s.postRanking]){
      assert.equal(group.modelVersion,'catalogue-tree-v2');
      assert.equal(group.modelInvoked,true);
    }
    const predicted=s.degrees.filter(p=>p.experimental?.ranked);
    assert.equal(predicted.length,3);
    const tiers=predicted.map(p=>p.experimental.provisionalPriority);
    assert.deepEqual(tiers,[...tiers].sort((a,b)=>b-a));
    const row=[...predicted,...s.postSpm.filter(p=>p.experimental?.ranked)].map(p=>[p.programmeId,p.experimental.label]);
    console.log('Synthetic Computing',grades,row);
    results.push(row);
  }
  assert.notDeepEqual(results[0],results[1]);
  f.setGrades([]);
  const absent=await generate('CUSTOM');
  assert.equal(absent.recommendationBasis,'REFERENCE_ONLY');
  assert.equal(absent.ranking.modelInvoked,false);
  f.setGrades([...'AACCB']);
  process.env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED='false';
  const off=await generate('ASSESSMENT');
  assert.equal(off.ranking,null);
  assert.equal(off.recommendationBasis,'REFERENCE_ONLY');
  assert.equal(off.degrees.length,3);
});

test('a mismatched v2 response hash cannot attach predictions to a valid profile',async()=>{
  const {post}=collectCandidates(fiveFieldFixture().offerings,'COMPUTING');
  const config=await catalogueConfiguration('v2');
  let invoked=false;
  const result=await rankCourseOptions(post,{results:[{subjectCode:'MATH',grade:'A'}]},{
    ...config,invoke:async items=>{
      const output=await config.invoke(items);
      assert.equal(output.modelSha256,config.expectedModelSha256);
      invoked=true;
      return {...output,modelSha256:'0'.repeat(64)};
    }
  });
  assert.equal(invoked,true);
  assert.equal(result.ranking.status,'MODEL_UNAVAILABLE');
  assert.deepEqual(result.courses,[]);
  assert.equal(result.browseCourses.length,post.length);
  assert.ok(result.browseCourses.every(p=>!p.offerings.some(o=>o.prediction)));
});

test('preparation only promotes recorded options, keeps alternatives, translates and preserves old snapshots',()=>{
  const ict={selection:{field:'ICT'},academicEvidence:{results:[]},
    preparation:[{subjects:['Information and Communication Technology','ICT','Perniagaan']}]};
  assert.deepEqual(preparationGroups(ict,bm=>bm).relevant,['Teknologi Maklumat dan Komunikasi']);
  assert.deepEqual(preparationGroups(ict,(_,en)=>en).other,['Business']);
  const subjects=['Matematik','Physics','Fizik','Perniagaan','Sains Komputer','Prinsip Perakaunan','Original option'];
  for(const [field,first] of Object.entries({ENGINEERING:'Physics',ICT:'Computer Science',COMPUTING:'Computer Science',
    BUSINESS_STUDIES:'Business',ACCOUNTING:'Principles of Accounting'})){
    const s={selection:{field},academicEvidence:{results:[]},preparation:[{subjects}]};
    const before=structuredClone(s);
    const g=preparationGroups(s,(_,en)=>en);
    assert.deepEqual(g.core,['Mathematics']);
    assert.equal(g.relevant[0],first);
    assert.equal(g.other.includes('Original option'),true);
    assert.equal([...g.core,...g.relevant,...g.other].length,6);
    assert.deepEqual(s,before);
    s.schoolPackages=[{subjects:['Additional Mathematics','English']}];
    assert.deepEqual(preparationGroups(s,bm=>bm).core,['Matematik','Bahasa Inggeris']);
  }
});
