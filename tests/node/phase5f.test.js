import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueConfiguration} from '../../server/catalogueTree.js';
import {rankCourseOptions} from '../../server/courseRanking.js';
import {fiveFieldFixture} from '../fixtures/fiveFieldIntegration.js';
import {collectCandidates} from '../../server/roadmapCandidates.js';
import rows from '../../machine_learning/catalogue_tree_v2/inventory.json' with {type:'json'};
import profiles from '../../machine_learning/catalogue_tree_v2/profiles.json' with {type:'json'};
import {officialCourseSource} from '../../shared/courseRoadmapPresentation.js';

test('5F: inventory, provenance, baseline retention and no cross-campus inference',async()=>{
  const previous=await catalogueConfiguration('v1'),current=await catalogueConfiguration('v2');
  await assert.rejects(catalogueConfiguration('unknown'));
  assert.deepEqual(current.registry.mappings.slice(0,28),previous.registry.mappings);
  assert.deepEqual(current.registry.mappings.slice(28),profiles);
  assert.equal(rows.length,148);
  assert.equal(rows.flatMap(p=>p.sites).length,270);
  assert.equal(rows.filter(p=>p.covered).length,36);
  assert.equal(rows.filter(p=>p.prior!=='PROFILE_MATCH').length,128);
  for(const p of profiles){
    const [pid,id]=p.key.split(':').map(Number);
    const row=rows.find(r=>r.id===pid);
    assert.equal(row.code,p.code);
    assert.equal(row.field,p.field);
    assert.equal(row.level,p.level);
    assert.ok(row.sites.some(s=>s.id===id&&s.status==='NEW'&&s.campus===p.campus));
    assert.equal(p.assumptionStatus,'RESEARCH_ASSUMPTION');
    assert.ok(p.sources.some(s=>s.id.startsWith('form3-')));
    for(const s of p.sources){
      assert.match(s.sha256,/^[0-9a-f]{64}$/);
      if(!s.id.startsWith('form3-'))assert.ok(officialCourseSource(s.url,p.provider));
    }
  }
});

test('5F: real inference, abstain for missing grade, sibling and fingerprint drift',async()=>{
  const {offerings}=fiveFieldFixture();
  const {post}=collectCandidates(offerings,'COMPUTING');
  const p=post.find(p=>p.programmeId===79);
  assert.ok(p.offerings.length>1);
  const cfg=await catalogueConfiguration('v2');
  const results=[{subjectCode:'MATH',grade:'A'}];
  const run=grades=>rankCourseOptions([p],{results:grades},cfg);
  assert.equal((await run([])).ranking.modelInvoked,false);
  const x=await run(results);
  assert.equal(x.ranking.modelInvoked,true);
  assert.equal(x.ranking.modelVersion,'catalogue-tree-v2');
  assert.deepEqual(x.courses[0].offerings.filter(o=>o.prediction).map(o=>o.offeringId),[1648]);
  p.offerings.find(o=>o.offeringId===1648).facts.campus='Changed';
  assert.equal((await run(results)).ranking.modelInvoked,false);
});
