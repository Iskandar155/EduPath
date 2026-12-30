import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mockSession } from '../fixtures/session.js';
import { createApp } from '../../server/index.js';
import { previewCourseRecommendations as preview } from '../../server/courseRecommendation.js';
import { coursePreviewEnabled } from '../../server/courseRecommendationRoutes.js';
import { ACTIVE_STUDENT_FIELDS } from '../../shared/studentScope.js';
import { V2_VERSION } from '../../shared/assessmentV2.js';
import { mockRepository, mockOffering, mappedRecords, mockAttempt, mockGrades, mockContrastingOfferings } from '../fixtures/courseRecommendation.js';

const custom = (selectedField = 'COMPUTING', extra = {}) => ({ mode: 'CUSTOM', selectedField, ...extra });
const computing = () => mappedRecords('COMPUTING').slice(0, 5).map(r => mockOffering(r));

for (const field of ACTIVE_STUDENT_FIELDS) {
  test(`ASSESSMENT uses unchanged highest-interest scoring for ${field}`, async () => {
    const { db } = mockRepository({ attempts: [mockAttempt(field)], offerings: [mockOffering(mappedRecords(field)[0])] });
    const result = await preview(db, 101, { mode: 'ASSESSMENT' });
    assert.equal(result.selection.field, field); assert.equal(result.courses.length, 1);
    assert.equal(result.courses[0].field, field); assert.equal(result.targetQualificationLevel, 'BACHELOR_DEGREE');
  });
  test(`CUSTOM preserves ${field} without reading any assessment`, async () => {
    const { db, calls } = mockRepository({ attempts: [], offerings: [mockOffering(mappedRecords(field)[0])] });
    const result = await preview(db, 101, custom(field));
    assert.equal(result.selection.field, field); assert.equal(result.courses.length, 1);
    assert.equal(calls.some(([name]) => name === 'assessment'), false);
  });
}

test('ties require explicit selection, preserve all winners, reject another field', async () => {
  const { db, calls } = mockRepository({ attempts: [mockAttempt('COMPUTING', ['ICT'])] });
  const tied = await preview(db, 101, { mode: 'ASSESSMENT' });
  assert.equal(tied.status, 'NEEDS_FIELD_SELECTION'); assert.equal(tied.selection.field, null);
  assert.deepEqual(tied.selection.topFields, ['COMPUTING', 'ICT']); assert.deepEqual(tied.courses, []);
  assert.deepEqual(calls.map(c => c[0]), ['assessment']);
  const chosen = await preview(db, 101, { mode: 'ASSESSMENT', selectedField: 'ICT' });
  assert.equal(chosen.selection.field, 'ICT'); assert.deepEqual(chosen.selection.topFields, ['COMPUTING', 'ICT']);
  await assert.rejects(preview(db, 101, { mode: 'ASSESSMENT', selectedField: 'ACCOUNTING' }), { code: 'COURSE_PREVIEW_FIELD_NOT_TOP_INTEREST' });
});

test('latest owned completed current attempt only; drafts/legacy/other students ignored', async () => {
  const current = { ...mockAttempt('ENGINEERING'), completedAt: '2026-12-04T00:00:00.000Z' };
  const { db } = mockRepository({ attempts: [current, { ...mockAttempt(), completedAt: null },
    { ...mockAttempt(), questionnaireVersion: 'legacy' }, mockAttempt('ICT', [], 202),
    { ...mockAttempt(), completedAt: '2026-12-03T00:00:00.000Z' }] });
  const result = await preview(db, 101, { mode: 'ASSESSMENT' });
  assert.equal(result.selection.field, 'ENGINEERING'); assert.equal(result.selection.assessment.questionnaireVersion, V2_VERSION);
});

test('missing or corrupt current assessment is explicit and does not fall back to older scores', async () => {
  assert.equal((await preview(mockRepository({ attempts: [] }).db, 101, { mode: 'ASSESSMENT' })).status, 'ASSESSMENT_REQUIRED');
  const bad = { ...mockAttempt(), answers: {} };
  assert.equal((await preview(mockRepository({ attempts: [bad] }).db, 101, { mode: 'ASSESSMENT' })).status, 'ASSESSMENT_UNAVAILABLE');
  const wrongOwner = { assessmentAttempt: { findFirst: async () => mockAttempt('ICT', [], 202) } };
  assert.equal((await preview(wrongOwner, 101, { mode: 'ASSESSMENT' })).status, 'ASSESSMENT_UNAVAILABLE');
});

