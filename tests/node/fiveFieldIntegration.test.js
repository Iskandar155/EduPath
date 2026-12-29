import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fieldSession as mockSession } from '../fixtures/session.js';
import { createApp } from '../../server/index.js';
import { previewCourseRecommendations as preview } from '../../server/courseRecommendation.js';
import { generateCourseRoadmap, saveCourseRoadmap } from '../../server/courseRoadmap.js';
import { writeCourseRoadmapReport } from '../../server/roadmapReport.js';
import { academicFreshness } from '../../server/academicResults.js';
import { rankCourseOptions, invokeCourseModel, courseRankingEnabled } from '../../server/courseRanking.js';
import { fiveFieldConfiguration, fiveFieldFingerprint } from '../../server/fiveFieldCourseModel.js';
import { fiveFieldFixture, visibleCourses, pilotSource, fields, modelFlags } from '../fixtures/fiveFieldIntegration.js';
import { mockAttempt } from '../fixtures/courseRecommendation.js';
const request = field => ({ mode: 'CUSTOM', selectedField: field, experimentalRanking: true });
const sig = r => r.courses.map(c => [c.programmeId, c.experimental.label, c.experimental.modelTierRank]);

test('Prisma Date objects hash identically to frozen JSON; actual date changes still invalidate', () => {
  let dateCount = 0;
  for (const p of pilotSource.profiles) {
    const c = visibleCourses.find(c => c.programmeId === p.recordedFacts.programmeId);
    const restored = JSON.parse(JSON.stringify(c), (_key, value) => {
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
        dateCount++; return new Date(value);
      }
      return value;
    });
    const o = restored.offerings.find(o => o.offeringId === p.recordedFacts.offeringId);
    assert.equal(fiveFieldFingerprint(restored, o), p.recordedFacts.catalogueSnapshotHash);
  }
  assert.ok(dateCount > 0, 'Exercise real timestamp fields in the recorded catalogue');
  const c = { programmeId: 1 }, o = { offeringId: 2, verifiedAt: new Date('2026-12-01T00:00:00.000Z') };
  const before = fiveFieldFingerprint(c, o); o.verifiedAt.setUTCDate(2);
  assert.notEqual(fiveFieldFingerprint(c, o), before);
});

test('course-anchored freshness reads subjectCode without modifying historical snapshots', () => {
  const record = { decisionTrace: { inputSnapshot: { academicResults: [{ subjectCode: 'MATH', grade: 'B' }] } } };
  const before = JSON.stringify(record), rows = [{ subject: { code: 'MATH' }, grade: 'B' }];
  assert.equal(academicFreshness(record, rows).recommendationNeedsRegeneration, false);
  rows[0].grade = 'A'; assert.equal(academicFreshness(record, rows).recommendationNeedsRegeneration, true);
  assert.equal(JSON.stringify(record), before);
  for (const old of [{ code: 'MATH', grade: 'A' }, { subject: { code: 'MATH' }, grade: 'A' }]) {
    assert.equal(academicFreshness({ decisionTrace: { inputSnapshot: { academicResults: [old] } } }, rows).recommendationNeedsRegeneration, false);
  }
});

