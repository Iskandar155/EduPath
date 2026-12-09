import test from 'node:test';
import assert from 'node:assert/strict';
import { GRADES, GRADE_POINTS, subjectNameKey } from '../../shared/academics.js';
import { academicFreshness } from '../../server/academicResults.js';
import { classifyEducationPath } from '../../server/decisionTree.js';
const answers = [{ question: { choices: [{ label: 'Computing', area: 'Technology' }] }, selections: ['Computing'] }];
const results = (grade) => ['MATH', 'SCI', 'BM'].map((code) => ({ subject: { code }, grade }));
test('all ten grades have distinct ordered numeric values; F is valid zero', () => {
  assert.equal(GRADES.length, 10);
  GRADES.forEach((g, i) => { assert.equal(typeof GRADE_POINTS[g], 'number'); if (i) assert.ok(GRADE_POINTS[GRADES[i - 1]] > GRADE_POINTS[g]); });
  assert.equal(classifyEducationPath(results('F'), answers).decisionTrace.academicAverage, 0);
  assert.equal(classifyEducationPath(results('C+'), answers).decisionTrace.academicAverage, 55);
});
test('custom names normalize whitespace, case and fullwidth characters', () => {
  assert.equal(subjectNameKey('  Japanese   LANGUAGE '), subjectNameKey('Japanese Language'));
  assert.equal(subjectNameKey('ＭＡＴＨ'), 'math');
});
test('STEM generation requires comparable Mathematics and Science, not invented zero grades', () => {
  const out = classifyEducationPath([{ subject: { code: 'MATH' }, grade: 'A' }, { subject: { code: 'CUSTOM' }, grade: 'A' }, { subject: { code: 'BM' }, grade: 'A' }], answers);
  assert.equal(out.decisionTrace.stemScore, 90);
  assert.match(out.decisionTrace.missingAcademicData.join(' '), /Science/);
  assert.deepEqual(classifyEducationPath(results('A'), answers).decisionTrace.missingAcademicData, []);
});
test('freshness compares saved academic inputs independent of list order', () => {
  const original = results('A'); const rec = { decisionTrace: { inputSnapshot: { academicResults: original.map((r) => ({ code: r.subject.code, grade: r.grade })) } } };
  assert.equal(academicFreshness(rec, [...original].reverse()).recommendationNeedsRegeneration, false);
  assert.equal(academicFreshness(rec, results('C+')).recommendationNeedsRegeneration, true);
  assert.equal(academicFreshness(rec, original.slice(1)).recommendationNeedsRegeneration, true);
  assert.equal(academicFreshness(rec, [...original, { subject: { code: 'CUSTOM' }, grade: 'B' }]).recommendationNeedsRegeneration, true);
  assert.equal(academicFreshness(null, original).recommendationNeedsRegeneration, false);
  assert.equal(academicFreshness({ decisionTrace: {} }, original).recommendationNeedsRegeneration, true);
});
