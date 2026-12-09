import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {template,pilot,summarise,TOPICS,SUBJECTS,sha} from './design.mjs';
const read=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8'));
const courses=await read('../course_coverage_v2/catalogue-2026-12-08/visible-courses.json');
const attributes=await read('../course_coverage_v2/catalogue-2026-12-08/attributes.json');
test('all 120 real programmes and 232 exact offerings have unknown templates',()=>{
 const rows=courses.map(template);assert.equal(rows.length,120);assert.equal(rows.reduce((n,r)=>n+r.identity.offerings.length,0),232);
 for(const r of rows){assert.equal(r.targetLabel,null);assert.equal(r.curation.authorRef,null);assert.equal(r.curation.reviewStatus,'NOT_REVIEWED');
  for(const a of [...Object.values(r.topicProfile),...Object.values(r.subjectPreparation)]){assert.equal(a.value,null);assert.equal(a.basis,'UNKNOWN');}}
});
test('five fields and fixed-level limits use actual inventory',()=>{
 const stats=summarise(courses,attributes);assert.deepEqual(stats.map(s=>s.programmes),[18,3,27,5,67]);
 assert.deepEqual(stats.map(s=>[s.diplomas,s.degrees]),[[4,14],[1,2],[7,20],[3,2],[12,55]]);
});
test('pilot names identify leads, not academic features or labels',()=>{
 const rows=pilot(courses);assert.equal(rows.length,14);assert.equal(new Set(rows.map(r=>r.programmeId)).size,14);
 for(const r of rows){const c=courses.find(c=>c.programmeId===r.programmeId);assert.ok(c.offerings.some(o=>o.offeringId===r.offeringId));
 assert.equal(r.name,c.name);assert.equal(r.academicEmphasis,null);assert.equal(r.targetLabel,null);
 assert.equal(r.basis,'NAME_LEAD_FOR_MANUAL_CURATION_ONLY');assert.ok(r.candidateTopics.every(t=>TOPICS.some(x=>x.id===t)));}
});
test('taxonomy is shared and does not attach grade weights or cutoffs',()=>{
 assert.equal(new Set(TOPICS.map(t=>t.id)).size,16);assert.equal(SUBJECTS.length,5);
 for(const t of TOPICS){assert.ok(t.en&&t.bm);assert.deepEqual(Object.keys(t),['id','en','bm']);}
});
test('proposal identities and nulls persist; original snapshots unchanged',async()=>{
 const generated=await read('./proposal-v1/course-profile-templates.json'),manifest=await read('./proposal-v1/manifest.json');
 assert.deepEqual(generated,courses.map(template));assert.equal(manifest.purpose,'DESIGN_ONLY_NO_LABELS_NO_INFERENCE');
 for(const [name,digest]of Object.entries(manifest.sourceHashes))assert.equal(sha(await readFile(new URL('../course_coverage_v2/catalogue-2026-12-08/'+name,import.meta.url),'utf8')),digest);
});
test('same evidence remains same features regardless of programme identity',()=>{
 const a=template(courses[0]),b=template(courses[1]);assert.notEqual(a.identity.programmeId,b.identity.programmeId);
 assert.deepEqual(a.subjectPreparation,b.subjectPreparation);assert.deepEqual(a.topicProfile,b.topicProfile);
});
test('pair review is separate and blank, never a fabricated training label',async()=>{
 const row=await read('./pair-review-template.json');
 assert.equal(row.targetLabel,null);assert.equal(row.actualAuthorRef,null);
 assert.equal(row.judgementStatus,'NOT_REVIEWED');assert.equal(row.independentlyValidated,false);
 assert.equal(row.studentEvidenceOrigin,'SYNTHETIC_DEMO');
 assert.ok(Object.values(row.observedGrades).every(v=>v===null));
});
