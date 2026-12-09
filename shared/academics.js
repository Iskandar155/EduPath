// One grading scale for the editor, validation and the existing rule-based tree.
export const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'C+', 'C', 'D', 'E', 'F'];
export const GRADE_POINTS = { 'A+': 10, A: 9, 'A-': 8, 'B+': 7, B: 6, 'C+': 5.5, C: 5, D: 3, E: 1, F: 0 };
export const cleanSubjectName = (value) => value.normalize('NFKC').trim().replace(/\s+/gu, ' ');
export const subjectNameKey = (value) => cleanSubjectName(value).toLowerCase();
