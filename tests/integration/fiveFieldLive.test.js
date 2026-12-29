// Opt-in, real MySQL catalogue reads only. No real student reads or database writes.
import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { once } from 'node:events';
import { mkdtempSync, rmdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fieldSession as mockSession } from '../fixtures/session.js';
import { createApp } from '../../server/index.js';
import { fiveFieldFixture, fields, modelFlags } from '../fixtures/fiveFieldIntegration.js';
import { mockAttempt } from '../fixtures/courseRecommendation.js';

test('live catalogue: Prisma Date evidence -> authenticated preview -> real model, both workflows/five fields', {
  skip: process.env.RUN_EDUPATH_LIVE_CATALOGUE_TESTS !== 'true', timeout: 120000
}, async t => {
  t.after(modelFlags()); const prisma = new PrismaClient(); t.after(() => prisma.$disconnect());
  const f = fiveFieldFixture(), reads = [], activityOwners = [], db = {
    user: f.db.user, academicResult: f.db.academicResult, assessmentAttempt: f.db.assessmentAttempt,
    // The synthetic student does not exist in the live database. Keep the
    // reminder hook's owner check entirely in memory, never lock a live row.
    $transaction: async operation => operation({
      $queryRaw: async (_sql, ownerId) => { activityOwners.push(ownerId); return []; }
    }),
    programmeOffering: { findMany: async args => { reads.push('programmeOffering.findMany'); return prisma.programmeOffering.findMany(args); } }
  };
  const secret = 'synthetic-live-catalogue-check-only', dir = mkdtempSync(join(tmpdir(), 'edupath-live-pilot-'));
  const server = createApp(db, { jwtSecret: secret, uploadsDir: dir, courseRecommendationPreviewEnabled: true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise(r => server.close(r)); rmdirSync(dir); });
  const base = `http://127.0.0.1:${server.address().port}/api/student/course-recommendations/`;
  const post = async (path, body) => {
    const res = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json',
      Authorization: 'Bearer ' + mockSession(101, secret) }, body: JSON.stringify(body) });
    assert.equal(res.status, 200); return res.json();
  };
  const observations = [];
  for (const field of fields) {
    f.attempts[0] = mockAttempt(field);
    for (const mode of ['CUSTOM', 'ASSESSMENT']) {
      const request = { mode, experimentalRanking: true, ...(mode === 'CUSTOM' ? { selectedField: field } : {}) };
      const { preview: p } = await post('preview', request);
      assert.equal(p.selection.field, field); assert.equal(p.ranking.modelInvoked, true);
      assert.equal(p.ranking.modelVersion, 'five-field-v1');
      assert.equal(p.courses.length, ['ICT', 'ACCOUNTING'].includes(field) ? 2 : 3);
      observations.push({ field, mode, modelSha256: p.ranking.modelSha256,
        candidates: p.availableCourseCount, predictions: p.courses.map(c => ({ programmeId: c.programmeId,
          offeringId: c.experimental.recommendedOfferingId, label: c.experimental.label, rank: c.experimental.modelTierRank })) });
      if (mode === 'CUSTOM') {
        const c = p.courses[0], offeringId = c.experimental.recommendedOfferingId;
        const { snapshot } = await post('generate', { request, programmeId: c.programmeId, offeringId, revision: p.revision });
        assert.equal(snapshot.programme.programmeId, c.programmeId); assert.equal(snapshot.offering.offeringId, offeringId);
        assert.equal(snapshot.experimentalRanking.selectedOfferingHasPrediction, true);
      }
    }
  }
  assert.ok(reads.length > 0);
  assert.deepEqual(activityOwners, fields.map(()=>101), 'Only generation checks the synthetic reminder owner');
  writeFileSync('docs/course-recommendation-phase4e/live-predictions.json', JSON.stringify({
    testedAt: new Date().toISOString(), status: 'PASS', catalogue: 'LIVE_PRISMA_MYSQL',
    studentEvidence: 'SYNTHETIC_FIXTURE_NOT_ACTUAL_STUDENT', databaseMutations: 0,
    actualStudentQueries: 0, model: 'five-field-v1', generatedWithoutSaving: 5,
    readOperations: reads.length, observations
  }, null, 2) + '\n');
});
