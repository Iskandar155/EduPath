import test from 'node:test';
import assert from 'node:assert/strict';
import {generateUnifiedRoadmap as generate} from '../../server/unifiedRoadmap.js';
import {collectCandidates,expandedEnabled} from '../../server/roadmapCandidates.js';
import {catalogueConfiguration} from '../../server/catalogueTree.js';
import {mockAttempt} from '../fixtures/courseRecommendation.js';
import {fiveFieldFixture,fields,modelFlags} from '../fixtures/fiveFieldIntegration.js';

const request=(selectedField,extra={})=>({format:'unified-v1',request:{mode:'CUSTOM',selectedField,...extra}});
const all=({snapshot:s,explore})=>[...s.degrees,...s.postSpm.filter(p=>!p.routeOnly),...explore];
const ids=items=>items.map(p=>p.programmeId);
const flag='COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED';

test('every sourced candidate is reachable in groups of three, independently of model coverage',async()=>{
  const {db,offerings}=fiveFieldFixture();
  for(const field of fields){
    const pool=collectCandidates(offerings,field);
    const first=await generate(db,101,request(field));
    assert.equal(first.snapshot.ranking,null);
    assert.ok(first.browseOnly.every(o=>o.reasons.length));
    const group=all(first);
    assert.equal(new Set(ids(group)).size,group.length);
    assert.deepEqual(ids(group).sort(),ids([...pool.degrees,...pool.post]).sort());
    for(const [page,key,count] of [['degreePage','degrees','degrees'],['postPage','postSpm','postOptions']]){
      const seen=[];
      for(let i=0;i*3<first.snapshot.coverage[count];i++){
        const {snapshot:s}=await generate(db,101,request(field,{[page]:i}));
        assert.ok(s[key].length<=3);
        seen.push(...ids(s[key].filter(p=>!p.routeOnly)));
      }
      assert.deepEqual(seen.sort(),ids(key==='degrees'?pool.degrees:pool.post).sort());
    }
  }
  await assert.rejects(generate(db,101,request('ICT',{degreePage:1})),{status:409});
  await assert.rejects(generate(db,101,request('ICT',{postPage:-1})));
  assert.equal(expandedEnabled({}),false);
});

test('expanded tree: both entry modes, all exact offerings, ties, missing grades, changed campus and counterfactuals',{timeout:240000},async t=>{
  t.after(modelFlags());
  const old=process.env[flag];
  t.after(()=>{if(old===undefined)delete process.env[flag];else process.env[flag]=old;});
  process.env[flag]='true';
  const f=fiveFieldFixture(),config=await catalogueConfiguration();
  const keys=[];
  for(const field of fields){
    f.attempts[0]=mockAttempt(field);
    f.setGrades([...'AAAAA']);
    const first=await generate(f.db,101,request(field,{experimentalRanking:true}));
    const s=first.snapshot;
    assert.equal(s.ranking.modelVersion,'catalogue-tree-v1');
    assert.equal(s.ranking.modelInvoked,true);
    assert.equal(s.degrees.length,['ACCOUNTING','ICT'].includes(field)?2:3);
    assert.ok(s.degrees.every(p=>p.experimental.equalPredictionCount===s.ranking.rankableProgrammes));
    if(field==='ENGINEERING'){
      assert.ok(s.postRanking.top3BoundaryTie&&s.ranking.top3BoundaryTie);
      assert.equal(s.postSpm.filter(p=>p.experimental?.ranked).length,3);
    }
    for(const p of all(first))for(const o of p.offerings)if(o.prediction){
      assert.equal(o.prediction.recommendedOfferingId,o.offeringId);
      assert.equal(o.prediction.label,'STRONG_FOUNDATION');
      keys.push(p.programmeId+':'+o.offeringId);
    }
    f.setGrades([...'FFFFF']);
    const second=await generate(f.db,101,{format:'unified-v1',request:{mode:'ASSESSMENT',experimentalRanking:true}});
    assert.equal(second.snapshot.selection.field,field);
    assert.deepEqual(ids(all(second)).sort(),ids(all(first)).sort());
    assert.equal(second.snapshot.ranking.rankableProgrammes,s.ranking.rankableProgrammes);
    assert.equal(second.snapshot.postRanking.rankableProgrammes,s.postRanking.rankableProgrammes);
    for(const p of all(second).filter(p=>p.experimental))assert.equal(p.experimental.label,'PREPARATION_PRIORITY');
  }
  assert.equal(keys.length,28);
  assert.deepEqual(keys.sort(),config.registry.mappings.map(m=>m.key).sort());
  const row=f.offerings.find(o=>o.id===619);
  row.academicSession='different';
  const changed=await generate(f.db,101,request('ACCOUNTING',{experimentalRanking:true}));
  const ac=all(changed).find(p=>p.programmeId===40);
  assert.ok(ac.offerings.some(o=>o.prediction));
  assert.ok(!ac.offerings.find(o=>o.offeringId===619)?.prediction);
  f.grades.splice(0);
  const incomplete=await generate(f.db,101,request('ENGINEERING',{experimentalRanking:true}));
  assert.ok(!incomplete.snapshot.postRanking.modelInvoked&&!incomplete.snapshot.ranking.modelInvoked);
  assert.ok(all(incomplete).some(p=>p.abstention==='MISSING_MAPPED_GRADES'));
  assert.ok(all(incomplete).every(p=>!p.experimental));
});
