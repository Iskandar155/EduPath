import test from 'node:test';
import assert from 'node:assert/strict';
import { latestCompleted, legacyRoadmapLocation, recordedPrerequisite, roadmapModel, safeSource } from '../../src/roadmapModel.js';

const programme = (id, code = 'UTM', route = 'Diploma') => ({
  id, programmeCode: 'P' + id, name: 'Programme ' + id,
  university: { universityCode: code, name: code },
  pathway: { id: route, name: route }, careers: ['Career ' + id]
});
test('roadmap preserves saved snapshots and only displays supported programme options', () => {
  const p = programme(1);
  const saved = { programme: programme(99), careers: ['Stored career'], decisionTrace: {
    catalogueSnapshot: { programme: p, subjectPackage: { name: 'Original package' }, pathway: p.pathway },
    programmeOptions: [{ programme: p }, { programme: programme(2, 'UPSI', 'STPM') }, { programme: programme(3, 'OTHER') }],
    inputSnapshot: { analysis: { primary: 'BUSINESS' }, academicResults: [{ code: 'BM', grade: 'A' }] }
  } };
  const before = structuredClone(saved);
  const result = roadmapModel(saved);
  assert.deepEqual(result.programmes.map(({ programme: p }) => p.id), [1, 2]);
  assert.deepEqual(result.pathways.map((p) => p.name), ['Diploma', 'STPM']);
  assert.equal(result.subjectPackage.name, 'Original package');
  assert.deepEqual(result.careers, ['Stored career', 'Career 1', 'Career 2']);
  assert.equal(result.analysis.primary, 'BUSINESS');
  assert.deepEqual(saved, before);
});
test('missing catalogue data never becomes a fabricated programme or route', () => {
  assert.deepEqual(roadmapModel(null).programmes, []);
  assert.deepEqual(roadmapModel({}).pathways, []);
  assert.deepEqual(roadmapModel({}).careers, []);
  assert.equal(roadmapModel({}).analysis, null);
  assert.equal(roadmapModel({ decisionTrace: { catalogueSnapshot: { programme: null } }, programme: programme(1) }).programmes.length, 0);
});
test('roadmap keeps matched pre-university branches separate from general exploration',()=>{
  const saved={decisionTrace:{catalogueVersion:1,verifiedOfferings:[{id:1,programme:{level:'FOUNDATION'}},{id:2,programme:{level:'DIPLOMA'}},{id:3,programme:{level:'BACHELOR_DEGREE'}}],catalogueSnapshot:{pathway:{id:4,name:'Diploma'}},generalPathways:[{id:4,name:'Diploma'},{id:5,name:'STPM'}]}};
  const before=structuredClone(saved),model=roadmapModel(saved);
  assert.deepEqual(model.preUniversityOptions.map(o=>o.id),[1,2]);
  assert.deepEqual(model.generalPathways.map(p=>p.id),[5]);assert.deepEqual(saved,before);
});
test('latest profile assessment is the latest completed attempt, not the newest draft', () => {
  const rows = [{ id: 'draft', createdAt: '2030-01-01', completedAt: null },
    { id: 'a', completedAt: '2026-01-01' }, { id: 'b', completedAt: '2026-02-01' }];
  const before = structuredClone(rows);
  assert.equal(latestCompleted(rows).id, 'b');
  assert.equal(latestCompleted([]), null);
  assert.deepEqual(rows, before);
});
test('legacy redirects retain record identity, query and hash without changing API routes', () => {
  assert.equal(legacyRoadmapLocation(), '/student/roadmap');
  assert.equal(legacyRoadmapLocation('17', '?view=report', '#details'), '/student/roadmap/17?view=report#details');
});
test('programme prerequisites are programme-specific and links must be HTTPS', () => {
  const p = programme(1);
  assert.equal(recordedPrerequisite(p), null);
  p.university.entryRequirements = { programmes: [{ programmeCode: 'P2' }, { programmeCode: 'P1', subjects: [{ code: 'MATH', minimumGrade: 'B' }] }] };
  assert.equal(recordedPrerequisite(p).subjects[0].minimumGrade, 'B');
  assert.equal(safeSource('javascript:alert(1)'), null);
  assert.equal(safeSource('https://example.edu/requirements'), 'https://example.edu/requirements');
});
