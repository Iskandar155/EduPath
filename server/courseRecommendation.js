import { z } from 'zod';
import { ACTIVE_STUDENT_FIELDS, STUDENT_SCOPE_VERSION, programmeSubfield } from '../shared/studentScope.js';
import { V2_VERSION } from '../shared/assessmentV2.js';
import { GRADES } from '../shared/academics.js';
import { scoreVersion } from './assessmentVersions.js';
import { referenceOfferingWhere, isReferenceVisible } from './catalogueVisibility.js';
import { hasProgrammeEvidence } from './recommendationEvidence.js';
import { programmeCompleteness } from '../shared/catalogueCompleteness.js';
import { offeringInclude, hash } from './catalogue.js';
import { publicCourse, storedFacts } from './courseDetails.js';
import { rankCourseOptions, courseRankingEnabled } from './courseRanking.js';

// Phase 1 is a reference preview, not a trained model or a roadmap save service.
export const COURSE_PREVIEW_VERSION = 'course-reference-preview-v1';
export const coursePreviewInput = z.object({
  mode: z.enum(['ASSESSMENT', 'CUSTOM']),
  selectedField: z.enum(ACTIVE_STUDENT_FIELDS).optional(),
  experimentalRanking: z.boolean().optional(),
  targetQualificationLevel: z.enum(['BACHELOR_DEGREE', 'DIPLOMA']).default('BACHELOR_DEGREE')
}).strict().superRefine((value, ctx) => {
  if (value.mode === 'CUSTOM' && !value.selectedField) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['selectedField'], message: 'Select a field for the custom roadmap.' });
  }
});

const failure = (code, message) => Object.assign(new Error(message), { status: 422, code });
const compareText = (a, b) => String(a ?? '') < String(b ?? '') ? -1 : String(a ?? '') > String(b ?? '') ? 1 : 0;
const notice = (code, en, bm) => ({ code, en, bm });
const eligibilityStatus = 'FUTURE_ELIGIBILITY_NOT_YET_DETERMINED';
const limitations = [
  notice('REFERENCE_NOT_RANKING', 'These are course options in a stable display order, not an academic ranking.', 'Ini ialah pilihan kursus mengikut susunan paparan tetap, bukan ranking akademik.'),
  notice('FORM3_NOT_ADMISSION', 'Form 3 grades do not establish university admission eligibility.', 'Gred Tingkatan 3 tidak menentukan kelayakan masuk universiti.'),
  notice('COURSE_ACADEMIC_MAPPING_UNAVAILABLE', 'Course-specific academic preparation evidence has not yet been reviewed. No readiness category or suitability score is calculated.', 'Bukti persediaan akademik khusus kursus belum disemak. Tiada kategori kesediaan atau skor kesesuaian dikira.')
];

export async function resolveSelection(db, userId, input, includeScores=false) {
  if (input.mode === 'CUSTOM') return { status: 'RESOLVED', field: input.selectedField, source: 'MANUAL', topFields: [], assessment: null };
  const attempt = await db.assessmentAttempt.findFirst({
    where: { userId, completedAt: { not: null }, questionnaireVersion: V2_VERSION },
    orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
    select: { id: true, userId: true, completedAt: true, questionnaireVersion: true, answers: true }
  });
  const unresolved = status => ({ status, field: null, source: 'ASSESSMENT', topFields: [], assessment: null });
  if (!attempt) return unresolved('ASSESSMENT_REQUIRED');
  if (attempt.userId !== userId || !attempt.completedAt || attempt.questionnaireVersion !== V2_VERSION) return unresolved('ASSESSMENT_UNAVAILABLE');
  let scored;
  try {
    // Same existing scorer, unchanged. Re-read original complete answers, never
    // trust client scores or silently repair/update stored analysis or history.
    scored = scoreVersion(V2_VERSION, attempt.answers);
  } catch (error) {
    if (error.assessmentCode === 'INVALID_ANSWERS') return unresolved('ASSESSMENT_UNAVAILABLE');
    throw error;
  }
  const topFields = scored.primaryTies;
  if (input.selectedField && !topFields.includes(input.selectedField)) {
    throw failure('COURSE_PREVIEW_FIELD_NOT_TOP_INTEREST', 'Choose a highest-interest field, or use CUSTOM to explore another field.');
  }
  const field = topFields.length === 1 ? topFields[0] : input.selectedField ?? null;
  return { status: field ? 'RESOLVED' : 'NEEDS_FIELD_SELECTION', field, source: 'ASSESSMENT', topFields,
    assessment: { attemptId: attempt.id, completedAt: attempt.completedAt, questionnaireVersion: V2_VERSION,
      ...(includeScores?{scores:scored.scores}:{}) } };
}

