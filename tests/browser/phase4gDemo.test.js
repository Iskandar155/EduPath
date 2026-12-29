// Optional read-only rehearsal against an already prepared isolated demo.
// Uses the exact CMD launchers, not a mock API. Credentials never enter reports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { readIsolation, connectIsolation, root } from '../../scripts/phase4g-isolation.mjs';

test('demo CMD launchers isolate UI/API/uploads; actual login and Custom without assessment', {
  skip: !process.env.EDUPATH_DEMO_ENV, timeout: 120000
}, async t => {
  const marker = resolve(process.env.EDUPATH_DEMO_ENV), config = readIsolation(marker), db = await connectIsolation(config);
  const owner = config.accounts[1], children = [];
  let browser;
  const before = { recommendations: await db.recommendation.count(), assessments: await db.assessmentAttempt.count() };
  assert.equal(await db.assessmentAttempt.count({ where: { userId: owner.id } }), 0);
  t.after(async () => {
    // Close HMR WebSockets before waiting for Vite's graceful shutdown.
    if (browser) await browser.close();
    for (const child of children.reverse()) if (child.exitCode === null) { const done = once(child, 'exit'); child.send('stop'); await done; }
    assert.equal(await db.recommendation.count(), before.recommendations);
    assert.equal(await db.assessmentAttempt.count(), before.assessments);
    await db.$disconnect();
  });
  const start = async script => {
    const child = fork(resolve(root, script), [marker], { cwd: root, windowsHide: true,
      env: { ...process.env, CLIENT_ORIGIN: 'http://127.0.0.1:5174', PORT: '4001', EDUPATH_DEMO_ML: 'true',
        COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED:'true',COURSE_RECOMMENDATION_CATALOGUE_VERSION:'v2' }, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    children.push(child);
    await new Promise((yes, no) => {
      const timer = setTimeout(() => no(Error('Demo startup timeout')), 20000);
      child.once('error', e => { clearTimeout(timer); no(e); });
      child.once('exit', () => { clearTimeout(timer); no(Error('Demo launcher exited; check ports and isolation marker')); });
      child.once('message', m => { clearTimeout(timer); m.event === 'ready' ? yes() : no(Error('Unexpected startup')); });
    });
  };
  await start('scripts/phase4g-server.mjs'); await start('scripts/phase4g-demo.mjs');
  const { chromium } = createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
  browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); page.setDefaultTimeout(60000);
  // This test uses English selectors; the application's default remains BM.
  await page.addInitScript(() => localStorage.setItem('edupath-assessment-language', 'en'));
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:5174/login');
  await page.getByLabel('Email Address', { exact: true }).fill(owner.email);
  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.waitForURL('**/student/dashboard');
  await page.getByRole('link', { name: 'Explore Education Roadmap', exact: true }).click();
  await page.getByRole('link', { name: 'From Career Assessment', exact: true }).click();
  await page.getByText('Complete your Career Assessment for this mode.', { exact: false }).waitFor();
  await page.getByRole('link', {name: 'Back to Education Roadmap'}).click();
  await page.getByRole('link', { name: 'Create Custom Roadmap', exact: true }).click();
  await page.getByText(/Recommendations use an experimental Decision Tree/).waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0);
  const response = page.waitForResponse(r => r.url().endsWith('/generate') && r.status() === 200);
  await page.getByLabel('Chosen field').selectOption('BUSINESS_STUDIES');
  const { snapshot:preview } = await (await response).json();
  assert.equal(preview.selection.field, 'BUSINESS_STUDIES'); assert.equal(preview.ranking.modelInvoked, true);
  await page.locator('[data-prediction]').nth(2).waitFor();
  assert.equal(await page.locator('.journey-stage').count(),5);
  assert.equal(preview.degrees.length,3);
  assert.equal(preview.preference,null);
  mkdirSync('docs/phase4g', { recursive: true });
  await page.screenshot({ path: 'docs/phase4g/demo-custom.png', fullPage: true });
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  }
  assert.deepEqual(errors, []);
});
