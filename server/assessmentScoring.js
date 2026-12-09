import { ASSESSMENT_VERSION, CATEGORY_ORDER, QUESTIONS } from '../shared/assessment.js';

export function assessmentError(code, status = 422) {
  return Object.assign(new Error(code), { status, assessmentCode: code });
}
export function validateAnswers(answers, complete = false) {
  if (!answers || Array.isArray(answers) || typeof answers !== 'object') throw assessmentError('INVALID_ANSWERS');
  if (Object.keys(answers).some((id) => !QUESTIONS.some((q) => q.id === id))) throw assessmentError('INVALID_ANSWERS');
  for (const q of QUESTIONS) {
    const ids = answers[q.id] ?? [];
    if (!Array.isArray(ids) || ids.length > 2 || (complete && !ids.length) ||
      new Set(ids).size !== ids.length || ids.some((id) => !q.options.some((o) => o.id === id))) throw assessmentError('INVALID_ANSWERS');
  }
  return Object.fromEntries(QUESTIONS.filter((q) => answers[q.id]?.length).map((q) => [q.id, [...answers[q.id]].sort()]));
}
export function scoreAssessment(answers) {
  const valid = validateAnswers(answers, true);
  const scores = Object.fromEntries(CATEGORY_ORDER.map((id) => [id, 0]));
  const skills = [];
  const preferences = [];
  for (const q of QUESTIONS) {
    for (const id of valid[q.id]) {
      const option = q.options.find((o) => o.id === id);
      scores[option.category] += 1 / valid[q.id].length;
      if (option.skill) skills.push({ questionId: q.id, answerId: id, category: option.category, ...option.skill });
      if (q.section === 'C') preferences.push({ questionId: q.id, answerId: id, category: option.category });
    }
  }
  const sorted = CATEGORY_ORDER.toSorted((a, b) => scores[b] - scores[a] || CATEGORY_ORDER.indexOf(a) - CATEGORY_ORDER.indexOf(b));
  const ranking = sorted.map((category, i) => ({
    category, score: scores[category], percentage: scores[category] * 10,
    rank: sorted.findIndex((c) => scores[c] === scores[category]) + 1,
    tied: sorted.filter((c) => scores[c] === scores[category]).length > 1,
    position: i + 1
  }));
  return { version: ASSESSMENT_VERSION, total: 10, scores, ranking,
    primary: sorted[0], secondary: scores[sorted[1]] > 0 ? sorted[1] : null,
    primaryTies: sorted.filter((c) => scores[c] === scores[sorted[0]]),
    tiePolicy: CATEGORY_ORDER, skills, preferences };
}
