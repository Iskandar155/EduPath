import { GRADES } from '../shared/academics.js';

const supported = new Set(GRADES);
const categoryForGrade = grade => {
  if (grade === 'A' || grade === 'A+' || grade === 'A-') return 'A';
  if (grade === 'B' || grade === 'B+' || grade === 'B-') return 'B';
  if (grade === 'C' || grade === 'C+' || grade === 'C-') return 'C';
  if (grade === 'D' || grade === 'E' || grade === 'F') return grade;
  return null;
};

/** Deterministic EduPath-only summary. Invalid/missing grades are not counted. */
export function analyzeAcademicResults(results = []) {
  const valid = (Array.isArray(results) ? results : []).flatMap(result => {
    const grade = typeof result?.grade === 'string' ? result.grade.trim().toUpperCase() : '';
    const category = supported.has(grade) ? categoryForGrade(grade) : null;
    const name = String(result?.subjectName ?? result?.name ?? '').trim();
    return category && name ? [{ name, grade, category }] : [];
  });

  if (!valid.length) return { standing: 'NOT_AVAILABLE', validCount: 0, strengths: [], improvementAreas: [] };

  const threshold = Math.ceil(valid.length * 0.75);
  const count = categories => valid.filter(item => categories.includes(item.category)).length;
  const aCount = count(['A']);
  const abCount = count(['A', 'B']);
  const abcCount = count(['A', 'B', 'C']);
  const standing = aCount >= threshold ? 'EXCELLENT'
    : abCount >= threshold ? 'GOOD'
      : abcCount >= threshold ? 'SATISFACTORY' : 'NEEDS_IMPROVEMENT';

  return {
    standing,
    validCount: valid.length,
    strengths: valid.filter(item => item.category === 'A' || item.category === 'B').map(({ name, grade }) => ({ name, grade })),
    improvementAreas: valid.filter(item => ['D', 'E', 'F'].includes(item.category)).map(({ name, grade }) => ({ name, grade }))
  };
}
