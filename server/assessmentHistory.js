import {V2_VERSION,V2_QUESTIONS,LIKERT_OPTIONS} from '../shared/assessmentV2.js';
import { readFileSync } from 'node:fs';

// Immutable archive of the original v1 questionnaire. Do not replace this with
// the live question bank: old answer IDs must retain their original meaning.
const archivedV1 = JSON.parse(readFileSync(new URL('../shared/assessment-history-v1.json', import.meta.url), 'utf8'));
const categories = ['TECHNOLOGY', 'HEALTH_SCIENCE', 'ENGINEERING', 'BUSINESS', 'CREATIVE', 'EDUCATION_SOCIAL'];
const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value);

export function historicalAssessment(attempt, attemptNumber) {
  const analysis = isObject(attempt.analysis) ? attempt.analysis : {};
  if(attempt.questionnaireVersion===V2_VERSION){
    const snapshot=analysis.questionnaireSnapshot,source=snapshot?.version===V2_VERSION&&Array.isArray(snapshot.questions)?snapshot:{questions:V2_QUESTIONS,options:LIKERT_OPTIONS};
    return {id:attempt.id,attemptNumber,assessmentDate:attempt.completedAt,questionnaireVersion:V2_VERSION,analysis,questions:source.questions.map(q=>({id:q.id,text:q.text,value:attempt.answers?.[q.id]??null,answer:(source.options||[]).find(o=>o.value===attempt.answers?.[q.id])?.text??null})),questionSource:source===snapshot?'snapshot':'archive'};
  }
  const snapshot = analysis.questionnaireSnapshot;
  const source = snapshot?.version === attempt.questionnaireVersion && Array.isArray(snapshot.questions)
    ? snapshot : attempt.questionnaireVersion === archivedV1.version ? archivedV1 : null;
  const answers = isObject(attempt.answers) ? attempt.answers : {};
  // Read saved distribution values only. No scoring or classification imports.
  const distribution = categories.map((category) => {
    const saved = Array.isArray(analysis.ranking) ? analysis.ranking.find((r) => r?.category === category) : null;
    return { category, score: Number.isFinite(analysis.scores?.[category]) ? analysis.scores[category] : null,
      percentage: Number.isFinite(saved?.percentage) ? saved.percentage : null,
      rank: Number.isFinite(saved?.rank) ? saved.rank : null, tied: saved?.tied === true };
  });
  const questions = Array.from({ length: 10 }, (_, index) => {
    const id = `Q${index + 1}`;
    const q = source?.questions.find((item) => item?.id === id);
    const selectedIds = Array.isArray(answers[id]) ? answers[id].filter((value) => typeof value === 'string') : [];
    return { id, text: isObject(q?.text) ? q.text : null, selectedIds,
      selectedAnswers: selectedIds.map((answerId) => {
        const option = Array.isArray(q?.options) ? q.options.find((item) => item?.id === answerId) : null;
        return { id: answerId, text: isObject(option?.text) ? option.text : null };
      }) };
  });
  const skills = (Array.isArray(analysis.skills) ? analysis.skills : []).filter((skill) =>
    isObject(skill) && ['Q4', 'Q5', 'Q6', 'Q7'].includes(skill.questionId) &&
    (!Array.isArray(answers[skill.questionId]) || answers[skill.questionId].includes(skill.answerId))
  ).map((skill) => ({ id: skill.id, answerId: skill.answerId, text: isObject(skill.text) ? skill.text : null }));
  return { id: attempt.id, attemptNumber, assessmentDate: attempt.completedAt, questionnaireVersion:attempt.questionnaireVersion,
    primary: typeof analysis.primary === 'string' ? analysis.primary : null,
    secondary: typeof analysis.secondary === 'string' ? analysis.secondary : null,
    secondaryRecorded: Object.hasOwn(analysis, 'secondary'),
    distribution, skills, skillsAvailable: Array.isArray(analysis.skills),
    questions, questionSource: source === snapshot ? 'snapshot' : source ? 'archive' : 'unavailable' };
}