test('five-field: actual authenticated Express -> Python model for both workflows and all five fields', { timeout: 120000 }, async t => {
  t.after(modelFlags()); const f = fiveFieldFixture();
  const dir = mkdtempSync(join(tmpdir(), 'edupath-five-field-')), secret = 'synthetic-local-integration-only';
  const server = createApp(f.db, { jwtSecret: secret, uploadsDir: dir, courseRecommendationPreviewEnabled: true }).listen(0, '127.0.0.1');
  await once(server, 'listening'); t.after(async () => { await new Promise(r => server.close(r)); rmdirSync(dir); });
  const post = (body, owner = 101) => fetch(`http://127.0.0.1:${server.address().port}/api/student/course-recommendations/preview`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(owner ? { Authorization: 'Bearer ' + mockSession(owner, secret) } : {}) }, body: JSON.stringify(body) });
  assert.equal((await post(request('COMPUTING'), null)).status, 401);
  assert.equal((await post(request('COMPUTING'), 303)).status, 403);
  assert.equal((await post({ ...request('COMPUTING'), userId: 202 })).status, 422);
  assert.equal((await post({ ...request('COMPUTING'), grades: { MATH: 'A+' } })).status, 422);
  for (const field of fields) {
    f.attempts[0] = mockAttempt(field);
    for (const mode of ['CUSTOM', 'ASSESSMENT']) {
      const res = await post(mode === 'CUSTOM' ? request(field) : { mode, experimentalRanking: true });
      assert.equal(res.status, 200); assert.match(res.headers.get('cache-control'), /no-store/);
      const p = (await res.json()).preview;
      assert.equal(p.selection.field, field); assert.equal(p.ranking.modelVersion, 'five-field-v1'); assert.equal(p.ranking.modelInvoked, true);
      assert.equal(p.courses.length, ['ICT', 'ACCOUNTING'].includes(field) ? 2 : 3);
      for (const c of p.courses) {
        const facts = pilotSource.profiles.find(x => x.recordedFacts.programmeId === c.programmeId).recordedFacts;
        assert.equal(c.experimental.recommendedOfferingId, facts.offeringId); assert.equal(c.field, field); assert.equal(c.currentEligible, null);
        assert.deepEqual(c.offerings, visibleCourses.find(x => x.programmeId === c.programmeId).offerings);
      }
      if (['ICT', 'ACCOUNTING', 'ENGINEERING'].includes(field)) assert.equal(new Set(p.courses.map(c => c.experimental.modelTierRank)).size, 1);
      assert.equal(p.courses.length + p.browseCourses.length, p.availableCourseCount);
      assert.equal(JSON.stringify(p).includes('modelLeafFractions'), false);
    }
  }
  const other = (await (await post(request('COMPUTING'), 202)).json()).preview;
  assert.equal(other.courses.length, 0); assert.equal(other.academicEvidence.results.length, 0);
  assert.ok(f.calls.every(([name]) => ['user', 'academics', 'assessment', 'offerings'].includes(name)));
});

test('five-field: Computing and Business grades alter genuine predictions/ranks; weak grades never reject', { timeout: 60000 }, async t => {
  t.after(modelFlags()); const f = fiveFieldFixture();
  for (const field of ['COMPUTING', 'BUSINESS_STUDIES']) {
    f.setGrades(['A', 'E', 'C', 'C', 'B']); const a = await preview(f.db, 101, request(field));
    f.setGrades(field === 'COMPUTING' ? ['C', 'A', 'C', 'C', 'B'] : ['C', 'C', 'A', 'A', 'B']);
    const b = await preview(f.db, 101, request(field)); assert.notDeepEqual(sig(a), sig(b), field);
    assert.notDeepEqual(a.courses.map(c => [c.programmeId, c.experimental.modelTierRank]), b.courses.map(c => [c.programmeId, c.experimental.modelTierRank]), field + ' ranks');
    f.setGrades(['F', 'F', 'F', 'F', 'F']); const weak = await preview(f.db, 101, request(field));
    assert.equal(weak.courses.length, 3); assert.ok(weak.courses.every(c => c.experimental.label === 'PREPARATION_PRIORITY'));
  }
});

test('five-field: exact sorted-key fingerprints, changed campus facts abstain, other campuses unranked', { timeout: 30000 }, async t => {
  t.after(modelFlags());
  for (const p of pilotSource.profiles) {
    const c = visibleCourses.find(c => c.programmeId === p.recordedFacts.programmeId);
    assert.equal(fiveFieldFingerprint(c, c.offerings.find(o => o.offeringId === p.recordedFacts.offeringId)), p.recordedFacts.catalogueSnapshotHash);
  }
  const c = structuredClone(visibleCourses.find(c => c.programmeId === 167));
  const extra = structuredClone(c.offerings.find(o => o.offeringId === 1822)); extra.offeringId = 999999; c.offerings.push(extra);
  const evidence = { results: ['MATH', 'SCI', 'BI', 'BM', 'HIST'].map(subjectCode => ({ subjectCode, grade: 'B' })) };
  const original = structuredClone(c), p = await rankCourseOptions([c], evidence);
  assert.equal(p.courses[0].experimental.recommendedOfferingId, 1822); assert.deepEqual(c, original);
  c.offerings.find(o => o.offeringId === 1822).facts.campus = 'Changed evidence';
  assert.equal((await rankCourseOptions([c], evidence)).courses.length, 0);
  const config = await fiveFieldConfiguration(invokeCourseModel), m = config.registry.mappings[0];
  await assert.rejects(config.invoke([{ key: m.key, fingerprint: 'changed', grades: { MATH: 'A', SCI: 'A', BI: 'A', BM: 'A', HIST: 'A' } }]));
});

