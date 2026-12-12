import test from 'node:test';
import assert from 'node:assert/strict';
import {generateUnifiedRoadmap as generate,saveUnifiedRoadmap as save} from '../../server/unifiedRoadmap.js';
import {configureLocal} from '../../scripts/local-dev.mjs';
import {recommendationFacts} from '../../server/reportData.js';
import {historyOutsideScope} from '../../shared/studentScope.js';
import {dashboardRecommendation} from '../../src/dashboardPresentation.js';
import {mockRepository,mockAttempt,mappedRecords,mockContrastingOfferings,mockGrades} from '../fixtures/courseRecommendation.js';
import {fiveFieldFixture,fields,modelFlags,pilotSource} from '../fixtures/fiveFieldIntegration.js';

const format='unified-v1';
const custom=(selectedField='COMPUTING',experimentalRanking=false)=>({format,request:{mode:'CUSTOM',selectedField,experimentalRanking}});
const assessed={format,request:{mode:'ASSESSMENT'}};
const saveBody=(s,preference=null)=>({format,request:s.request,revision:s.revision,preference});
const offers=()=>mappedRecords('COMPUTING').slice(0,4).flatMap(r=>mockContrastingOfferings(r));

test('unified selection resolves latest ties explicitly and never reclassifies grades',async()=>{
  const {db}=mockRepository({attempts:[mockAttempt('ICT',['ACCOUNTING'])],offerings:offers()});
  assert.equal((await generate(db,101,assessed)).status,'NEEDS_FIELD_SELECTION');
  assert.equal((await generate(db,202,assessed)).status,'ASSESSMENT_REQUIRED');
  await assert.rejects(generate(db,101,{format,request:{mode:'ASSESSMENT',selectedField:'COMPUTING'}}),{status:422});
  const {snapshot:s}=await generate(db,101,{format,request:{mode:'ASSESSMENT',selectedField:'ICT'}});
  assert.equal(s.selection.field,'ICT');
  assert.deepEqual([s.degrees,s.careers,s.postSpm,s.preparation],[[],[],[],[]]);
  await assert.rejects(generate(db,101,{...custom(),userId:202}));
});

test('unranked contextual alternatives use only matching sourced records; no fabricated school package',async()=>{
  const offerings=offers();
  const {db,calls}=mockRepository({offerings,attempts:[]});
  const {snapshot:s,explore}=await generate(db,101,custom());
  assert.ok(!calls.some(([method])=>method==='assessment'));
  assert.equal(s.ranking,null);
  assert.equal(s.degrees.length,3);
  assert.equal(explore.length,1);
  assert.equal(s.preference,null);
  assert.ok(s.postSpm.every(p=>p.routeOnly&&p.reference.sources.length));
  assert.equal(s.postSpm.length,1);
  assert.ok(s.preparation.some(e=>e.subjects.includes('Mathematics')));
  const r=s.degrees[0].offerings[0].requirements[0];
  assert.equal(r.conditions.rules.type,'ALL');
  assert.deepEqual(r.conditions.rules.children.map(c=>c.type),['ANY','AT_LEAST','MANUAL']);
  for(const o of offerings)o.requirements.forEach(r=>{r.sourceUrl=null;});
  const {snapshot:after}=await generate(db,101,custom());
  assert.deepEqual(after.postSpm,[]);
  assert.deepEqual(after.preparation,[]);
});

