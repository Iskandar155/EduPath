// Real React/Vite in Edge with a frozen real catalogue course and synthetic
// account/grades. API fixture delegates preview/generate/save to the existing
// services; saves remain in memory. No live MySQL or model changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { dataEngineeringFixture } from '../fixtures/courseRoadmapPresentation.js';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { generateCourseRoadmap, saveCourseRoadmap } from '../../server/courseRoadmap.js';

test('Phase 4E.1: real Data Engineering content, route links, disclosures, EN/BM, responsive, in-memory save', { timeout: 150000 }, async t => {
  const { chromium } = createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
  const f = dataEngineeringFixture(), saved = [], snapshots = [], errors = [];
  const sourceBefore = JSON.stringify(f.row);
  const db = { academicResult: f.db.academicResult, assessmentAttempt: f.db.assessmentAttempt, programmeOffering: f.db.programmeOffering,
    $queryRaw: async () => [{ id: 101 }], recommendation: {
      findFirst: async ({ where }) => saved.find(r => r.decisionTrace.courseSaveKey === where.decisionTrace.equals),
      create: async ({ data }) => { const row = { id: 1, ...structuredClone(data) }; saved.push(row); return row; }
    }
  }; db.$transaction = fn => fn(db);
  const server = createServer();
  const vite = await createViteServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  server.on('request', vite.middlewares).listen(0, '127.0.0.1'); await once(server, 'listening');
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  t.after(async () => { await browser.close(); await vite.close(); await new Promise(resolve => server.close(resolve)); });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(45000);
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { sessionStorage.setItem('edupath-token', 'SYNTHETIC-NOT-REAL'); localStorage.setItem('edupath-assessment-language', 'en'); });
  await page.route('**/api/**', async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    const reply = (value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
    if (path === '/api/student/reminders/unread' && route.request().method()==='GET') return reply({count:0});
    if (path === '/api/auth/me') return reply({ user: { id: 101, name: 'Synthetic Presentation Test', role: 'STUDENT', email: 'fixture@example.invalid', studentProfile: { formClass: 'Form 3' } } });
    if (path.endsWith('/capabilities')) return reply({ enabled: true });
    try {
      if (path.endsWith('/preview')) return reply({ preview: await previewCourseRecommendations(db, 101, req.postDataJSON()) });
      if (path.endsWith('/generate')) { const snapshot = await generateCourseRoadmap(db, 101, req.postDataJSON()); snapshots.push(snapshot); return reply({ snapshot }); }
      if (path.endsWith('/save')) return reply(await saveCourseRoadmap(db, 101, req.postDataJSON()));
      return reply({ message: 'Unexpected fixture request' }, 404);
    } catch (e) { return reply({ message: e.message }, e.status || 500); }
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/student/course-preview?mode=CUSTOM`);
  await page.getByLabel('Chosen field').selectOption('COMPUTING');
  await page.getByRole('button', { name: 'Select this course', exact: true }).click();
  await page.getByLabel('Select campus offering').selectOption('376');
  await page.getByRole('button', { name: 'Generate Roadmap', exact: true }).click();
  const journey = page.locator('[data-course-roadmap]'); await journey.waitFor();
  const spm = journey.locator('[data-layer="spm"]'), post = journey.locator('[data-layer="postSpm"]');
  assert.equal(await journey.locator('[data-layer]').count(), 6);
  assert.equal(snapshots[0].programme.programmeId, 414); assert.equal(snapshots[0].offering.offeringId, 376);
  const snapshotBefore = JSON.stringify(snapshots[0]);
  assert.match(await spm.innerText(), /Minimum CGPA: 2.8/); assert.match(await spm.innerText(), /MUET \(CEFR\): 2/);
  assert.doesNotMatch(await spm.innerText(), /Other condition|lima tahun/);
  assert.equal(await spm.locator('[data-preparation-route]').count(), 3);
  assert.equal(await post.locator('[data-recorded-route]').count(), 3);
  assert.match(await post.innerText(), /not a compulsory sequence/); assert.match(await post.innerText(), /No documented programme-specific progression/);
  for (const route of ['STPM', 'MATRICULATION', 'FOUNDATION']) {
    const link = post.locator(`[data-recorded-route="${route}"] a`);
    const target = (await link.getAttribute('href')).slice(1);
    await link.click();
    assert.equal(await page.evaluate(() => document.activeElement.id), target);
  }
  await spm.getByRole('button', { name: 'Open all full requirements', exact: true }).first().click();
  assert.notEqual(await spm.locator('[data-course-full-requirements]').getAttribute('open'), null);
  assert.equal(await spm.locator('[data-course-full-requirements] > summary').evaluate(n => n === document.activeElement), true);
  for (const excerpt of await spm.locator('summary').filter({ hasText: 'Recorded official excerpt' }).all()) await excerpt.click();
  assert.match(await spm.innerText(), /lima tahun/);
  await spm.locator('[data-course-full-requirements] > summary').click();
  const extra = spm.locator('[data-preparation-route="STPM"] .course-condition-details');
  await extra.locator('summary').click(); assert.match(await extra.innerText(), /lima tahun/); await extra.locator('summary').click();
  mkdirSync('docs/course-roadmap-phase4e1', { recursive: true });
  for (const language of ['Bahasa Melayu', 'English']) {
    await page.getByRole('button', { name: language, exact: true }).click();
    assert.match(await post.innerText(), language === 'English' ? /Matriculation/ : /Matrikulasi/);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${language} overflow at ${width}`);
      const full = spm.locator('[data-course-full-requirements]');
      await full.locator(':scope > summary').click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${language} full details overflow at ${width}`);
      await full.locator(':scope > summary').click();
      if (language === 'English' && width === 1440) await spm.screenshot({ path: 'docs/course-roadmap-phase4e1/stage3-desktop.png' });
      if (language === 'English' && width === 390) await post.screenshot({ path: 'docs/course-roadmap-phase4e1/stage4-mobile.png' });
    }
  }
  assert.match(await journey.locator('[data-layer="careers"]').innerText(), /unavailable/);
  await page.getByRole('button', { name: 'Save Roadmap', exact: true }).click();
  await page.getByRole('link', { name: 'View history', exact: true }).waitFor();
  assert.equal(saved.length, 1); assert.deepEqual(saved[0].decisionTrace.courseRoadmap, snapshots[0]);
  assert.equal(JSON.stringify(snapshots[0]), snapshotBefore); assert.equal(JSON.stringify(f.row), sourceBefore);
  assert.deepEqual(errors, []);
});