export function academicEvidence(rows) {
  const issues = [], seen = new Set();
  const results = rows.map(row => {
    const validGrade = GRADES.includes(row.grade), code = row.subject?.code ?? null;
    if (!validGrade) issues.push({ code: 'INVALID_RECORDED_GRADE', resultId: row.id });
    if (!code) issues.push({ code: 'MISSING_SUBJECT_IDENTITY', resultId: row.id });
    if (code && seen.has(code)) issues.push({ code: 'DUPLICATE_SUBJECT_CODE', resultId: row.id });
    if (code) seen.add(code);
    return { resultId: row.id, subjectId: row.subjectId, subjectCode: code, subjectName: row.subject?.name ?? null,
      grade: validGrade ? row.grade : null, recordedAt: row.updatedAt ?? null };
  });
  return { qualification: 'FORM3', status: !rows.length ? 'NO_RESULTS' : issues.length ? 'INCOMPLETE_EVIDENCE' : 'RECORDED',
    results, issues, interpretation: 'RECORDED_VALUES_ONLY', courseRelevance: 'NOT_YET_REVIEWED' };
}

export function offeringReference(offering) {
  // Reuse catalogue fact resolution and applicable reference requirements, but
  // deliberately do not return flattened preparation targets or inferred links.
  const course = publicCourse(offering);
  // publicCourse's legacy fallback uses DegreeProgramme.duration. It is not
  // evidence for this campus/mode: expose it separately at programme scope.
  course.facts.duration = storedFacts(offering).duration?.value ?? null;
  const factEvidence = Object.fromEntries(Object.entries(course.facts).map(([key, value]) => [key, {
    status: value == null ? 'MISSING' : course.provenance[key]?.status === 'VERIFIED' ? 'VERIFIED_REFERENCE' : 'REFERENCE_NOT_FULLY_VERIFIED',
    provenance: course.provenance[key] ?? null
  }]));
  return {
    offeringId: offering.id, programmeId: offering.programmeId, academicSession: course.academicSession,
    verificationStatus: course.verificationStatus, facts: course.facts, factEvidence,
    source: course.source ? { id: course.source.id, url: course.source.url, title: course.source.title,
      contentHash: course.source.contentHash, retrievedAt: course.source.retrievedAt } : null,
    identityEvidence: course.identityEvidence,
    requirements: course.requirements.map(r => ({ id: r.id, offeringId: r.offeringId,
      qualificationRoute: r.qualificationRoute, scope: r.scope, verificationStatus: r.verificationStatus,
      sourceUrl: r.sourceUrl, academicSession: r.academicSession, verifiedAt: r.verifiedAt,
      conditions: structuredClone(r.conditions) })),
    missingEvidence: [
      'COURSE_ACADEMIC_MAPPING_UNAVAILABLE',
      ...Object.entries(factEvidence).filter(([, evidence]) => evidence.status === 'MISSING').map(([key]) => `MISSING_FACT:${key}`),
      ...Object.entries(factEvidence).filter(([, evidence]) => evidence.status === 'REFERENCE_NOT_FULLY_VERIFIED').map(([key]) => `UNVERIFIED_FACT:${key}`),
      ...(course.requirements.some(r => r.verificationStatus !== 'VERIFIED') ? ['REQUIREMENTS_NOT_FULLY_VERIFIED'] : []),
      ...(course.requirements.some(r => r.conditions?.completeness !== 'COMPLETE') ? ['REQUIREMENTS_MAY_BE_PARTIAL'] : [])
    ],
    eligibilityStatus, currentEligible: null
  };
}

