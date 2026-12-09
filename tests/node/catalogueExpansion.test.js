import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {manifestSchema,identity} from '../../server/catalogue.js';
import {requirementManifest} from '../../server/requirements.js';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('reviewed UTMSPACE expansion preserves programme identity across distinct modes/campuses',()=>{
 const m=manifestSchema.parse(read('prisma/data/utm-offerings-reviewed.json'));
 assert.equal(m.records.length,76);assert.equal(new Set(m.records.map(r=>identity(r).offering)).size,76);
 assert.ok(m.records.every(r=>r.verificationStatus==='PENDING_VERIFICATION'&&r.academicSession===null));
 assert.equal(new Set(m.records.filter(r=>!r.officialCode&&r.level==='BACHELOR_DEGREE').map(r=>identity(r).programme)).size,2);
 assert.ok(m.records.some(r=>r.campus==='Kuala Lumpur'));
 assert.ok(m.records.some(r=>r.studyMode==='Part-time'));
});
test('all 14 UPSI diplomas have separately sourced general/specific requirements, not intake claims',()=>{
 const r=requirementManifest.parse(read('prisma/data/upsi-diploma-requirements-reviewed.json')).records.map(r=>r.requirement);
 const n=manifestSchema.parse(read('prisma/data/upsi-missing-diploma-reviewed.json'));
 const requirements=[...r,...n.records[0].requirements];
 assert.equal(requirements.length,28);assert.equal(requirements.filter(r=>r.scope==='GENERAL').length,14);
 assert.ok(requirements.every(r=>r.academicSession===null&&r.conditions.completeness==='PARTIAL'&&r.conditions.sourceHash==='887f9e015c2c6f604ff814e47698fd9a6c2beaa7d2d5ac861b71c7dd791bd458'));
 assert.equal(n.records[0].officialCode,'UA4222001');
});

test('entire UTHM current poster is reconciled without inventing a conflicting award',()=>{
 const report=read('docs/uthm-current-intake-review.json');
 const m=manifestSchema.parse(read('prisma/data/uthm-current-intake-reviewed.json'));
 assert.equal(report.listed,22);assert.equal(report.reconciliation.length,22);
 assert.deepEqual(report.reconciliation.filter(r=>r.status==='HELD_AWARD_NAME_CONFLICT').map(r=>r.code),['BIK']);
 assert.equal(m.records.length,21);assert.equal(new Set(m.records.map(r=>identity(r).offering)).size,21);
 assert.ok(m.records.every(r=>r.academicSession==='2026/2027'&&r.intake==='Semester II'&&r.verificationStatus==='VERIFIED'));
 assert.ok(m.records.every(r=>r.campus===null&&r.studyMode===null&&r.requirements.length===0));
 assert.ok(m.records.every(r=>r.source.contentHash==='75ce3559944186c145c685cf52615954270b93001a73050a59330c01cd65f51f'));
});
