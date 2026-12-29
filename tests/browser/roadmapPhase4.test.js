// Self-contained Phase 4 browser test: real React/Vite + Express/JWT + Python model.
// Uses frozen real catalogue data and in-memory synthetic students — zero MySQL writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { fieldSession as mockSession } from '../fixtures/session.js';
import { createServer as createViteServer } from 'vite';
import { createApp } from '../../server/index.js';
import { fiveFieldFixture, modelFlags } from '../fixtures/fiveFieldIntegration.js';
import { mockAttempt } from '../fixtures/courseRecommendation.js';
import { scoreVersion } from '../../server/assessmentVersions.js';

const SUBJECT_PACKAGES = [
  { packageId: 'SP001', name: 'Science Stream', description: 'For students interested in Science, Computing and Engineering.', formLevel: 'Form 4 – Form 5', subjects: ['Mathematics', 'Additional Mathematics', 'Science', 'Computer Science', 'English'], status: 'ACTIVE' },
  { packageId: 'SP003', name: 'Technical Stream', description: 'For students interested in Technical and Computing fields.', formLevel: 'Form 4 – Form 5', subjects: ['Mathematics', 'Science', 'Design and Technology', 'Computer Science'], status: 'ACTIVE' },
  { packageId: 'SP004', name: 'Accounting Stream', description: 'For students interested in Accounting and Business.', formLevel: 'Form 4 – Form 5', subjects: ['Mathematics', 'English', 'Business', 'Accounting'], status: 'ACTIVE' }
];
const PATHWAYS = [
  { id: 1, pathwayId: 'PW001', name: 'STPM', type: 'Pre-University', description: 'Sijil Tinggi Persekolahan Malaysia (STPM)', status: 'ACTIVE' },
  { id: 2, pathwayId: 'PW002', name: 'Matriculation', type: 'Pre-University', description: 'Matriculation Programme (KPM)', status: 'ACTIVE' },
  { id: 3, pathwayId: 'PW003', name: 'Foundation', type: 'Pre-University', description: 'Foundation / Asasi Programme', status: 'ACTIVE' },
  { id: 4, pathwayId: 'PW004', name: 'Diploma', type: 'Vocational', description: 'Diploma Programmes (IPTA/IPTS/Polytechnic)', status: 'ACTIVE' }
];