import {programmeFields} from '../shared/studentScope.js';
export function courseCandidateCatalogue(rows, input, field, all = false, planning = false) {
  const groups = new Map();
  const unavailable = { incompleteOfferingCount: 0, missingIdentityEvidenceCount: 0 };
  for (const row of rows) {
    const p = row.programme;
    if (!p || row.programmeId !== p.id || p.level !== input.targetQualificationLevel ||
      !['UiTM', 'UTM', 'UTHM', 'UPSI'].includes(p.university?.universityCode) ||
      (planning ? !programmeFields(p).includes(field) : programmeSubfield(p) !== field) || !isReferenceVisible(row)) continue;
    const completeness = programmeCompleteness(row);
    if (completeness.visibility !== 'VISIBLE' && !(planning && completeness.visibility==='INCOMPLETE' &&
        completeness.missing.every(key=>['duration','campus','requirements'].includes(key)))) {
      if (completeness.visibility === 'INCOMPLETE') unavailable.incompleteOfferingCount++;
      continue;
    }
    if (!hasProgrammeEvidence(row)) { unavailable.missingIdentityEvidenceCount++; continue; }
    if (!groups.has(p.id)) groups.set(p.id, { programmeId: p.id, officialCode: p.officialCode ?? null,
      name: p.name, nameBm: p.nameBm ?? null, nameEn: p.nameEn ?? null, level: p.level, field,
      programmeReference: { duration: p.duration ?? null, scope: 'PROGRAMME_NOT_OFFERING', verificationStatus: 'REFERENCE_NOT_FULLY_VERIFIED' },
      university: { id: p.university.id, code: p.university.universityCode, name: p.university.name },
      method: 'TRANSPARENT_REFERENCE', readinessCategory: null, eligibilityStatus, currentEligible: null, offerings: [] });
    const group = groups.get(p.id);
    if (!group.offerings.some(o => o.offeringId === row.id)) group.offerings.push(offeringReference(row));
  }
  const courses = [...groups.values()].sort((a, b) => compareText(a.officialCode, b.officialCode) || compareText(a.name, b.name) || a.programmeId - b.programmeId);
  for (const course of courses) course.offerings.sort((a, b) => a.offeringId - b.offeringId);
  return { courses: all ? courses : courses.slice(0, 3), availableCourseCount: courses.length, hasMore: courses.length > 3, unavailable };
}

export async function previewCourseRecommendations(db, userId, rawInput) {
  if (!Number.isSafeInteger(userId) || userId <= 0) throw failure('COURSE_PREVIEW_INVALID_STUDENT', 'A valid authenticated student is required.');
  const input = coursePreviewInput.parse(rawInput);
  if (input.experimentalRanking && !courseRankingEnabled()) throw Object.assign(failure('COURSE_PREVIEW_ML_DISABLED', 'Experimental ranking is not enabled.'), { status: 404 });
  const selection = await resolveSelection(db, userId, input);
  const base = { version: COURSE_PREVIEW_VERSION, scopeVersion: STUDENT_SCOPE_VERSION, mode: input.mode,
    targetQualificationLevel: input.targetQualificationLevel, selection, method: 'TRANSPARENT_REFERENCE',
    readinessCategory: null, eligibilityStatus, currentEligible: null, limitations,
    displayOrder: { academicRanking: false, keys: ['officialCode', 'name', 'programmeId'], maxCourses: 3 } };
  if (selection.status !== 'RESOLVED') return { ...base, status: selection.status, courses: [], academicEvidence: null };
  const [academics, offerings] = await Promise.all([
    db.academicResult.findMany({ where: { userId }, orderBy: { id: 'asc' },
      select: { id: true, subjectId: true, grade: true, updatedAt: true, subject: { select: { id: true, code: true, name: true } } } }),
    db.programmeOffering.findMany({ where: { ...referenceOfferingWhere, programme: {
      ...referenceOfferingWhere.programme, level: input.targetQualificationLevel } },
      include: { source: offeringInclude.source, requirements: offeringInclude.requirements, programme: offeringInclude.programme }, orderBy: { id: 'asc' } })
  ]);
  const catalogue = courseCandidateCatalogue(offerings, input, selection.field, input.experimentalRanking === true);
  const result = { ...base, status: catalogue.courses.length ? 'READY' : 'NO_COURSES', ...catalogue,
    academicEvidence: academicEvidence(academics),
    emptyReason: catalogue.courses.length ? null : 'NO_VISIBLE_EVIDENCED_COURSES_IN_SELECTED_FIELD_AND_LEVEL',
    catalogueQuery: { field: selection.field, level: input.targetQualificationLevel } };
  // Informational fingerprint only. This phase does not authorise a course save.
  if (input.experimentalRanking) {
    const ranked = await rankCourseOptions(catalogue.courses, result.academicEvidence);
    const experimental = { ...result, ...ranked, method: 'EXPERIMENTAL_DECISION_TREE',
      status: catalogue.courses.length ? 'READY' : 'NO_COURSES',
      limitations: [...limitations.filter(n => n.code === 'FORM3_NOT_ADMISSION'), notice('SYNTHETIC_EXPERIMENT',
        'Opt-in experiment trained on provisional synthetic labels. Curriculum mappings await human review. These are not validated educational outcomes or admission decisions.',
        'Eksperimen pilihan menggunakan label sintetik sementara. Pemetaan kurikulum menunggu semakan manusia. Ini bukan hasil pendidikan disahkan atau keputusan kemasukan.')],
      displayOrder: { academicRanking: ranked.ranking.modelInvoked, experimental: true, maxCourses: 3,
        keys: ['predicted provisional class', 'officialCode/name for equal classes; not academic tie-breaking'] } };
    return { ...experimental, revision: hash(experimental) };
  }
  return { ...result, revision: hash(result) };
}