test('optional preference: stale guards, exact extra offering, repeated save, history and reporting',async()=>{
  const grades=mockGrades(),offerings=offers(),saved=[];
  const {db:base}=mockRepository({grades,offerings});
  const db={...base,$transaction:fn=>fn(db),$queryRaw:async()=>[{id:101}],recommendation:{
    findFirst:async({where})=>saved.find(r=>r.userId===where.userId&&r.decisionTrace.courseSaveKey===where.decisionTrace.equals),
    create:async({data})=>{const row=structuredClone({...data,id:saved.length+1});saved.push(row);return row;}
  }};
  const {snapshot:s,explore:[extra]}=await generate(db,101,custom());
  const choice={programmeId:extra.programmeId,offeringId:extra.offerings[1].offeringId};
  await assert.rejects(save(db,101,saveBody(s,{...choice,offeringId:s.degrees[0].offerings[0].offeringId})),{status:409});
  const input=saveBody(s,choice);
  const result=await save(db,101,input),before=structuredClone(saved);
  assert.equal(result.reused,false);
  assert.deepEqual(result.snapshot.preferredExtra.offerings,[extra.offerings[1]]);
  assert.equal(historyOutsideScope(saved[0]),false);
  assert.match(dashboardRecommendation(saved[0]).title,/Computing/);
  assert.equal(recommendationFacts(saved[0]).degrees.length,3);
  assert.equal((await save(db,101,input)).reused,true);
  assert.equal(s.preference,null);
  grades[0].grade='F';
  await assert.rejects(save(db,101,saveBody(s)),{status:409});
  grades[0].grade='B';
  offerings.find(o=>o.id===choice.offeringId).campus='Changed synthetic campus';
  await assert.rejects(save(db,101,saveBody(s)),{status:409});
  assert.deepEqual(saved,before);
});

test('dev defaults stay local, opt-in only; missing evidence and explicit overrides respected',async()=>{
  const prod={NODE_ENV:'production'},local={},blocked={COURSE_RECOMMENDATION_PREVIEW_ENABLED:'false'};
  for(const env of [prod,blocked])await configureLocal(env,()=>assert.fail());
  assert.deepEqual(prod,{NODE_ENV:'production'});
  assert.equal(blocked.COURSE_RECOMMENDATION_PREVIEW_ENABLED,'false');
  await configureLocal(local,async()=>{throw Error('no evidence');});
  assert.equal(local.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED,'false');
  assert.equal(local.COURSE_RECOMMENDATION_PREVIEW_ENABLED,'true');
});

test('unified real catalogue: 13 exact model pairs, both entries, ties, abstention, grade response', {timeout:150000},async t=>{
  t.after(modelFlags());
  const f=fiveFieldFixture(),keys=[];
  for(const field of fields){
    f.attempts[0]=mockAttempt(field);
    const {snapshot:s,explore}=await generate(f.db,101,custom(field,true));
    const assessedPlan=await generate(f.db,101,{format,request:{mode:'ASSESSMENT',experimentalRanking:true}});
    assert.equal(s.ranking.modelInvoked,true);
    assert.deepEqual(assessedPlan.snapshot.degrees,s.degrees);
    assert.deepEqual(assessedPlan.snapshot.postSpm,s.postSpm);
    assert.equal(s.selection.field,field);
    assert.equal(new Set(s.degrees.map(p=>p.programmeId)).size,['ICT','ACCOUNTING'].includes(field)?2:3);
    assert.ok(s.postSpm.length<=3 && s.postSpm.every(p=>p.experimental==null));
    assert.ok(explore.every(p=>!p.experimental));
    assert.equal(historyOutsideScope({decisionTrace:{unifiedRoadmap:s}}),false);
    for(const p of s.degrees){
      const oid=p.experimental.recommendedOfferingId;
      assert.ok(p.offerings.some(o=>o.offeringId===oid&&o.programmeId===p.programmeId));
      assert.equal(p.experimental.equalPredictionCount,s.degrees.filter(d=>d.experimental.label===p.experimental.label).length);
      keys.push(p.programmeId+':'+oid);
    }
  }
  assert.deepEqual(keys.sort(),pilotSource.profiles.map(({recordedFacts:p})=>p.programmeId+':'+p.offeringId).sort());
  for(const field of ['COMPUTING','BUSINESS_STUDIES']){
    const predict=async grades=>{
      f.setGrades(grades);
      const {snapshot:s}=await generate(f.db,101,custom(field,true));
      assert.equal(s.selection.field,field);
      return s.degrees.map(p=>[p.programmeId,p.experimental.modelTierRank]);
    };
    assert.notDeepEqual(await predict(['A','E','C','C','B']),await predict(field==='COMPUTING'?['C','A','C','C','B']:['C','C','A','A','B']));
  }
  f.grades.splice(0);
  const {snapshot:s}=await generate(f.db,101,custom('COMPUTING',true));
  assert.equal(s.ranking.modelInvoked,false);
  assert.ok(s.degrees.length>0&&s.degrees.every(p=>!p.experimental));
});
