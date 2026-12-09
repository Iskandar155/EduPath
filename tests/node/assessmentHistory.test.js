import test from 'node:test';
import assert from 'node:assert/strict';
import { historicalAssessment } from '../../server/assessmentHistory.js';

const attempt = () => ({
  id: 'historical-id', questionnaireVersion: 'career-interest-skills-v1',
  completedAt: '2026-10-20T08:00:00.000Z', answers: { Q1: ['Q1_A', 'Q1_C'], Q4: ['Q4_B'] },
  analysis: { primary: 'TECHNOLOGY', secondary: 'ENGINEERING',
    scores: { TECHNOLOGY: 4.5 }, ranking: [{ category: 'TECHNOLOGY', percentage: 37, rank: 1, tied: false }],
    skills: [{ id: 'COMMUNICATION', questionId: 'Q4', answerId: 'Q4_B', text: { bm: 'Komunikasi', en: 'Communication' } }] }
});
test('history reads original stored scores, percentage and skills without recalculation', () => {
  const original = attempt();
  const before = structuredClone(original);
  const out = historicalAssessment(original, 3);
  assert.equal(out.attemptNumber, 3);
  assert.equal(out.distribution[0].score, 4.5);
  assert.equal(out.distribution[0].percentage, 37, 'Do not replace a saved percentage with current score/total arithmetic');
  assert.equal(out.distribution[1].percentage, null, 'Missing percentages must not be invented');
  assert.equal(out.primary, 'TECHNOLOGY');
  assert.equal(out.secondary, 'ENGINEERING');
  assert.deepEqual(out.skills.map((s) => s.answerId), ['Q4_B']);
  assert.deepEqual(original, before);
  assert.ok(!('recommendations' in out) && !('decisionTrace' in out));
});
test('existing v1 attempts use the immutable original bilingual archive', () => {
  const out = historicalAssessment(attempt(), 1);
  assert.equal(out.questionSource, 'archive');
  assert.equal(out.questions.length, 10);
  assert.equal(out.questions[0].text.bm, 'Apakah aktiviti yang paling anda gemari?');
  assert.deepEqual(out.questions[0].selectedAnswers.map((a) => a.text.en), [
    'Exploring new applications, computers, or technologies.', 'Building, assembling, or repairing equipment.'
  ]);
  assert.deepEqual(out.questions[1].selectedAnswers, [], 'Missing historical answers are not guessed');
});
test('saved questionnaire snapshot takes precedence over current/archive definitions', () => {
  const row = attempt();
  row.analysis.questionnaireSnapshot = { version: row.questionnaireVersion, questions: [
    { id: 'Q1', text: { bm: 'Soalan asal', en: 'Original question' },
      options: [{ id: 'Q1_A', text: { bm: 'Jawapan asal', en: 'Original answer' } }] }
  ] };
  const out = historicalAssessment(row, 1);
  assert.equal(out.questionSource, 'snapshot');
  assert.equal(out.questions[0].text.en, 'Original question');
  assert.equal(out.questions[0].selectedAnswers[0].text.en, 'Original answer');
  assert.equal(out.questions[0].selectedAnswers[1].text, null, 'Do not fill missing snapshot options from a different question bank');
});
test('unknown historical version remains readable with explicit unavailable text', () => {
  const row = attempt();
  row.questionnaireVersion = 'unknown-historical-version';
  const out = historicalAssessment(row, 2);
  assert.equal(out.primary, row.analysis.primary);
  assert.equal(out.distribution[0].percentage, 37);
  assert.equal(out.questionSource, 'unavailable');
  assert.equal(out.questions[0].text, null);
  assert.deepEqual(out.questions[0].selectedIds, ['Q1_A', 'Q1_C']);
  assert.equal(out.questions[0].selectedAnswers[0].text, null);
});
test('missing history is not represented as zero scores or invented strengths', () => {
  const out = historicalAssessment({ ...attempt(), analysis: null, answers: null }, 1);
  assert.equal(out.secondaryRecorded, false);
  assert.ok(out.distribution.every((r) => r.percentage === null && r.score === null));
  assert.equal(out.skillsAvailable, false);
  assert.deepEqual(out.skills, []);
  assert.ok(out.questions.every((q) => q.selectedAnswers.length === 0));
});
test('partially malformed historical snapshots show unavailable data rather than crashing', () => {
  const row = attempt();
  row.analysis.ranking = [null];
  row.analysis.skills = [null];
  row.analysis.questionnaireSnapshot = { version: row.questionnaireVersion, questions: [null, { id: 'Q1', text: null, options: {} }] };
  const out = historicalAssessment(row, 1);
  assert.equal(out.questions[0].text, null);
  assert.equal(out.questions[0].selectedAnswers[0].text, null);
  assert.deepEqual(out.skills, []);
});
