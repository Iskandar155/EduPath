import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAcademicResults } from '../../src/academicAnalysis.js';

const rows = (...grades) => grades.map((grade, index) => ({ name: `Subject ${index + 1}`, grade }));

test('academic standing follows priority and exact 75 percent thresholds', () => {
  assert.equal(analyzeAcademicResults(rows('A+', 'A-', 'A', 'D')).standing, 'EXCELLENT'); // 3/4 A
  assert.equal(analyzeAcademicResults(rows('A', 'B+', 'B', 'D')).standing, 'GOOD'); // 3/4 A or B
  assert.equal(analyzeAcademicResults(rows('B', 'B+', 'C+', 'D')).standing, 'SATISFACTORY'); // 3/4 A/B/C
  assert.equal(analyzeAcademicResults(rows('A', 'B', 'D', 'F')).standing, 'NEEDS_IMPROVEMENT');
  assert.equal(analyzeAcademicResults(rows('A', 'A', 'A', 'A')).standing, 'EXCELLENT');
});

test('strengths include A/B grade variants while improvement areas include D/E/F only', () => {
  const report = analyzeAcademicResults([
    { name: 'Bahasa Melayu', grade: 'A-' }, { subjectName: 'Mathematics', grade: 'B+' },
    { name: 'History', grade: 'C' }, { subjectName: 'Science', grade: 'D' },
    { name: 'English', grade: 'E' }, { name: 'Geography', grade: 'F' }
  ]);
  assert.deepEqual(report.strengths, [{ name: 'Bahasa Melayu', grade: 'A-' }, { name: 'Mathematics', grade: 'B+' }]);
  assert.deepEqual(report.improvementAreas, [{ name: 'Science', grade: 'D' }, { name: 'English', grade: 'E' }, { name: 'Geography', grade: 'F' }]);
  assert.ok(!report.improvementAreas.some(subject => subject.name === 'History'));
});

test('empty, missing, unsupported and invalid entries are safely excluded', () => {
  assert.deepEqual(analyzeAcademicResults([]), { standing: 'NOT_AVAILABLE', validCount: 0, strengths: [], improvementAreas: [] });
  assert.equal(analyzeAcademicResults([{ name: 'Math', grade: null }, { name: 'Science', grade: 'Z' }, { grade: 'A' }]).standing, 'NOT_AVAILABLE');
  assert.equal(analyzeAcademicResults([{ name: 'Math', grade: ' a ' }]).standing, 'EXCELLENT');
});

test('snapshot analysis is derived only from the supplied immutable snapshot values', () => {
  const historical = [{ subjectName: 'Mathematics', grade: 'B' }, { subjectName: 'Science', grade: 'C' }];
  const historicalAnalysis = analyzeAcademicResults(historical);
  const current = [{ subjectName: 'Mathematics', grade: 'A' }, { subjectName: 'Science', grade: 'A-' }];
  assert.equal(analyzeAcademicResults(current).standing, 'EXCELLENT');
  assert.equal(analyzeAcademicResults(historical).standing, historicalAnalysis.standing);
  assert.deepEqual(historical, [{ subjectName: 'Mathematics', grade: 'B' }, { subjectName: 'Science', grade: 'C' }]);
});
