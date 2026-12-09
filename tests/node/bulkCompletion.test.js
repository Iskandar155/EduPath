import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {hash} from '../../server/catalogue.js';
import {requirementSchema} from '../../server/requirementSchema.js';
const preview=JSON.parse(await fs.readFile('docs/bulk-completion-2026-11-07/bulk-preview.json','utf8'));
const before=JSON.parse(await fs.readFile('docs/bulk-completion-2026-11-07/before.json','utf8'));
test('one pinned bulk preview covers four providers with unique fill-only fields and requirements',()=>{
 const {manifestHash,...body}=preview;assert.equal(hash(body),manifestHash);
 assert.deepEqual([...new Set(preview.facts.map(f=>f.provider))].sort(),['UPSI','UTHM','UTM','UiTM'].sort());
 const facts=new Set(),keys=new Set();
 for(const f of preview.facts)for(const field of Object.keys(f.facts)){const k=f.offeringId+':'+field;assert.ok(!facts.has(k));facts.add(k);assert.ok(!before.offerings.find(o=>o.id===f.offeringId).facts[field]);}
 for(const r of preview.requirements){requirementSchema.parse(r.requirement);const k=[r.offeringId,r.requirement.qualificationRoute,r.requirement.scope].join(':');assert.ok(!keys.has(k));keys.add(k);assert.ok(!before.offerings.find(o=>o.id===r.offeringId).requirements.some(q=>q.qualificationRoute===r.requirement.qualificationRoute&&q.scope===r.requirement.scope));}
});
test('full-time handbook does not assign part-time duration or admission criteria',()=>{
 for(const f of preview.facts.filter(f=>f.provenance.sourceTitle==='UTM undergraduate entry requirements 2026/2027'))assert.notEqual(before.offerings.find(o=>o.id===f.offeringId).studyMode,'Part-time');
 for(const r of preview.requirements.filter(r=>r.requirement.conditions.sourceTitle==='UTM undergraduate entry requirements 2026/2027'))assert.equal(before.offerings.find(o=>o.id===r.offeringId).academicSession,'2026/2027');
 const ai=preview.mapping.find(m=>m.code==='UT6481007');assert.ok(ai.pages.includes(141));
 const design=preview.mapping.find(m=>m.code==='UT6214001');assert.ok(!design.pages.includes(141));
});
test('new diploma campuses keep part-time mode, independent source criteria and unknown duration',()=>{
 const rows=preview.campusOfferings.filter(o=>o.studyMode==='Part-time');assert.equal(rows.length,20);
 for(const o of rows){assert.equal(o.duration,null);assert.equal(o.requirements.length,2);assert.deepEqual(o.requirements.map(r=>r.scope),['GENERAL','PROGRAMME_SPECIFIC']);for(const r of o.requirements)requirementSchema.parse(r);}
});
