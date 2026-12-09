// Frozen real catalogue; synthetic account/grades/assessment. No MySQL connection.
import { readFileSync } from 'node:fs';
import { mockRepository, mockAttempt } from './courseRecommendation.js';
export const catalogueRows = JSON.parse(readFileSync(new URL('../../machine_learning/course_coverage_v2/catalogue-2026-12-08/catalogue-rows.json', import.meta.url)));
export const visibleCourses = JSON.parse(readFileSync(new URL('../../machine_learning/course_coverage_v2/catalogue-2026-12-08/visible-courses.json', import.meta.url)));
export const pilotSource = JSON.parse(readFileSync(new URL('../../machine_learning/five_field_experiment_v1/run-v1/source.json', import.meta.url)));
export const fields = ['COMPUTING', 'ICT', 'BUSINESS_STUDIES', 'ACCOUNTING', 'ENGINEERING'];
export const subjects = ['MATH', 'SCI', 'BI', 'BM', 'HIST'];
export function fiveFieldFixture() {
  const grades = subjects.map((code, i) => ({ id: i + 1, userId: 101, subjectId: i + 1, grade: 'A',
    updatedAt: '2026-12-09T00:00:00.000Z', subject: { code, name: code } }));
  const attempts = [mockAttempt('COMPUTING')], offerings = structuredClone(catalogueRows);
  const users = [101, 202, 303].map(id => ({ id, role: id === 303 ? 'ADMIN' : 'STUDENT', status: 'ACTIVE',
    name: 'Synthetic Integration Student', email: 'fixture@example.invalid', studentProfile: { formClass: 'Form 3' } }));
  const { db, calls } = mockRepository({ grades, attempts, offerings, users });
  return { db, calls, grades, attempts, offerings, setGrades(values) { grades.forEach((g, i) => { g.grade = values[i]; }); } };
}
export function modelFlags() {
  const keys = ['COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED', 'COURSE_RECOMMENDATION_MODEL'];
  const previous = keys.map(k => process.env[k]);
  process.env[keys[0]] = 'true'; process.env[keys[1]] = 'five-field-v1';
  return () => keys.forEach((k, i) => previous[i] === undefined ? delete process.env[k] : process.env[k] = previous[i]);
}
