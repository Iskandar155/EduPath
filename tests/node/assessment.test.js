import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_ORDER, QUESTIONS, STUDY_FIELDS } from '../../shared/assessment.js';
import { scoreAssessment, validateAnswers } from '../../server/assessmentScoring.js';
import { classifyEducationPath } from '../../server/decisionTree.js';

const selecting = (...categories) => Object.fromEntries(QUESTIONS.map((q) => [q.id, categories.map((c) => q.options.find((o) => o.category === c).id)]));
test('exactly ten bilingual questions with six distinct stable options and categories', () => {
  assert.equal(QUESTIONS.length, 10);
  for (const [i, q] of QUESTIONS.entries()) {
    assert.equal(q.id, `Q${i + 1}`);
    assert.ok(q.text.bm && q.text.en && q.text.bm !== q.text.en);
    assert.equal(q.options.length, 6);
    assert.deepEqual(new Set(q.options.map((o) => o.category)), new Set(CATEGORY_ORDER));
    for (const [j, o] of q.options.entries()) {
      assert.equal(o.id, `${q.id}_${'ABCDEF'[j]}`);
      assert.ok(o.text.bm && o.text.en && o.text.bm !== o.text.en);
      assert.equal(Boolean(o.skill), i >= 3 && i <= 6);
    }
  }
});
test('one answer contributes one point and all six profiles remain personalised', () => {
  for (const category of CATEGORY_ORDER) {
    const out = scoreAssessment(selecting(category));
    assert.equal(out.total, 10);
    assert.equal(Object.values(out.scores).reduce((a, b) => a + b), 10);
    assert.equal(out.scores[category], 10);
    assert.equal(out.primary, category);
    assert.equal(out.secondary, null);
    assert.equal(out.skills.length, 4);
    assert.equal(out.preferences.length, 3);
    assert.ok(out.skills.every((s) => s.category === category));
    assert.equal(STUDY_FIELDS[category].bm.length, 5);
    assert.equal(STUDY_FIELDS[category].en.length, 5);
  }
});
test('two answers split points equally, with honest deterministic ties', () => {
  const out = scoreAssessment(selecting('ENGINEERING', 'TECHNOLOGY'));
  assert.equal(out.scores.ENGINEERING, 5);
  assert.equal(out.scores.TECHNOLOGY, 5);
  assert.equal(out.primary, 'TECHNOLOGY');
  assert.equal(out.secondary, 'ENGINEERING');
  assert.deepEqual(out.primaryTies, ['TECHNOLOGY', 'ENGINEERING']);
  assert.equal(out.ranking[0].rank, out.ranking[1].rank);
  assert.equal(out.ranking[0].tied, true);
  assert.equal(out.ranking.reduce((sum, r) => sum + r.percentage, 0), 100);
  assert.equal(out.skills.length, 8);
});
test('IDs preserve scoring independently of translated labels and selection order', () => {
  const answers = selecting('HEALTH_SCIENCE', 'BUSINESS');
  const reversed = Object.fromEntries(Object.entries(answers).reverse().map(([key, ids]) => [key, [...ids].reverse()]));
  assert.deepEqual(scoreAssessment(answers), scoreAssessment(reversed));
  assert.throws(() => scoreAssessment({ ...answers, Q1: [QUESTIONS[0].options[0].text.bm] }));
});
test('draft allows deselection; submission rejects incomplete, third, duplicate, foreign and invented answers', () => {
  assert.deepEqual(validateAnswers({ Q1: [] }), {});
  const valid = selecting('TECHNOLOGY');
  for (const invalid of [
    {}, null, [], { ...valid, Q1: [] }, { ...valid, Q1: ['Q1_A', 'Q1_B', 'Q1_C'] },
    { ...valid, Q1: ['Q1_A', 'Q1_A'] }, { ...valid, Q1: ['Q2_A'] },
    { ...valid, Q1: ['Q1_Z'] }, { ...valid, Q11: ['Q11_A'] }, { ...valid, Q1: 'Q1_A' }
  ]) assert.throws(() => scoreAssessment(invalid), { assessmentCode: 'INVALID_ANSWERS' });
});
test('skills come from selected Q4–Q7 answers only, not all students or translated labels', () => {
  const answers = selecting('TECHNOLOGY');
  answers.Q4 = ['Q4_B']; answers.Q5 = ['Q5_C']; answers.Q6 = ['Q6_A']; answers.Q7 = ['Q7_D'];
  const out = scoreAssessment(answers);
  assert.deepEqual(out.skills.map((s) => s.text.en), ['Communication', 'Investigation', 'Leadership', 'Creative Thinking']);
  assert.deepEqual(out.skills.map((s) => s.questionId), ['Q4', 'Q5', 'Q6', 'Q7']);
});
test('missing academics never prevents scoring, but prevents misleading STEM generation', () => {
  const analysis = scoreAssessment(selecting('HEALTH_SCIENCE'));
  const outcome = classifyEducationPath([], [], {}, analysis);
  assert.equal(analysis.total, 10);
  assert.equal(outcome.decisionTrace.stemScore, null);
  assert.equal(outcome.decisionTrace.missingAcademicData.length, 2);
});
test('predefined tree uses new scores, saved grades, and distinct STEM programme fields', () => {
  const grades = (grade) => ['MATH', 'SCI', 'BM'].map((code) => ({ subject: { code }, grade }));
  for (const category of CATEGORY_ORDER) {
    const analysis = scoreAssessment(selecting(category));
    const high = classifyEducationPath(grades('A'), [], { bio: 'business creative teaching' }, analysis);
    assert.equal(high.decisionTrace.assessmentInputs.primary, category);
    assert.equal(high.decisionTrace.version, 3);
    assert.deepEqual(high.decisionTrace.assessmentInputs.skills, analysis.skills);
    assert.match(high.decisionTrace.modelType, /not trained/);
    if (['TECHNOLOGY', 'HEALTH_SCIENCE', 'ENGINEERING'].includes(category)) {
      assert.equal(high.decisionTrace.profile, 'STEM_TECH_HIGH');
      assert.equal(classifyEducationPath(grades('C'), [], {}, analysis).decisionTrace.profile, 'TECHNICAL');
    }
    if (category === 'HEALTH_SCIENCE') assert.ok(!high.programmeFields.includes('Computing & IT'));
    if (category === 'ENGINEERING') assert.equal(high.programmeFields[0], 'Engineering');
    if (category === 'CREATIVE') {
      assert.equal(high.decisionTrace.profile, 'CREATIVE_ARTS');
      assert.equal(high.pathwayCode, 'PW004', 'Strong STEM grades must not remove creative pathway guidance');
    }
  }
});