test('strict input rejects unknown fields, forged student/grades, and invalid levels', async () => {
  for (const input of [custom('BUSINESS'), custom('HEALTH'), custom('COMPUTING', { userId: 202 }),
    custom('COMPUTING', { grades: [] }), custom('COMPUTING', { targetQualificationLevel: 'PHD' }), { mode: 'CUSTOM' }]) {
    const { db, calls } = mockRepository();
    await assert.rejects(preview(db, 101, input)); assert.equal(calls.length, 0);
  }
});

test('maximum three distinct courses, campus alternatives retain identities and do not consume slots', async () => {
  const offerings = computing(), extraCampus = structuredClone(offerings[0]);
  extraCampus.id += 1; extraCampus.campus = 'SYNTHETIC second campus';
  extraCampus.requirements.forEach(r => { r.offeringId = extraCampus.id; r.id += 100000; });
  const rows = [...offerings, extraCampus];
  const original = structuredClone(rows);
  const { db } = mockRepository({ offerings: rows });
  const result = await preview(db, 101, custom());
  assert.equal(result.courses.length, 3); assert.equal(new Set(result.courses.map(c => c.programmeId)).size, 3);
  assert.equal(result.availableCourseCount, 5); assert.equal(result.hasMore, true);
  const full = await preview(mockRepository({ offerings: [offerings[0], extraCampus] }).db, 101, custom());
  assert.equal(full.courses.length, 1); assert.equal(full.courses[0].offerings.length, 2);
  assert.deepEqual(full.courses[0].offerings.map(o => o.offeringId), [offerings[0].id, extraCampus.id]);
  assert.deepEqual(rows, original);
  const reverse = await preview(mockRepository({ offerings: rows.toReversed() }).db, 101, custom());
  assert.deepEqual(result, reverse);
});

test('scope identity/evidence/visibility exclude altered or unrelated courses, not pending intake', async () => {
  const valid = computing()[0];
  for (const mutate of [r => { r.programme.name += ' changed'; }, r => { r.programme.officialCode = 'FAKE'; },
    r => { r.programmeId++; }, r => { r.programme.status = 'INACTIVE'; }, r => { r.verificationStatus = 'ARCHIVED'; },
    r => { r.programme.catalogueMetadata.studentVisibility = { state: 'HIDDEN' }; },
    r => { r.source.url = 'https://example.com/fiction.pdf'; }, r => { r.programme.university.universityCode = 'OTHER'; },
    r => { r.campus = null; }, r => { r.requirements = []; }, r => { r.programme.level = 'FOUNDATION'; }]) {
    const row = structuredClone(valid); mutate(row);
    const result = await preview(mockRepository({ offerings: [row] }).db, 101, custom());
    assert.equal(result.courses.length, 0);
  }
  const other = mockOffering(mappedRecords('ACCOUNTING')[0]);
  const result = await preview(mockRepository({ offerings: [valid, other] }).db, 101, custom());
  assert.equal(result.courses.length, 1);
  assert.equal(result.courses[0].offerings[0].verificationStatus, 'PENDING_VERIFICATION');
});

test('zero/one/two valid courses remain unpadded; explicit diploma destination only', async () => {
  for (const n of [0, 1, 2]) {
    const result = await preview(mockRepository({ offerings: computing().slice(0, n) }).db, 101, custom());
    assert.equal(result.courses.length, n); assert.equal(result.status, n ? 'READY' : 'NO_COURSES');
  }
  const diploma = mockOffering(mappedRecords('ENGINEERING', 'DIPLOMA')[0], 99001, 'DIPLOMA');
  const { db } = mockRepository({ offerings: [diploma] });
  assert.equal((await preview(db, 101, custom('ENGINEERING'))).courses.length, 0);
  const result = await preview(db, 101, custom('ENGINEERING', { targetQualificationLevel: 'DIPLOMA' }));
  assert.equal(result.courses[0].programmeId, diploma.programmeId);
});

