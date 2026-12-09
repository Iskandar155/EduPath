import { ACTIVE_STUDENT_FIELDS } from '../shared/studentScope.js';

export const coursePreviewPath = mode => '/student/roadmap?workflow=course&mode=' + (mode === 'ASSESSMENT' ? 'ASSESSMENT' : 'CUSTOM');
export function selectedCourseOffering(data, selection) {
  const course = [...(data?.courses || []), ...(data?.browseCourses || [])].find(c => c.programmeId === selection?.programmeId) ?? null;
  const offering = course?.offerings?.find(o => o.offeringId === selection?.offeringId && o.programmeId === course.programmeId) ?? null;
  return { course, offering };
}
export function initialCoursePreview(mode = 'CUSTOM') {
  return { mode: mode === 'ASSESSMENT' ? mode : 'CUSTOM', field: '', tieField: '', level: 'BACHELOR_DEGREE',
    experimentalRanking: false, requestId: 0, loading: false, error: null, data: null, selection: null };
}
export function coursePreviewRequest(state) {
  const selectedField = state.mode === 'CUSTOM' ? state.field : state.tieField;
  if (state.mode === 'CUSTOM' && !ACTIVE_STUDENT_FIELDS.includes(selectedField)) return null;
  return { mode: state.mode, targetQualificationLevel: state.level, ...(selectedField ? { selectedField } : {}), ...(state.experimentalRanking ? { experimentalRanking: true } : {}) };
}
export function coursePreviewReducer(state, action) {
  if (action.type === 'CHANGE') return { ...state, ...action.values, data: null, error: null, selection: null, loading: false, requestId: state.requestId + 1 };
  if (action.type === 'START') return { ...state, requestId: action.id, data: null, error: null, selection: null, loading: true };
  if (action.type === 'RESULT' && action.id === state.requestId) return { ...state, data: action.data, loading: false, error: null, selection: null };
  if (action.type === 'ERROR' && action.id === state.requestId) return { ...state, data: null, loading: false, error: action.error, selection: null };
  if (action.type === 'SELECT' && !state.loading && !state.error) {
    const course = selectedCourseOffering(state.data, {programmeId: action.programmeId}).course;
    if (!course || action.offeringId != null && !course.offerings.some(o => o.offeringId === action.offeringId && o.programmeId === course.programmeId)) return state;
    return { ...state, selection: { programmeId: course.programmeId, offeringId: action.offeringId ?? null } };
  }
  return state;
}
