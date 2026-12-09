/** Predefined classification tree, not a fitted machine-learning model.
 * Features: observed Form 3 grades, choice.area frequencies, optional profile bio.
 * No labelled training dataset exists in this project.
 */
import { GRADE_POINTS } from '../shared/academics.js';
export { predictAcademicDirection, ACADEMIC_TREE } from './academicTree.js';
export const gradePoints = GRADE_POINTS;
export const allowedUniversities = ['UiTM', 'UTM', 'UTHM', 'UPSI'];
const mean = (values) => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) : null;
export function classifyEducationPath(results = [], answers = [], profile = {}, assessment = null) {
  const valid = results.filter((r) => gradePoints[r.grade] !== undefined && (r.subject?.code || r.subjectCode) !== 'ADDMATH');
  const grades = Object.fromEntries(valid.map((r) => [r.subject?.code || r.subjectCode, gradePoints[r.grade]]));
  const stemScore = mean(['MATH', 'SCI', 'CS', 'DT'].filter((code) => grades[code] !== undefined).map((code) => grades[code]));
  const languageScore = mean(['BM', 'BI'].filter((code) => grades[code] !== undefined).map((code) => grades[code]));
  const academicAverage = mean(valid.map((r) => gradePoints[r.grade]));
  const areaScores = {};
  for (const answer of answers) {
    const choices = Array.isArray(answer.question?.choices) ? answer.question.choices : [];
    const selections = [...new Set(Array.isArray(answer.selections) ? answer.selections : [])];
    for (const label of selections) {
      const choice = choices.find((c) => (c.label || c) === label);
      if (choice?.area) areaScores[choice.area] = (areaScores[choice.area] || 0) + 1 / selections.length;
    }
  }
  const bio = (profile.bio || '').toLowerCase();
  for (const [area, pattern] of [['Technology', /computer|technology|programming/], ['Science', /science|research/], ['Arts', /design|drawing|creative/], ['People', /teaching|helping|counsell/], ['Business', /business|accounting|entrepreneur/]]) {
    if (pattern.test(bio)) areaScores[area] = (areaScores[area] || 0) + 1;
  }
  // The bilingual assessment's backend scores are authoritative. Bio text and
  // translated labels must not change its scores or deterministic tie order.
  const categoryAreas = { TECHNOLOGY: 'Technology', HEALTH_SCIENCE: 'Science', ENGINEERING: 'Engineering', BUSINESS: 'Business', CREATIVE: 'Arts', EDUCATION_SOCIAL: 'People' };
  if (assessment) {
    for (const key of Object.keys(areaScores)) delete areaScores[key];
    for (const row of assessment.ranking) areaScores[categoryAreas[row.category]] = row.score;
  }
  const ranked = assessment
    ? assessment.ranking.filter((r) => r.score > 0).map((r) => [categoryAreas[r.category], r.score])
    : Object.entries(areaScores).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const dominant = ranked[0]?.[0] || 'Exploration';
  const technology = ['Technology', 'Science', 'Research', 'Engineering'].includes(dominant);
  const creative = dominant === 'Arts';
  const people = dominant === 'People';
  const business = dominant === 'Business';
  const missingAcademicData = [];
  if (valid.length < 3) missingAcademicData.push('Save at least three valid Form 3 subject grades before generating a recommendation.');
  if (technology) {
    const missing = [['MATH', 'Mathematics'], ['SCI', 'Science']].filter(([code]) => grades[code] === undefined).map(([, name]) => name);
    if (missing.length) missingAcademicData.push(`The STEM decision branch needs comparable ${missing.join(' and ')} results. Add these only if you study them; otherwise discuss a suitable pathway with your school counsellor. Missing subjects are not treated as failed grades.`);
  }
  const branches = [];
  let label, subjectPackageCode, pathwayCode, programmeFields;
  const branch = (condition, passed) => { branches.push({ condition, passed }); return passed; };
  if (branch(assessment ? 'Primary interest is Creative (high STEM grades do not exclude creative pathways)' : 'Dominant interest is Arts and STEM score is below 65 or unavailable', creative && (Boolean(assessment) || stemScore === null || stemScore < 65))) {
    label = 'CREATIVE_ARTS'; subjectPackageCode = 'SP002'; pathwayCode = 'PW004'; programmeFields = ['Arts & Design'];
  } else if (branch('Dominant interest is Business', business)) {
    label = 'BUSINESS'; subjectPackageCode = 'SP004'; pathwayCode = 'PW004'; programmeFields = ['Business & Management', 'Accounting'];
  } else if (branch('Dominant interest is People', people)) {
    label = 'PEOPLE_EDUCATION'; subjectPackageCode = 'SP002'; pathwayCode = 'PW001'; programmeFields = ['Education', 'Social Sciences'];
  } else if (branch('STEM interest and STEM score below 75 or unavailable', technology && (stemScore === null || stemScore < 75))) {
    label = 'TECHNICAL'; subjectPackageCode = 'SP003'; pathwayCode = 'PW004'; programmeFields = ['Information Technology', 'Computing & IT', 'Engineering'];
  } else if (branch('STEM interest and STEM score at least 75', technology && stemScore >= 75)) {
    label = 'STEM_TECH_HIGH'; subjectPackageCode = 'SP001'; pathwayCode = 'PW003'; programmeFields = ['Computing & IT', 'Information Technology', 'Science', 'Engineering'];
  } else {
    label = 'GENERAL_EXPLORATION'; subjectPackageCode = creative ? 'SP002' : null; pathwayCode = null; programmeFields = creative ? ['Arts & Design'] : [];
  }
  // Preserve the academic branching tree, but distinguish the three STEM
  // fields. A health interest must not silently select a computing programme.
  if (assessment?.primary === 'HEALTH_SCIENCE') programmeFields = ['Health Sciences', 'Medicine', 'Nursing', 'Biomedical Science', 'Pharmacy', 'Biotechnology', 'Science'];
  if (assessment?.primary === 'ENGINEERING') programmeFields = ['Engineering', 'Engineering Technology', 'Mechatronics'];
  if (assessment?.primary === 'TECHNOLOGY') programmeFields = ['Computing & IT', 'Information Technology', 'Computer Science', 'Software Engineering', 'Cybersecurity', 'Data Science'];
  const totalSignals = ranked.reduce((sum, [, n]) => sum + n, 0);
  const interestStrength = totalSignals ? ranked[0][1] / totalSignals * 100 : 0;
  const matchPercentage = Math.round(interestStrength * .6 + (academicAverage || 0) * .4);
  return { subjectPackageCode, pathwayCode, programmeFields, matchPercentage,
    academicPerformance: academicAverage === null ? 'No academic results' : `${academicAverage}/100 grade index`,
    interestAreas: ranked.slice(0, 3).map(([area]) => area),
    decisionTrace: { version: assessment ? 3 : 2, modelType: 'Predefined decision tree (not trained)', profile: label, stemScore, languageScore, academicAverage, areaScores, branches, missingAcademicData,
      ...(assessment ? { assessmentInputs: { primary: assessment.primary, secondary: assessment.secondary, primaryTies: assessment.primaryTies, scores: assessment.scores, skills: assessment.skills, preferences: assessment.preferences },
        featureUse: 'Primary interest selects the field branch; observed grades select its academic route. Secondary interest, Q4–Q7 self-reported skills, and Q8–Q10 preferences explain exploration options, not aptitude or admission eligibility. Programme prerequisites are checked separately against verified catalogue rules.' } : {}),
      subjectBasis: 'Only saved subjects contribute to the overall index. Custom subjects do not imply equivalence to Mathematics, Science or other classified subject codes. Additional Mathematics is excluded from this Form 3 tree.',
      aptitudeBasis: 'Academic grades are a proxy for strengths; no validated aptitude test is available.',
      scoreMeaning: 'Heuristic alignment index: 60% dominant-interest share + 40% academic grade index. Not probability, accuracy or admission eligibility.',
      reason: `Rule ${label} selected from observed Form 3 grades and assessment area scores.` }
  };
}
export function programmeEligibility(programme, results = []) {
  const requirements = programme.university?.entryRequirements;
  const rule = requirements && !Array.isArray(requirements) ? requirements.programmes?.find((r) => r.programmeCode === programme.programmeCode) : null;
  const base = { current: 'Not assessed: Form 3 results are not SPM or pre-university qualifications.', status: 'SUGGESTED_FUTURE_PATHWAY', projected: 'Cannot assess: verified programme-specific prerequisites are missing.', sourceUrl: null };
  if (!rule?.verified || !/^https:\/\//.test(rule.sourceUrl || '') || !Array.isArray(rule.subjects) || !rule.subjects.length) return base;
  const grades = Object.fromEntries(results.map((r) => [r.subject?.code || r.subjectCode, gradePoints[r.grade]]));
  const complete = rule.subjects.every((s) => grades[s.code] !== undefined && gradePoints[s.minimumGrade] !== undefined);
  if (!complete) return { ...base, projected: 'Insufficient comparable subjects to project the recorded prerequisites.', sourceUrl: rule.sourceUrl };
  const meets = rule.subjects.every((s) => grades[s.code] >= gradePoints[s.minimumGrade]);
  return { ...base, status: 'PROJECTED_ONLY', projected: meets ? 'Current Form 3 grades reach the recorded grade thresholds only. Future qualifications and all other conditions still need verification.' : 'Current Form 3 grades are below one or more recorded thresholds. This is a future target, not current eligibility.', sourceUrl: rule.sourceUrl };
}
