import { mockCredential } from './session.js';
// SYNTHETIC/MOCK ONLY. Identity fields reuse the repository's scope mapping to
// exercise its real guards. Campuses, requirements, dates and source URLs below
// are artificial fixtures, NOT verified university requirements or live records.
import assert from 'node:assert/strict';
import { REVIEWED_PROGRAMME_SCOPE } from '../../shared/studentScope.js';
import { V2_VERSION, V2_QUESTIONS } from '../../shared/assessmentV2.js';

export const fixedDate = '2026-12-05T00:00:00.000Z';
export function mockAttempt(field = 'COMPUTING', ties = [], userId = 101) {
  return { id: 'SYNTHETIC-ATTEMPT', userId, completedAt: fixedDate, questionnaireVersion: V2_VERSION,
    answers: Object.fromEntries(V2_QUESTIONS.map(q => [q.id, [field, ...ties].includes(q.field) ? 5 : 2])) };
}
export function mockGrades(userId = 101, grade = 'B') {
  return [{ id: userId * 10, userId, subjectId: 1, grade, updatedAt: fixedDate,
    subject: { id: 1, code: 'MATH', name: 'Mathematics' } }];
}
export function mappedRecords(field, level = 'BACHELOR_DEGREE') {
  return REVIEWED_PROGRAMME_SCOPE.filter(p => p.field === field && (p.level ? p.level === level :
    level === 'DIPLOMA' ? /diploma/i.test(p.name) : !/diploma|asasi|foundation/i.test(p.name)));
}
export function mockOffering(record, id = record.id * 10, level = 'BACHELOR_DEGREE') {
  const host = { UiTM: 'uitm.edu.my', UTM: 'utm.my', UTHM: 'uthm.edu.my', UPSI: 'upsi.edu.my' }[record.provider];
  const sourceUrl = `https://${host}/SYNTHETIC-TEST-NOT-OFFICIAL/requirements.pdf`;
  const grade = (subject, minimum) => ({ type: 'GRADE', qualification: 'SPM', subject, minimum });
  const rules = { type: 'ALL', children: [
    { type: 'ANY', children: [grade('Mathematics', 'C'), grade('Additional Mathematics', 'D')] },
    { type: 'AT_LEAST', count: 1, children: [grade('English', 'C'), grade('Science', 'C')] },
    { type: 'MANUAL', text: 'Synthetic interview condition; not an official requirement.' }
  ] };
  return { id, programmeId: record.id, identityKey: `mock-offering-${id}`, academicSession: null,
    campus: 'SYNTHETIC campus', studyMode: 'SYNTHETIC mode', verificationStatus: 'PENDING_VERIFICATION',
    applicationStatus: 'UNKNOWN', updatedAt: fixedDate, verifiedAt: null,
    source: { id, url: sourceUrl, title: 'SYNTHETIC source fixture', contentHash: 'a'.repeat(64), retrievedAt: fixedDate },
    programme: { id: record.id, name: record.name, officialCode: record.officialCode,
      fieldOfStudy: record.fieldOfStudy, level, status: 'ACTIVE', verificationStatus: 'PENDING_VERIFICATION',
      duration: '4 years', universityId: 1, university: { id: 1, universityCode: record.provider, name: `MOCK ${record.provider}`, status: 'ACTIVE' },
      provider: { code: record.provider }, catalogueMetadata: { sourceIdentity: 'SYNTHETIC-IDENTITY' } },
    requirements: ['SPM', 'DIPLOMA'].map((route, i) => ({ id: id * 10 + i, offeringId: id, qualificationRoute: route,
      scope: 'PROGRAMME_SPECIFIC', academicSession: null, verifiedAt: null, verificationStatus: 'PENDING_VERIFICATION', sourceUrl,
      conditions: { officialText: 'SYNTHETIC FIXTURE ONLY: minimum grade C Mathematics. Not official university requirements.',
        programmeCode: record.officialCode, completeness: 'PARTIAL', rules: structuredClone(rules) } })), nextSteps: [] };
}
export function mockContrastingOfferings(record = mappedRecords('COMPUTING')[0], level = 'BACHELOR_DEGREE') {
  const a = mockOffering(record, record.id * 10, level), b = mockOffering(record, record.id * 10 + 1, level);
  a.campus = 'SYNTHETIC Campus A'; a.studyMode = 'Full-time'; a.academicSession = '2026/2027';
  b.campus = 'SYNTHETIC Campus B'; b.studyMode = 'Part-time'; b.academicSession = '2027/2028';
  const details = {
    [a.identityKey]: { duration: { value: '2 years', provenance: { status: 'UNVERIFIED', sourceUrl: a.source.url } } },
    [b.identityKey]: { duration: { value: '7 years', provenance: { status: 'UNVERIFIED', sourceUrl: b.source.url } } }
  };
  for (const [i, row] of [a, b].entries()) {
    row.programme.duration = '99 years (synthetic programme-only reference)';
    row.programme.catalogueMetadata.offeringDetails = structuredClone(details);
    row.requirements.forEach(r => {
      r.conditions.officialText += ` SYNTHETIC requirement ${i === 0 ? 'A' : 'B'} only.`;
      r.conditions.rules.children[0].children[0].minimum = i === 0 ? 'C' : 'B';
    });
  }
  return [a, b];
}
export function mockRepository({ attempts = [mockAttempt()], grades = mockGrades(), offerings = [], users } = {}) {
  const calls = [];
  const studentUsers = (users ?? [{ id: 101, role: 'STUDENT', status: 'ACTIVE' }, { id: 202, role: 'STUDENT', status: 'ACTIVE' }, { id: 303, role: 'ADMIN', status: 'ACTIVE' }]).map(u => ({...u, sessionVersion:0,revokedSessions:[],password:mockCredential}));
  // All unrecognised delegates/methods throw, including mutation and transaction.
  const guard = (name, methods) => new Proxy(methods, { get(target, key) {
    if (!(key in target)) throw new Error(`Unexpected DB access: ${name}.${String(key)}`);
    return target[key];
  } });
  const db = guard('db', {
    user: guard('user', {
      findUnique: async args => { calls.push(['user', args]); return studentUsers.find(u => u.id === args.where.id) ?? null; },
      count: async args => { calls.push(['user', args]); return studentUsers.filter(u => u.id === args.where.id).length; }
    }),
    academicResult: guard('academicResult', { findMany: async args => {
      assert.ok(Number.isSafeInteger(args.where.userId)); calls.push(['academics', args]);
      return structuredClone(grades.filter(r => r.userId === args.where.userId));
    } }),
    assessmentAttempt: guard('assessmentAttempt', { findFirst: async args => {
      assert.deepEqual(args.where.completedAt, { not: null }); assert.equal(args.where.questionnaireVersion, V2_VERSION);
      assert.deepEqual(args.orderBy, [{ completedAt: 'desc' }, { id: 'desc' }]); calls.push(['assessment', args]);
      return structuredClone(attempts.filter(a => a.userId === args.where.userId && a.completedAt && a.questionnaireVersion === V2_VERSION)
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt) || b.id.localeCompare(a.id))[0] ?? null);
    } }),
    programmeOffering: guard('programmeOffering', { findMany: async args => { calls.push(['offerings', args]); return structuredClone(offerings); } })
  });
  return { db, calls };
}
