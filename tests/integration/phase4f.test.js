// Opt-in local test. Every synthetic account/result/assessment/save is rolled
// back in one outer MySQL transaction. No seeds, deletes or real-account edits.
import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { randomUUID, createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { issueSession } from '../../server/authSecurity.js';
import { createServer as createViteServer } from 'vite';
import { createApp } from '../../server/index.js';
import { V2_FIELDS, V2_QUESTIONS } from '../../shared/assessmentV2.js';
import { modelFlags, pilotSource } from '../fixtures/fiveFieldIntegration.js';

test('Phase 4F: real browser/Express/Prisma/MySQL rollback-only assessment, ML, Save, history and PDF', {
  skip: process.env.RUN_EDUPATH_PHASE4F !== 'true', timeout: 360000
}, async t => {
  t.after(modelFlags());
  // This regression exercises the six-stage compatibility view. Current
  // student navigation and the automatic catalogue model are covered separately.
  const previousLegacy=process.env.EDUPATH_LEGACY_PREVIEW_RANKING;
  process.env.EDUPATH_LEGACY_PREVIEW_RANKING='true';
  t.after(()=>{
    if(previousLegacy===undefined)delete process.env.EDUPATH_LEGACY_PREVIEW_RANKING;
    else process.env.EDUPATH_LEGACY_PREVIEW_RANKING=previousLegacy;
  });
  const prisma = new PrismaClient(), rollback = new Error('EXPECTED_SYNTHETIC_ROLLBACK');
  const output = 'docs/phase4f'; mkdirSync(output, { recursive: true });
  const report = { fixture: 'SYNTHETIC_ACCOUNTS_MYSQL_ROLLBACK_ONLY', checks: [], durableCommitTested: false, independentConnectionConcurrencyTested: false };
  const fingerprint = async () => {
    const hash = createHash('sha256');
    for (const model of Prisma.dmmf.datamodel.models) {
      const key = model.name[0].toLowerCase() + model.name.slice(1);
      hash.update(JSON.stringify(await prisma[key].findMany({ orderBy: { [model.fields.find(field => field.isId).name]: 'asc' } })));
    }
    return hash.digest('hex'); // Never log records, hashes, identifiers or credentials.
  };
  let before, backend, web, vite, browser;
  try {
    // Refuse an old/wrong local catalogue before creating even rollback fixtures.
    const pilots = pilotSource.profiles.map(p => p.recordedFacts);
    assert.equal(await prisma.programmeOffering.count({ where: { OR: pilots.map(p => ({ id: p.offeringId, programmeId: p.programmeId })) } }), 13);
    before = await fingerprint();
    try {
      await prisma.$transaction(async tx => {
        // Nested application transactions share this rollback-only connection.
        // This verifies SQL persistence/idempotency, not cross-connection races.
        const db = new Proxy(tx, { get(target, key) {
          if (key === '$transaction') return operation => typeof operation === 'function' ? operation(db) : Promise.all(operation);
          const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
        } });
        const secret = randomUUID() + randomUUID(), password = randomUUID() + 'Aa1!';
        const users = [];
        for (const role of ['STUDENT', 'STUDENT', 'ADMIN']) users.push(await tx.user.create({ data: {
          name: 'Synthetic Phase 4F Student', email: `phase4f-${randomUUID()}@example.invalid`,
          password: await bcrypt.hash(password, 4), role,
          ...(role === 'STUDENT' ? { studentProfile: { create: { studentId: 'TEST-' + randomUUID().slice(0, 20), formClass: 'Form 3' } } } : {})
        }, include: { studentProfile: true } }));
        const [student, other, admin] = users;
        web = createServer();
        web.listen(0, '127.0.0.1'); await once(web, 'listening');
        const previousOrigin = process.env.CLIENT_ORIGIN;
        process.env.CLIENT_ORIGIN = 'http://127.0.0.1:' + web.address().port;
        try {
          backend = createApp(db, { jwtSecret: secret, courseRecommendationPreviewEnabled: true }).listen(0, '127.0.0.1');
          await once(backend, 'listening');
        } finally {
          if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
          else process.env.CLIENT_ORIGIN = previousOrigin;
        }
        const base = `http://127.0.0.1:${backend.address().port}/api`;
        let token;
        const request = async (path, body, expected = 200, auth = token) => {
          const res = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: {
            ...(auth ? { Authorization: 'Bearer ' + auth } : {}), 'Content-Type': 'application/json'
          }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
          const data = await res.json(); assert.equal(res.status, expected, `${path}: ${data.code || data.message || res.status}`); return data;
        };
        token = (await request('/auth/login', { email: student.email.toUpperCase(), password })).token;
        assert.ok(token);
        const otherToken = issueSession(other, secret), adminToken = issueSession(admin, secret);
        const prefix = '/student/course-recommendations/';
        await request(prefix + 'preview', { mode: 'CUSTOM', selectedField: 'COMPUTING' }, 401, 'invalid-jwt');
        await request(prefix + 'preview', { mode: 'CUSTOM', selectedField: 'COMPUTING' }, 403, adminToken);
        await request(prefix + 'preview', { mode: 'CUSTOM', selectedField: 'COMPUTING', userId: other.id }, 422);
        const academicSubjects = await tx.subject.findMany({ where: { code: { in: ['MATH', 'SCI', 'BI', 'BM', 'HIST'] } } });
        assert.equal(academicSubjects.length, 5);
        for (const s of academicSubjects) await tx.academicResult.create({ data: { userId: student.id, subjectId: s.id, grade: 'A' } });
        const allPredicted = new Set();
        for (const selectedField of V2_FIELDS) {
          const { preview } = await request(prefix + 'preview', { mode: 'CUSTOM', selectedField, experimentalRanking: true });
          assert.equal(preview.selection.field, selectedField); assert.equal(preview.ranking.modelInvoked, true);
          assert.equal(preview.courses.length, ['ICT', 'ACCOUNTING'].includes(selectedField) ? 2 : 3);
          for (const c of preview.courses) allPredicted.add(`${c.programmeId}/${c.experimental.recommendedOfferingId}`);
        }
        assert.deepEqual([...allPredicted].sort(), pilots.map(p => `${p.programmeId}/${p.offeringId}`).sort());
        assert.equal(await tx.assessmentAttempt.count({ where: { userId: student.id } }), 0);
        report.checks.push('CUSTOM without assessment; actual Python predictions for all 13 exact live pilot offerings; JWT/role/body authorization');

        const { chromium } = createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
        vite = await createViteServer({ define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') },
          server: { middlewareMode: true, hmr: { server: web }, proxy: { '/api': { target: base.replace('/api', '') } } }, appType: 'spa' });
        web.on('request', vite.middlewares);
        browser = await chromium.launch({ headless: true, channel: 'msedge' });
        const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); page.setDefaultTimeout(30000);
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(value => { sessionStorage.setItem('edupath-token', value); localStorage.setItem('edupath-assessment-language', 'en'); }, token);
        const origin = `http://127.0.0.1:${web.address().port}`;
        await page.goto(origin + '/student/career-assessment',{timeout:90000});
        const careerAlert=(await request('/student/reminders/unread')).recent
          .find(n=>n.reminder.systemType==='CAREER_ASSESSMENT');
        assert.ok(careerAlert);
        await page.getByRole('button', { name: 'Start Career Assessment', exact: true }).click();
        for (let i = 0; i < 15; i++) {
          await page.locator(`[data-v2-question="V2_Q${i + 1}"]`).waitFor();
          assert.equal(await page.getByRole('radio').count(), 5);
          const value = V2_QUESTIONS[i].field === 'COMPUTING' ? 5 : 2;
          const changed = page.waitForResponse(r => r.url().includes('/assessments/') && r.request().method() === 'PUT');
          await page.getByRole('radio').nth(value - 1).click(); assert.equal((await changed).status(), 200);
          await page.waitForFunction(() => !document.querySelector('input[type="radio"]')?.disabled);
          await page.getByRole('button', { name: i === 14 ? 'Review Answers' : 'Next', exact: true }).click();
        }
        await page.getByRole('button', { name: 'Submit Assessment', exact: true }).click();
        await page.getByRole('heading', { name: 'Your Top Career Interest', exact: true }).waitFor();
        assert.equal(await page.locator('[data-interest-field]').count(), 5);
        assert.ok(!(await request('/student/reminders/unread')).recent.some(n=>n.id===careerAlert.id));
        assert.ok((await request('/student/reminders')).reminders
          .some(r=>r.completedAt&&r.notification?.id===careerAlert.id));
        await page.reload(); await page.getByRole('heading', { name: 'Your Top Career Interest', exact: true }).waitFor();
        assert.doesNotMatch(await page.locator('body').innerText(), /\bV[12]\b/);
        const assessmentRequest = { mode: 'ASSESSMENT', experimentalRanking: true };
        let p = (await request(prefix + 'preview', assessmentRequest)).preview;
        assert.equal(p.selection.field, 'COMPUTING'); assert.equal(p.ranking.modelInvoked, true);
        await tx.academicResult.updateMany({ where: { userId: student.id }, data: { grade: 'F' } });
        assert.equal((await request(prefix + 'preview', assessmentRequest)).preview.selection.field, 'COMPUTING');
        await tx.academicResult.updateMany({ where: { userId: student.id }, data: { grade: 'A' } });
        report.checks.push('Browser submits all 15 questions; five results; completed page refresh; academic grades do not override interest');

        // Use the real student UI to select Data Engineering and its exact campus.
        await page.goto(origin + '/student/course-preview?mode=ASSESSMENT');
        await page.getByRole('heading', { name: 'Experimental recommendations (3/3)', exact: true }).waitFor();
        assert.equal(await page.getByRole('checkbox', { name: /Try experimental/ }).count(),0);
        const card = page.locator('.cp-card').filter({ hasText: 'UT6481002' }).first();
        await card.getByRole('button', { name: 'Select this suggested offering', exact: true }).click();
        const generated = page.waitForResponse(r => r.url().endsWith('/generate'));
        await page.getByRole('button', { name: 'Generate Roadmap', exact: true }).click();
        const snapshot = (await (await generated).json()).snapshot;
        assert.equal(snapshot.programme.programmeId, 414); assert.equal(snapshot.offering.offeringId, 376);
        assert.equal(await page.locator('.journey-stage').count(), 6);
        for (const language of ['Bahasa Melayu', 'English']) {
          await page.getByRole('button', { name: language, exact: true }).click();
          for (const width of [390, 768, 1440]) {
            await page.setViewportSize({ width, height: 1000 });
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
          }
        }
        await page.screenshot({ path: output + '/live-roadmap.png', fullPage: true });
        const saving = page.waitForResponse(r => r.url().endsWith('/save'));
        await page.getByRole('button', { name: 'Save Roadmap', exact: true }).click();
        const saveResponse = await saving; assert.equal(saveResponse.status(), 201); const saved = await saveResponse.json();
        const saveBody = { request: assessmentRequest, programmeId: 414, offeringId: 376, revision: snapshot.revision };
        const retry = await request(prefix + 'save', saveBody); assert.equal(retry.id, saved.id); assert.equal(retry.reused, true);
        const stored = await tx.recommendation.findUnique({ where: { id: saved.id } });
        assert.deepEqual(stored.decisionTrace.courseRoadmap, snapshot);
        assert.equal(await tx.recommendation.count({ where: { userId: student.id } }), 1);
        await request('/student/recommendations/' + saved.id, undefined, 404, otherToken);
        await request('/student/recommendations/' + saved.id + '/download', undefined, 404, otherToken);
        await page.getByRole('link', { name: 'View history', exact: true }).click();
        const downloadEvent = page.waitForEvent('download'); await page.getByRole('button', { name: 'PDF', exact: true }).click();
        const download = await downloadEvent; await download.saveAs(output + '/course-roadmap.pdf'); assert.equal(await download.failure(), null);
        await page.goto(origin + '/student/history');
        await page.getByRole('link', { name: 'View Roadmap', exact: true }).click();
        await page.locator('.journey-stage').first().waitFor(); assert.equal(await page.locator('.journey-stage').count(), 6);
        await page.reload(); await page.locator('.journey-stage').first().waitFor();
        const frozen = JSON.stringify(stored.decisionTrace);
        p = (await request(prefix + 'preview', { mode: 'CUSTOM', selectedField: 'COMPUTING' })).preview;
        const input = { request: { mode: 'CUSTOM', selectedField: 'COMPUTING' }, programmeId: 414, offeringId: 376, revision: p.revision };
        // The course may be in browse options rather than the reference Top 3;
        // stale checks use a course returned in this exact reference preview.
        input.programmeId = p.courses[0].programmeId; input.offeringId = p.courses[0].offerings[0].offeringId;
        const unsaved = (await request(prefix + 'generate', input)).snapshot;
        await tx.academicResult.updateMany({ where: { userId: student.id }, data: { grade: 'C' } });
        await request(prefix + 'generate', input, 409);
        await request(prefix + 'save', { ...input, revision: unsaved.revision }, 409);
        assert.equal(JSON.stringify((await tx.recommendation.findUnique({ where: { id: saved.id } })).decisionTrace), frozen);
        report.checks.push('Six-stage EN/BM browser at 390/768/1440; real SQL Save and retry idempotency; history refresh; downloaded PDF; ownership; stale grade rejection; frozen history');
        // A new genuine assessment with tied answers, still on synthetic owner.
        let attempt = (await request('/student/assessments', {}, 201)).attempt;
        const answers = Object.fromEntries(V2_QUESTIONS.map(q => [q.id, ['COMPUTING', 'ICT'].includes(q.field) ? 5 : 1]));
        const updated = await fetch(base + '/student/assessments/' + attempt.id, { method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ answers, position: 15, revision: attempt.revision }) });
        assert.equal(updated.status, 200); attempt = (await updated.json()).attempt;
        await request('/student/assessments/' + attempt.id + '/submit', { revision: attempt.revision });
        assert.equal((await request(prefix + 'preview', assessmentRequest)).preview.status, 'NEEDS_FIELD_SELECTION');
        assert.equal((await request(prefix + 'preview', { ...assessmentRequest, selectedField: 'ICT' })).preview.selection.field, 'ICT');
        await request(prefix + 'preview', { ...assessmentRequest, selectedField: 'ACCOUNTING' }, 422);
        process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED = 'false';
        assert.deepEqual((await request('/student/recommendations/' + saved.id)).recommendation.decisionTrace.courseRoadmap, snapshot);
        const pdf = await fetch(base + '/student/recommendations/' + saved.id + '/download', { headers: { Authorization: 'Bearer ' + token } });
        assert.equal(pdf.status, 200); assert.match(pdf.headers.get('content-type'), /application\/pdf/);
        // Legacy saved-format fixture exercises the pre-course PDF branch.
        const legacy = await tx.recommendation.create({ data: { userId: student.id, matchPercentage: 0, academicPerformance: 'Synthetic historical fixture', interestAreas: [], careers: [], decisionTrace: { catalogueSnapshot: { programme: { name: 'Synthetic legacy course', university: { name: 'Synthetic university' } } } } } });
        const oldPdf = await fetch(base + '/student/recommendations/' + legacy.id + '/download', { headers: { Authorization: 'Bearer ' + token } });
        assert.equal(oldPdf.status, 200); writeFileSync(output + '/legacy-roadmap.pdf', Buffer.from(await oldPdf.arrayBuffer()));
        report.checks.push('Explicit equal-score choice; rejected non-top field; saved history/PDF with ML off; synthetic legacy PDF compatibility');
        assert.deepEqual(errors, []);
        throw rollback;
      }, { timeout: 330000, maxWait: 10000 });
    } catch (e) { if (e !== rollback) throw e; }
    report.status = 'PASS';
  } catch (error) {
    report.status = 'FAIL';
    throw error;
  } finally {
    if (browser) await browser.close(); if (vite) await vite.close();
    if (web) await new Promise(r => web.close(r)); if (backend) await new Promise(r => backend.close(r));
    if (before) report.databaseRecordsUnchanged = (await fingerprint()) === before;
    await prisma.$disconnect();
    writeFileSync(output + '/integration-results.json', JSON.stringify(report, null, 2) + '\n');
    if (before) assert.equal(report.databaseRecordsUnchanged, true, 'Database fingerprint differs; investigate concurrent writes.');
  }
});