function stopServer(server) {
  if (!server?.listening) return;
  return new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

test('Phase 4: Education Roadmap & Compare Pathways, real API/ML, favorites, PDF, BM/EN, responsive', { timeout: 240000 }, async t => {
  const restoreFlags = modelFlags();
  const previous = process.env;
  process.env = {
    ...previous,
    COURSE_RECOMMENDATION_PREVIEW_ENABLED: 'true',
    COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED: 'true',
    COURSE_RECOMMENDATION_CATALOGUE_VERSION: 'v2'
  };
  t.after(() => { process.env = previous; restoreFlags(); });

  const pwPath = process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright';
  const { chromium } = createRequire(import.meta.url)(pwPath);

  const f = fiveFieldFixture();
  const saved = [];
  const favorites = [];
  const universities = [...new Map(f.offerings.map(o => o.programme.university)
    .filter(Boolean).map(u => [u.id, u])).values()];
  const secret = randomUUID();
  const dir = mkdtempSync(join(tmpdir(), 'edupath-phase4-browser-'));

  const db = {
    user: {
      ...f.db.user,
      async findUniqueOrThrow(args) {
        const user = await f.db.user.findUnique(args);
        if (!user) throw Error('Unknown synthetic user');
        return user;
      }
    },
    academicResult: { ...f.db.academicResult, count: async ({where}) => f.grades.filter(g => g.userId === where.userId).length },
    assessmentAttempt: { ...f.db.assessmentAttempt, findMany: async ({where}) => f.attempts.filter(a => a.userId === where.userId) },
    degreeProgramme: { findMany: async () => [] }, // frozen fixture only contains courses with offerings
    programmeOffering: { findMany: async args => {
      const rows = await f.db.programmeOffering.findMany(args);
      const levels = args.where?.programme?.level?.in;
      return levels ? rows.filter(o => levels.includes(o.programme.level)) : rows;
    } },
    studentProfile: { findUnique: async () => ({ id: 1, userId: 101, studentId: 'SYN-101', formClass: 'Form 3 Science', icNumber: 'TEST', dateOfBirth: new Date('2010-05-01'), gender: 'Male', nationality: 'Malaysian' }) },
    subjectPackage: { findMany: async ({ where }) => SUBJECT_PACKAGES.filter(p => !where?.packageId?.in || where.packageId.in.includes(p.packageId)) },
    educationPathway: { findMany: async () => PATHWAYS },
    university: {
      findMany: async () => universities,
      findFirst: async ({ where }) => universities.find(u => u.id === where.id) || null
    },
    favorite: {
      findMany: async ({ where }) => favorites.filter(x => x.userId === where.userId).map(x => ({ ...x, university: universities.find(u => u.id === x.universityId) })),
      findUnique: async ({ where }) => favorites.find(x => x.userId === where.userId_universityId.userId && x.universityId === where.userId_universityId.universityId) || null,
      create: async ({ data }) => { const row = { id: favorites.length + 1, createdAt: new Date(), ...data }; favorites.push(row); return row; },
      delete: async ({ where }) => { const i = favorites.findIndex(x => x.id === where.id); if (i >= 0) favorites.splice(i, 1); },
      count: async ({ where }) => favorites.filter(x => x.userId === where.userId).length
    },
    studentBookmark: { findMany: async () => [] },
    reminder: { findMany: async () => [] },
    reminderNotification: { count: async () => 0, findMany: async () => [] },
    $queryRaw: async sql => sql[0].includes('SELECT id FROM User') && sql.join('').includes('status=') ? [] : [{ id: 101 }],
    recommendation: {
      count: async ({ where }) => saved.filter(r => r.userId === where.userId).length,
      findMany: async ({ where }) => saved.filter(r => where.AND
        ? r.userId === where.AND[0].userId && where.AND[1].id.in.includes(r.id)
        : r.userId === where.userId),
      findFirst: async ({ where }) => saved.find(r => r.userId === where.userId && (where.id ? r.id === where.id : r.decisionTrace?.courseSaveKey === where.decisionTrace?.equals)) || null,
      create: async ({ data }) => { const row = { id: saved.length + 1, createdAt: new Date(), ...structuredClone(data) }; saved.push(row); return row; }
    }
  };
  let queue = Promise.resolve();
  db.$transaction = fn => { const r = queue.then(() => Array.isArray(fn) ? Promise.all(fn) : fn(db)); queue = r.catch(() => {}); return r; };

  // Register cleanup before launching or binding any sockets. Failure must propagate to node:test.
  let browser, vite, backend;
  const web = createServer();
  t.after(async () => {
    try {
      await browser?.close();
    } finally {
      try {
        await vite?.close();
      } finally {
        await Promise.all([stopServer(web), stopServer(backend)]);
        rmdirSync(dir);
      }
    }
  });
  const channel = process.env.EDUPATH_BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chromium');
  browser = await chromium.launch({ headless: true, channel });
  const app = express();
  web.listen(0, '127.0.0.1');
  await once(web, 'listening');
  process.env.CLIENT_ORIGIN = 'http://127.0.0.1:' + web.address().port;
  app.use(createApp(db, { jwtSecret: secret, uploadsDir: dir, courseRecommendationPreviewEnabled: true }));
  backend = app.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  vite = await createViteServer({
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') },
    // Share the ephemeral HTTP listener, not Vite's global middleware websocket port.
    server: { middlewareMode: true, watch: null, hmr: {server: web},
      proxy: { '/api': { target: `http://127.0.0.1:${backend.address().port}` } } },
    appType: 'spa'
  });
  web.on('request', vite.middlewares);

  const shots = process.env.EDUPATH_PHASE4_SCREENSHOTS === 'true';
  if (shots) mkdirSync('tmp/phase4-ui', { recursive: true });
  const shot = async (page, name) => {
    if (shots) await page.screenshot({ path: `tmp/phase4-ui/${name}.png`, fullPage: true });
  };

  const token = mockSession(101, secret);
  const base = `http://127.0.0.1:${web.address().port}`;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('[pageerror]', e.message); });
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.addInitScript(val => {
    sessionStorage.setItem('edupath-token', val);
    localStorage.setItem('edupath-assessment-language', 'en');
  }, token);

  try {
  // 1. Complete assessment -> Computing roadmap
  f.attempts[0] = mockAttempt('COMPUTING');
  f.attempts[0].analysis = scoreVersion(f.attempts[0].questionnaireVersion, f.attempts[0].answers);
  await page.goto(base + '/student/roadmap');
  await page.locator('[data-interest-pill]').waitFor();
  await page.locator('[data-interest-pill]').filter({hasText: /^Computing$/}).waitFor();
  assert.equal(await page.locator('[data-interest-pill]').innerText(), 'Computing');
  const generation = page.waitForResponse(r => r.url().endsWith('/generate'));
  await page.getByRole('link', { name: 'From Career Assessment' }).click();
  const {snapshot} = await (await generation).json();
  assert.equal(snapshot.selection.field, 'COMPUTING');
  assert.equal(snapshot.ranking.modelInvoked, true);
  assert.equal(snapshot.ranking.modelVersion, 'catalogue-tree-v2');
  await page.locator('.unified-plan .journey-stage').nth(4).waitFor();
  assert.equal(await page.locator('.unified-plan .journey-stage').count(), 5);
  assert.ok(await page.locator('.ep-journey-banner').isVisible());
  assert.ok(await page.locator('.ep-why-bar').isVisible());
  await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
  await shot(page, 'roadmap-en-1440');

  // Verify real subject package modal opens
  await page.locator('[data-layer="preparation"] .ep-stage-row.is-clickable').first().click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');

  // Verify Save to Favorites works via real API
  await page.getByRole('button', { name: 'Save to Favorites' }).click();
  const favDialog = page.getByRole('dialog');
  await favDialog.locator('.ep-rm-fav-list li').first().waitFor();
  await favDialog.getByRole('button', { name: 'Save', exact: true }).first().click();
  await favDialog.getByRole('status').waitFor();
  assert.equal(favorites.length, 1);
  await page.keyboard.press('Escape');

  // Verify Download Roadmap (PDF) saves & returns valid %PDF-
  const pdfRespPromise = page.waitForResponse(r => r.url().includes('/download'));
  await page.getByRole('button', { name: 'Download Roadmap (PDF)' }).click();
  const pdfResp = await pdfRespPromise;
  assert.equal(pdfResp.status(), 200);
  assert.equal((await pdfResp.body()).subarray(0, 5).toString(), '%PDF-');
  assert.equal(saved.length, 1);
  const originalUrl = page.url();
  await page.getByRole('tab', { name: 'Compare Pathways' }).click();
  await page.locator('.ep-compare-card').nth(1).waitFor();
  await page.locator('#ep-pathway-a').selectOption('PW003');
  await page.locator('#ep-pathway-b').selectOption('PW002');
  await page.getByRole('button', {name: 'Compare', exact: true}).click();
  assert.deepEqual(await page.locator('[data-compare-pathway]').evaluateAll(cards =>
    cards.map(card => card.dataset.comparePathway)), ['FOUNDATION', 'MATRICULATION']);
  await page.getByRole('tab', { name: 'My Roadmap' }).click();
  await page.getByRole('link', {name: /Saved · Open/}).waitFor();
  assert.equal(page.url(), originalUrl);
  assert.equal(saved.length, 1);

  // Verify Change Interest -> Engineering
  await page.getByRole('button', { name: /Change Interest/ }).click();
  const changeDialog = page.getByRole('dialog');
  await changeDialog.getByLabel(/Engineering/).check();
  const engGen = page.waitForResponse(r => r.url().endsWith('/generate'));
  await changeDialog.getByRole('button', { name: 'Explore This Field' }).click();
  const engData = await (await engGen).json();
  assert.equal(engData.snapshot.selection.field, 'ENGINEERING');
  await page.locator('.unified-plan .journey-stage').nth(4).waitFor();
  assert.equal(await page.locator('[data-interest-pill]').innerText(), 'Engineering');

  // Verify responsive widths & BM switching on My Roadmap
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width, height });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Roadmap overflow at ${width}`);
    assert.ok(await page.locator('.ep-why-copy').evaluate(el => el.clientWidth >= 200), 'Readable guidance at ' + width);
    assert.ok(await page.locator('.journey-stage').evaluateAll(stages =>
      stages.every(stage => getComputedStyle(stage, '::before').content === 'none')), 'No legacy connectors at ' + width);
    if (width === 390) await shot(page, 'roadmap-en-390');
    if (width === 768) await shot(page, 'roadmap-en-768');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.topbar').getByRole('button', { name: 'BM', exact: true }).click();
  await page.getByText('Mengapa Peta Laluan Ini?').waitFor();
  await shot(page, 'roadmap-bm-1440');
  await page.locator('.topbar').getByRole('button', { name: 'EN', exact: true }).click();

  // 2. Compare Pathways tab
  await page.getByRole('tab', { name: 'Compare Pathways' }).click();
  await page.locator('.ep-compare-card').nth(1).waitFor();
  await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
  const compareText = await page.locator('#ep-panel-compare').innerText();
  assert.doesNotMatch(compareText, /decision tree|pokok keputusan/i);
  assert.doesNotMatch(compareText, /\bbest option\b|\bpilihan terbaik\b/i);
  assert.doesNotMatch(compareText, /\d+\s*%/);

  // Prevent duplicate selection in dropdown
  const valA = await page.locator('#ep-pathway-a').inputValue();
  assert.equal(await page.locator(`#ep-pathway-b option[value="${valA}"]`).isDisabled(), true);

  await shot(page, 'compare-en-1440');
  for (const [width, height] of [[768, 1024], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width, height });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Compare overflow at ${width}`);
    assert.ok(await page.locator('.ep-compare-select-group label').evaluateAll(labels =>
      labels.length === 2 && labels.every(label => label.getBoundingClientRect().right <= label.control.getBoundingClientRect().left)), 'No overlapping labels at ' + width);
    if (width === 390) await shot(page, 'compare-en-390');
    if (width === 768) await shot(page, 'compare-en-768');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.topbar').getByRole('button', { name: 'BM', exact: true }).click();
  await page.getByText('Kelebihan').first().waitFor();
  await shot(page, 'compare-bm-1440');

  // 3. Incomplete assessment & grades guidance
  f.attempts.splice(0);
  f.grades.splice(0);
  await page.locator('.topbar').getByRole('button', { name: 'EN', exact: true }).click();
  await page.goto(base + '/student/roadmap');
  await page.getByText(/Complete your Career Assessment/).waitFor();
  await page.getByRole('tab', { name: 'Compare Pathways' }).click();
  await page.getByText(/Your Career Assessment is not completed yet/).waitFor();

  assert.deepEqual(errors, []);
  } catch (err) {
    await shot(page, 'failure').catch(() => {});
    console.error('[TEST_FAILURE]', err.stack || err);
    throw err;
  }
});
