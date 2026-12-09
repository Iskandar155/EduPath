import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyEducationPath, programmeEligibility } from '../../server/decisionTree.js';
const results = (grade = 'A') => ['MATH', 'SCI', 'BM'].map((code) => ({ subject: { code }, grade }));
const answers = (area, label = 'Choice') => [{ question: { choices: [{ label, area }] }, selections: [label] }];
test('predefined branches produce distinct, repeatable labels', () => {
  for (const [area, grade, label] of [['Technology', 'A', 'STEM_TECH_HIGH'], ['Technology', 'C', 'TECHNICAL'], ['Arts', 'C', 'CREATIVE_ARTS'], ['People', 'A', 'PEOPLE_EDUCATION'], ['Business', 'A', 'BUSINESS'], ['Outdoors', 'A', 'GENERAL_EXPLORATION']]) {
    const run = () => classifyEducationPath(results(grade), answers(area));
    assert.equal(run().decisionTrace.profile, label);
    assert.deepEqual(run(), run());
    assert.ok(run().decisionTrace.branches.length);
  }
});
test('missing Form 4 subjects are not counted as failed Form 3 subjects', () => {
  assert.equal(classifyEducationPath(results(), answers('Science')).decisionTrace.stemScore, 90);
});
test('choice area is authoritative: articles does not imply art', () => {
  const out = classifyEducationPath(results(), answers('Research', 'Reading books or articles'));
  assert.equal(out.decisionTrace.profile, 'STEM_TECH_HIGH');
  assert.deepEqual(out.interestAreas, ['Research']);
});
test('empty input does not default to high performing STEM', () => {
  const out = classifyEducationPath();
  assert.equal(out.decisionTrace.profile, 'GENERAL_EXPLORATION');
  assert.equal(out.matchPercentage, 0);
  assert.equal(out.decisionTrace.stemScore, null);
});
test('generic university requirements never imply eligibility', () => {
  const eligibility = programmeEligibility({ programmeCode: 'P1', university: { entryRequirements: ['SPM', 'Credits'] } }, results());
  assert.equal(eligibility.status, 'SUGGESTED_FUTURE_PATHWAY');
});
test('verified thresholds produce projections only and detect missing/weak grades', () => {
  const p = { programmeCode: 'P1', university: { entryRequirements: { programmes: [{ programmeCode: 'P1', verified: true, sourceUrl: 'https://example.edu/requirements', subjects: [{ code: 'MATH', minimumGrade: 'B' }] }] } } };
  assert.equal(programmeEligibility(p, results()).status, 'PROJECTED_ONLY');
  assert.match(programmeEligibility(p, results('D')).projected, /below/);
  assert.match(programmeEligibility(p, []).projected, /Insufficient/);
  assert.match(programmeEligibility(p, results()).current, /Not assessed/);
});
