// Real browser -> real Express/JWT routes -> Python/sklearn. No mocked preview API.
// Accounts/academic rows/assessment and saves are in-memory fixtures; catalogue is frozen real data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtempSync, rmdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { fieldSession as mockSession } from '../fixtures/session.js';
import { createServer as createViteServer } from 'vite';
import { createApp } from '../../server/index.js';
import { fiveFieldFixture, fields, modelFlags } from '../fixtures/fiveFieldIntegration.js';
import { mockAttempt } from '../fixtures/courseRecommendation.js';

test('Phase 4E website: real ML HTTP, five fields, ties, grade changes, exact selection, six stages, responsive and rollback', { timeout: 240000 }, async t => {
  t.after(modelFlags());
  const previous=process.env;
  process.env={...previous,COURSE_RECOMMENDATION_PREVIEW_ENABLED:'true',
    COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED:'true',COURSE_RECOMMENDATION_CATALOGUE_VERSION:'v2'};
  t.after(()=>{process.env=previous;});
  const { chromium } = createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
  const f = fiveFieldFixture(), saved = [], secret = 'synthetic-browser-test-only', dir = mkdtempSync(join(tmpdir(), 'edupath-4e-browser-'));
  // The roadmap header reads the owner's dashboard before generation.
  const db = { user: {
    ...f.db.user,
    async findUniqueOrThrow(args) {
      const user = await f.db.user.findUnique(args);
      if (!user) throw Error('Unknown synthetic user');
      return user;
    }
  }, programmeOffering: f.db.programmeOffering,
    academicResult: { ...f.db.academicResult, count: async ({where}) => f.grades.filter(g => g.userId === where.userId).length },
    assessmentAttempt: { ...f.db.assessmentAttempt, findMany: async ({where}) => f.attempts.filter(a => a.userId === where.userId) },
    favorite: {count: async () => 0},
    reminder:{findMany:async()=>[]},reminderNotification:{count:async()=>0,findMany:async()=>[]},
    // No persisted student activity in this isolated ranking fixture.
    $queryRaw: async sql => sql[0].includes('SELECT id FROM User')&&sql.join('').includes('status=')?[]:[{ id: 101 }], recommendation: {
      count: async ({where}) => saved.filter(r => r.userId === where.userId).length,
      findMany: async ({where}) => saved.filter(r => where.AND
        ? r.userId === where.AND[0].userId && where.AND[1].id.in.includes(r.id)
        : r.userId === where.userId),
      findFirst: async ({ where }) => saved.find(r => r.userId === where.userId && (where.id ? r.id === where.id : r.decisionTrace.courseSaveKey === where.decisionTrace.equals)),
      create: async ({ data }) => { const row = { id: saved.length + 1, createdAt: new Date(), ...structuredClone(data) }; saved.push(row); return row; } } };
  let queue = Promise.resolve(); db.$transaction = fn => { const r = queue.then(() => Array.isArray(fn)?Promise.all(fn):fn(db)); queue = r.catch(() => {}); return r; };
  const app = express();
  // Legacy data not part of this fixture; its normal navigation still exposes the new entry link.
  app.get(['/api/student/roadmaps', '/api/student/roadmaps/current'], (_req, res) => res.status(503).json({ message: 'Legacy data unavailable in isolated course-workflow fixture.' }));
  const web = createServer();
  web.listen(0, '127.0.0.1'); await once(web, 'listening');
  process.env.CLIENT_ORIGIN = 'http://127.0.0.1:' + web.address().port;
  app.use(createApp(db, { jwtSecret: secret, uploadsDir: dir, courseRecommendationPreviewEnabled: true }));
  const backend = app.listen(0, '127.0.0.1'); await once(backend, 'listening');
  const vite = await createViteServer({ define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') }, server: {
    middlewareMode: true, hmr: { server: web }, proxy: { '/api': { target: `http://127.0.0.1:${backend.address().port}` } } }, appType: 'spa' });
  web.on('request', vite.middlewares);
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  t.after(async () => { await browser.close(); await vite.close(); await new Promise(r => web.close(r)); await new Promise(r => backend.close(r)); rmdirSync(dir); });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(45000); const errors = [], predictions = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', async res => { if (res.url().endsWith('/preview') && res.status() === 200) predictions.push((await res.json()).preview); });
  await page.addInitScript(token => { sessionStorage.setItem('edupath-token', token); if (!localStorage.getItem('edupath-assessment-language')) localStorage.setItem('edupath-assessment-language', 'en'); }, mockSession(101, secret));
  const base = `http://127.0.0.1:${web.address().port}`;
  // Include the cold Vite module load before the dashboard request is sent.
  const [dashboard] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/student/dashboard'), {timeout: 90000}),
    page.goto(base + '/student/roadmap')
  ]);
  assert.equal(dashboard.status(), 200);
  await page.getByRole('link', { name: 'Create Custom Roadmap', exact: true }).click();
  assert.match(page.url(), /workflow=course&mode=CUSTOM/);
  await page.getByText(/Recommendations use an experimental Decision Tree/).waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0);
  const generatedPlan = page.waitForResponse(r=>r.url().endsWith('/generate'));
  await page.getByLabel('Chosen field').selectOption('COMPUTING');
  const {snapshot:plan}=await (await generatedPlan).json();
  assert.equal(plan.ranking.modelInvoked,true);
  assert.equal(plan.ranking.modelVersion,'catalogue-tree-v2');
  await page.locator('[data-prediction]').nth(2).waitFor();
  assert.equal(await page.locator('.journey-stage').count(),5);
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:1000});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  await page.getByRole('button',{name:'Bahasa Melayu'}).click();
  await page.getByText('Kerjaya Masa Hadapan',{exact:true}).waitFor();
  await page.getByRole('button',{name:'English'}).click();
  // Keep exercising the previous six-stage format through its compatibility URL.
  delete process.env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED;
  delete process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION;
  process.env.EDUPATH_LEGACY_PREVIEW_RANKING='true';
  await page.goto(base+'/student/course-preview?mode=CUSTOM');
  await page.getByLabel('Chosen field').waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0);
  const waitPreview = () => page.waitForResponse(r => r.url().endsWith('/preview') && r.status() === 200).then(r => r.json()).then(r => r.preview);
  for (const field of fields) {
    const [p] = await Promise.all([waitPreview(), page.getByLabel('Chosen field').selectOption(field)]);
    assert.equal(p.selection.field, field); assert.equal(p.ranking.modelVersion, 'five-field-v1'); assert.equal(p.ranking.modelInvoked, true);
    assert.equal(p.courses.length, ['ICT', 'ACCOUNTING'].includes(field) ? 2 : 3);
    await page.getByRole('heading', { name: `Experimental recommendations (${p.courses.length}/3)`, exact: true }).waitFor();
    await page.locator('[data-five-field-pilot]').waitFor();
    assert.match(await page.locator('[data-five-field-pilot]').innerText(), /13 programme\/offering pairs/);
    if (['ICT', 'ACCOUNTING', 'ENGINEERING'].includes(field)) assert.equal(new Set(p.courses.map(c => c.experimental.modelTierRank)).size, 1);
  }
  for (const field of ['COMPUTING', 'BUSINESS_STUDIES']) {
    f.setGrades(['A', 'E', 'C', 'C', 'B']);
    const [a] = await Promise.all([waitPreview(), page.getByLabel('Chosen field').selectOption(field)]);
    f.setGrades(field === 'COMPUTING' ? ['C', 'A', 'C', 'C', 'B'] : ['C', 'C', 'A', 'A', 'B']);
    const [b] = await Promise.all([waitPreview(), page.getByRole('button', { name: 'Refresh latest data', exact: true }).click()]);
    const ranks = p => p.courses.map(c => [c.programmeId, c.experimental.modelTierRank]); assert.notDeepEqual(ranks(a), ranks(b));
  }
  await page.getByRole('button', { name: 'Select this suggested offering', exact: true }).first().click();
  const pid = Number(await page.locator('.cp-selection').getAttribute('data-selection-programme-id'));
  const oid = Number(await page.locator('.cp-selection').getAttribute('data-selection-offering-id'));
  const generated = page.waitForResponse(r => r.url().endsWith('/generate'));
  await page.getByRole('button', { name: 'Generate Roadmap', exact: true }).click();
  const snapshot = (await (await generated).json()).snapshot;
  assert.equal(snapshot.programme.programmeId, pid); assert.equal(snapshot.offering.offeringId, oid);
  assert.equal(snapshot.experimentalRanking.selectedOfferingHasPrediction, true);
  await page.getByRole('button', { name: 'Save Roadmap', exact: true }).waitFor();
  assert.equal(await page.locator('.journey-stage').count(), 6);
  mkdirSync('docs/course-recommendation-phase4e', { recursive: true });
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Overflow ${width}`);
    if (width !== 768) await page.screenshot({ path: `docs/course-recommendation-phase4e/browser-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Save Roadmap', exact: true }).click();
  await page.getByRole('link', { name: 'View history', exact: true }).waitFor();
  assert.equal(saved.length, 1); assert.equal(saved[0].decisionTrace.courseRoadmap.offering.offeringId, oid);
  // An unranked real catalogue programme remains freely selectable.
  await page.locator('.cp-browse > summary').click();
  const explorer = page.locator('.cp-browse .cp-card').first();
  await explorer.getByRole('button', { name: 'Select this course', exact: true }).click();
  const select = explorer.getByLabel('Select campus offering');
  const other = await select.locator('option').nth(1).getAttribute('value'); await select.selectOption(other);
  assert.equal(await page.locator('.cp-selection').getAttribute('data-selection-offering-id'), other);
  // ASSESSMENT field resolution is the same backend, not a manually forced field.
  f.attempts[0] = mockAttempt('COMPUTING', ['ICT']);
  await page.getByRole('button', { name: 'From Career Assessment', exact: true }).click();
  await page.getByRole('radio', { name: 'ICT', exact: true }).waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0);
  await page.getByRole('radio', { name: 'ICT', exact: true }).check();
  await page.getByRole('heading', { name: 'Experimental recommendations (2/3)', exact: true }).waitFor();
  assert.equal(predictions.at(-1).selection.field, 'ICT');
  await page.getByRole('button', { name: 'Bahasa Melayu', exact: true }).click();
  await page.getByRole('heading', { name: 'Cadangan eksperimen (2/3)', exact: true }).waitFor();
  assert.match(await page.locator('[data-five-field-pilot]').innerText(), /13 pasangan/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED = 'false';
  await page.reload(); await page.getByRole('heading', { name: 'Teroka Pilihan Kursus', exact: true }).waitFor();
  assert.equal(await page.getByRole('checkbox').count(), 0);
  // Actual protected history and PDF endpoints still work with experimental flag OFF.
  const auth = { Authorization: 'Bearer ' + mockSession(101, secret) };
  const history = await page.request.get(base + '/api/student/recommendations/1', { headers: auth });
  assert.equal(history.status(), 200); const historical = await history.json();
  assert.equal(historical.recommendation.decisionTrace.courseRoadmap.offering.offeringId, oid);
  assert.equal(historical.recommendationNeedsRegeneration, false);
  const pdf = await page.request.get(base + '/api/student/recommendations/1/download', { headers: auth });
  assert.equal(pdf.status(), 200); assert.match(pdf.headers()['content-type'], /application\/pdf/);
  assert.equal((await pdf.body()).subarray(0, 5).toString(), '%PDF-');
  assert.equal((await page.request.get(base + '/api/student/recommendations/1', { headers: { Authorization: 'Bearer ' + mockSession(202, secret) } })).status(), 404);
  assert.deepEqual(errors, []); assert.ok(predictions.filter(p => p.ranking?.modelInvoked).length >= 10);
  writeFileSync('docs/course-recommendation-phase4e/website-predictions.json', JSON.stringify({
    testedAt: new Date().toISOString(), dataOrigin: 'FROZEN_REAL_CATALOGUE_SYNTHETIC_STUDENT_NO_MYSQL_WRITES',
    path: 'React/Vite -> authenticated Express HTTP -> stdin Python -> fitted sklearn Pipeline.predict',
    screenshots: ['browser-1440.png', 'browser-390.png'], viewportWidthsPassed: [1440, 768, 390],
    historyAndPdfWithFlagOff: true, predictions: predictions.filter(p => p.ranking?.modelInvoked).map(p => ({
      mode: p.mode, field: p.selection.field, modelSha256: p.ranking.modelSha256,
      grades: Object.fromEntries(p.academicEvidence.results.map(r => [r.subjectCode, r.grade])),
      courses: p.courses.map(c => ({ programmeId: c.programmeId, offeringId: c.experimental.recommendedOfferingId,
        officialCode: c.officialCode, label: c.experimental.label, tiedClassRank: c.experimental.modelTierRank }))
    })) }, null, 2) + '\n');
});