test('grades are factual and separate; missing/invalid/custom grades do not invent academic suitability', async () => {
  const offerings = computing();
  const empty = await preview(mockRepository({ grades: [], offerings }).db, 101, custom());
  assert.equal(empty.academicEvidence.status, 'NO_RESULTS'); assert.equal(empty.courses.length, 3);
  const weak = await preview(mockRepository({ grades: mockGrades(101, 'F'), offerings }).db, 101, custom());
  const strong = await preview(mockRepository({ grades: mockGrades(101, 'A+'), offerings }).db, 101, custom());
  assert.deepEqual(weak.courses, strong.courses); assert.deepEqual(empty.courses, strong.courses);
  assert.equal(weak.academicEvidence.results[0].grade, 'F');
  const invalid = await preview(mockRepository({ grades: mockGrades(101, '?') }).db, 101, custom());
  assert.equal(invalid.academicEvidence.results[0].grade, null); assert.equal(invalid.academicEvidence.status, 'INCOMPLETE_EVIDENCE');
  const customGrade = mockGrades(); customGrade[0].subject = { id: 1, code: 'CUST_123', name: 'Custom subject' };
  assert.equal((await preview(mockRepository({ grades: customGrade }).db, 101, custom())).academicEvidence.results[0].subjectCode, 'CUST_123');
  function check(value) {
    if (!value || typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      assert.ok(!['score', 'suitabilityScore', 'matchPercentage', 'confidence', 'probability'].includes(key), key);
      if (key === 'readinessCategory' || key === 'currentEligible') assert.equal(item, null);
      if (key === 'eligibilityStatus') assert.equal(item, 'FUTURE_ELIGIBILITY_NOT_YET_DETERMINED');
      check(item);
    }
  }
  check(weak); assert.equal(weak.displayOrder.academicRanking, false);
});

test('compound requirements and alternative routes are preserved without flattening or eligibility evaluation', async () => {
  const row = computing()[0], { db } = mockRepository({ offerings: [row] });
  const result = await preview(db, 101, custom());
  const offering = result.courses[0].offerings[0];
  assert.deepEqual(offering.requirements, row.requirements);
  assert.deepEqual(offering.requirements.map(r => r.qualificationRoute), ['SPM', 'DIPLOMA']);
  assert.equal(offering.requirements[0].conditions.rules.children[1].type, 'AT_LEAST');
  assert.equal(offering.factEvidence.campus.status, 'REFERENCE_NOT_FULLY_VERIFIED');
  assert.ok(offering.missingEvidence.includes('REQUIREMENTS_NOT_FULLY_VERIFIED'));
  row.programme.catalogueMetadata.offeringDetails = { [row.identityKey]: { campus: { value: 'Reviewed fixture campus', provenance: { status: 'VERIFIED', sourceUrl: row.source.url } } } };
  const verified = await preview(mockRepository({ offerings: [row] }).db, 101, custom());
  assert.equal(verified.courses[0].offerings[0].factEvidence.campus.status, 'VERIFIED_REFERENCE');
});

test('ASSESSMENT and CUSTOM share exactly the same course fallback for identical field/grades', async () => {
  const { db } = mockRepository({ offerings: computing() });
  const a = await preview(db, 101, { mode: 'ASSESSMENT' }), b = await preview(db, 101, custom());
  assert.deepEqual(a.courses, b.courses); assert.deepEqual(a.academicEvidence, b.academicEvidence);
});

test('feature flag is opt-in with exact true only', () => {
  for (const value of [undefined, '', 'false', '1', 'TRUE', 'yes']) assert.equal(coursePreviewEnabled({ COURSE_RECOMMENDATION_PREVIEW_ENABLED: value }), false);
  assert.equal(coursePreviewEnabled({ COURSE_RECOMMENDATION_PREVIEW_ENABLED: 'true' }), true);
});

test('offering identities isolate campus, mode, session, duration and compound rules', async () => {
  const rows = mockContrastingOfferings(), before = structuredClone(rows);
  const result = await preview(mockRepository({ offerings: rows }).db, 101, custom());
  const [a, b] = result.courses[0].offerings;
  for (const [actual, row, duration] of [[a, rows[0], '2 years'], [b, rows[1], '7 years']]) {
    assert.equal(actual.offeringId, row.id); assert.equal(actual.facts.campus, row.campus);
    assert.equal(actual.facts.studyMode, row.studyMode); assert.equal(actual.academicSession, row.academicSession);
    assert.equal(actual.facts.duration, duration); assert.deepEqual(actual.requirements, row.requirements);
    assert.ok(actual.requirements.every(r => r.offeringId === actual.offeringId));
  }
  assert.equal(result.courses[0].programmeReference.scope, 'PROGRAMME_NOT_OFFERING');
  assert.deepEqual(rows, before);
});