test('five-field: missing/duplicate grades, assessment ties, diploma and flags fail safely', { timeout: 30000 }, async t => {
  t.after(modelFlags()); const f = fiveFieldFixture();
  f.setGrades([null, 'A', 'A', 'A', 'A']); assert.equal((await preview(f.db, 101, request('BUSINESS_STUDIES'))).courses.length, 0);
  f.setGrades(['A', 'A', 'A', 'A', 'A']); f.grades.push({ ...f.grades[0], id: 777 });
  assert.equal((await preview(f.db, 101, request('COMPUTING'))).courses.length, 0); f.grades.pop();
  f.attempts[0] = mockAttempt('COMPUTING', ['ICT']);
  assert.equal((await preview(f.db, 101, { mode: 'ASSESSMENT', experimentalRanking: true })).status, 'NEEDS_FIELD_SELECTION');
  assert.equal((await preview(f.db, 101, { mode: 'ASSESSMENT', selectedField: 'ICT', experimentalRanking: true })).selection.field, 'ICT');
  await assert.rejects(preview(f.db, 101, { mode: 'ASSESSMENT', selectedField: 'ACCOUNTING', experimentalRanking: true }));
  f.attempts.length = 0;
  assert.equal((await preview(f.db, 101, request('ICT'))).courses.length, 2);
  const diploma = await preview(f.db, 101, { ...request('COMPUTING'), targetQualificationLevel: 'DIPLOMA' });
  assert.equal(diploma.courses.length, 0); assert.ok(diploma.browseCourses.length > 0);
  const normal = await preview(f.db, 101, { mode: 'CUSTOM', selectedField: 'COMPUTING' }); assert.equal(normal.ranking, undefined);
  process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED = 'false';
  await assert.rejects(preview(f.db, 101, request('ICT')), { code: 'COURSE_PREVIEW_ML_DISABLED' });
  assert.equal(courseRankingEnabled({ COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED: 'true', COURSE_RECOMMENDATION_MODEL: 'invalid' }), false);
});

test('five-field: Generate/Save history, concurrent retries, PDF identity, stale evidence and rollback', { timeout: 60000 }, async t => {
  t.after(modelFlags()); const f = fiveFieldFixture(), saved = [];
  const db = { academicResult: f.db.academicResult, assessmentAttempt: f.db.assessmentAttempt, programmeOffering: f.db.programmeOffering,
    $queryRaw: async () => [{ id: 101 }], recommendation: {
      findFirst: async ({ where }) => saved.find(r => r.userId === where.userId && r.decisionTrace.courseSaveKey === where.decisionTrace.equals),
      create: async ({ data }) => { const r = { id: saved.length + 1, ...structuredClone(data) }; saved.push(r); return r; } } };
  let queue = Promise.resolve(); db.$transaction = fn => { const r = queue.then(() => fn(db)); queue = r.catch(() => {}); return r; };
  const req = request('BUSINESS_STUDIES'), p = await preview(db, 101, req), c = p.courses[0];
  const input = { request: req, programmeId: c.programmeId, offeringId: c.experimental.recommendedOfferingId, revision: p.revision };
  const snapshot = await generateCourseRoadmap(db, 101, input);
  assert.equal(snapshot.experimentalRanking.selectedOfferingHasPrediction, true);
  const alternate = c.offerings.find(o => o.offeringId !== input.offeringId);
  assert.ok(alternate, 'Real pilot programme has another catalogue offering');
  const explored = await generateCourseRoadmap(db, 101, { ...input, offeringId: alternate.offeringId });
  assert.equal(explored.experimentalRanking.selectedOfferingHasPrediction, false);
  assert.equal(explored.offering.offeringId, alternate.offeringId);
  assert.deepEqual(explored.offering.requirements, alternate.requirements);
  const [a, b] = await Promise.all([saveCourseRoadmap(db, 101, { ...input, revision: snapshot.revision }), saveCourseRoadmap(db, 101, { ...input, revision: snapshot.revision })]);
  assert.equal(a.id, b.id); assert.equal(saved.length, 1); assert.equal(b.reused, true);
  const frozen = JSON.stringify(saved), lines = [], doc = { fontSize() { return this; }, text(v) { lines.push(v); return this; } };
  process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED = 'false'; writeCourseRoadmapReport(doc, saved[0].decisionTrace.courseRoadmap);
  assert.ok(lines.join('\n').includes('Offering ID: ' + input.offeringId)); assert.ok(lines.join('\n').includes(c.name));
  process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED = 'true'; f.setGrades(['F', 'F', 'F', 'F', 'F']);
  await assert.rejects(generateCourseRoadmap(db, 101, input), { status: 409 }); assert.equal(JSON.stringify(saved), frozen);
});