test('missing offering duration never borrows another campus or a programme-level value', async () => {
 for (const absent of [undefined, null, { value: null }]) {
  const rows = mockContrastingOfferings();
  const facts = rows[0].programme.catalogueMetadata.offeringDetails[rows[0].identityKey];
  if (absent === undefined) delete facts.duration;
  else facts.duration = absent;
  const result = await preview(mockRepository({ offerings: rows }).db, 101, custom());
  const first = result.courses[0].offerings.find(o => o.offeringId === rows[0].id);
  if (absent === undefined) {
    assert.equal(first.facts.duration, null);
    assert.equal(first.factEvidence.duration.status, 'MISSING');
  } else {
    // Preserve the existing catalogue visibility gate: explicitly null
    // duration makes this offering incomplete, even with a programme default.
    assert.equal(first, undefined);
    assert.equal(result.unavailable.incompleteOfferingCount, 1);
  }
  assert.equal(result.courses[0].offerings.find(o => o.offeringId === rows[1].id).facts.duration, '7 years');
  assert.match(result.courses[0].programmeReference.duration, /99 years/);
 }
});

test('documented mock response is reproducible and is not read from MySQL', async () => {
  const { db } = mockRepository({ offerings: [mockOffering(mappedRecords('COMPUTING').find(p => p.officialCode))] });
  const actual = { preview: await preview(db, 101, custom()) };
  const sample = JSON.parse(fs.readFileSync(new URL('../../docs/course-recommendation-phase1/sample-preview.mock.json', import.meta.url), 'utf8'));
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), sample);
});

async function httpFixture(t, enabled) {
  const { db, calls } = mockRepository({ grades: [...mockGrades(), ...mockGrades(202, 'A+')], offerings: computing() });
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edupath-course-preview-test-'));
  const secret = 'synthetic-test-secret-not-a-production-credential';
  const server = createApp(db, { jwtSecret: secret, uploadsDir, courseRecommendationPreviewEnabled: enabled }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    // This directory is created exclusively by this test and contains no uploads.
    fs.rmdirSync(uploadsDir);
  });
  const request = (userId, body = custom(), extra = {}) => fetch(`http://127.0.0.1:${server.address().port}/api/student/course-recommendations/${extra.endpoint || 'preview'}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(userId ? { Authorization: 'Bearer ' + mockSession(userId, secret) } : {}) }, body: JSON.stringify(body), ...extra
  });
  return { request, calls };
}

test('real Express/JWT boundary enforces auth, role, ownership, strict body, no-store and zero writes', async t => {
  const { request, calls } = await httpFixture(t, true);
  assert.equal((await request(null)).status, 401);
  assert.equal((await request(303)).status, 403);
  assert.equal((await request(999)).status, 401);
  assert.equal((await request(101, custom('COMPUTING', { userId: 202 }))).status, 422);
  const a = await request(101), b = await request(202);
  assert.equal(a.status, 200); assert.equal(a.headers.get('cache-control'), 'private, no-store');
  assert.equal((await a.json()).preview.academicEvidence.results[0].grade, 'B');
  assert.equal((await b.json()).preview.academicEvidence.results[0].grade, 'A+');
  assert.equal((await request(101, { mode: 'ASSESSMENT', selectedField: 'ICT' })).status, 422);
  assert.ok(calls.every(([name]) => ['user', 'academics', 'offerings', 'assessment'].includes(name)));
});

test('disabled route returns 404 after auth and makes no academic/catalogue/assessment reads', async t => {
  const { request, calls } = await httpFixture(t, false);
  assert.equal((await request(null)).status, 401);
  const result = await request(101); assert.equal(result.status, 404);
  assert.equal((await result.json()).code, 'COURSE_PREVIEW_DISABLED');
  assert.ok(calls.every(([name]) => name === 'user'));
});

test('unified student planning stays available without legacy preview or AI permission', async t => {
  for (const enabled of [false, true]) {
    const { request } = await httpFixture(t, enabled);
    const generate = id => request(id, {format:'unified-v1', request:custom()}, {endpoint:'generate'});
    assert.equal((await generate(null)).status, 401);
    assert.equal((await generate(303)).status, 403);
    for (const [id, grade] of [[101, 'B'], [202, 'A+']]) {
      const response = await generate(id);
      assert.equal(response.status, 200);
      const {snapshot} = await response.json();
      assert.equal(snapshot.recommendationBasis, 'REFERENCE_ONLY');
      assert.equal(snapshot.academicEvidence.results[0].grade, grade);
      assert.ok(snapshot.degrees.length);
    }
  }
});

test('capability discovery uses the same flag and existing student auth, without evidence reads', async t => {
  for (const enabled of [false, true]) {
    const { request, calls } = await httpFixture(t, enabled);
    const options = { endpoint: 'capabilities', method: 'GET', body: undefined };
    assert.equal((await request(null, null, options)).status, 401);
    assert.equal((await request(303, null, options)).status, 403);
    const response = await request(101, null, options);
    assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await response.json(), { enabled });
    assert.ok(calls.every(([name]) => name === 'user'));
  }
});
