// Optional real-browser test. Uses mock API responses only; no MySQL connection.
// Set EDUPATH_PLAYWRIGHT_MODULE to an installed playwright module entry path
// when playwright is provided by a local tooling runtime instead of this project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer as createHttpServer } from 'node:http';
import { once } from 'node:events';
import { createServer as createViteServer } from 'vite';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { generateUnifiedRoadmap } from '../../server/unifiedRoadmap.js';
import { generateCourseRoadmap, saveCourseRoadmap } from '../../server/courseRoadmap.js';
import { generateRoadmaps } from '../../server/roadmapEngine.js';
import { scoreVersion } from '../../server/assessmentVersions.js';
import { mockRepository, mockOffering, mappedRecords, mockAttempt, mockContrastingOfferings } from '../fixtures/courseRecommendation.js';

test('browser: navigation, modes, ties, course/offering selection, mobile and feature-off', { timeout: 120000 }, async t => {
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
  const server = createHttpServer();
  const vite = await createViteServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  server.on('request', vite.middlewares).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  t.after(async () => { await browser.close(); await vite.close(); await new Promise(resolve => server.close(resolve)); });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  // Cold Vite compilation can exceed Playwright's 30s navigation default on
  // this local workstation. Keep all UI and runtime-error assertions intact.
  page.setDefaultNavigationTimeout(60000);
  const errors = [], requests = [], saved = []; let enabled = true, fail = false, changedAssessment = false;
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { sessionStorage.setItem('edupath-token', 'SYNTHETIC-NOT-A-REAL-JWT'); localStorage.setItem('edupath-assessment-language', 'en'); });
  const offerings = [...mappedRecords('COMPUTING').slice(0, 4).flatMap(r => mockContrastingOfferings(r)), mockOffering(mappedRecords('ICT')[0])];
  const oldAttempt = mockAttempt('ENGINEERING');
  oldAttempt.analysis = scoreVersion(oldAttempt.questionnaireVersion, oldAttempt.answers);
  const empty = async () => [];
  const classic = await generateRoadmaps({academicResult:{findMany:empty},subjectPackage:{findMany:empty},programmeOffering:{findMany:empty}},101);
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()); requests.push({ method: req.method(), path: url.pathname });
    const reply = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/api/student/reminders/unread' && req.method()==='GET') return reply({count:0});
    if (url.pathname === '/api/auth/me') return reply({ user: { id: 101, name: 'Synthetic Student', role: 'STUDENT', email: 'fixture@example.invalid', studentProfile: { formClass: 'Form 3' } } });
    if (url.pathname.endsWith('/capabilities')) return reply({ enabled });
    if (url.pathname.endsWith('/assessments')) return reply({ attempts: [oldAttempt] });
    if (url.pathname.endsWith('/assessments/SYNTHETIC-ATTEMPT')) return reply({ attempt: oldAttempt });
    if (url.pathname.endsWith('/academic-results')) return reply({subjects:[]});
    if (url.pathname.endsWith('/recommendations')) return reply({recommendations:saved});
    if (url.pathname.endsWith('/recommendations/1')) return reply({recommendation:saved[0]});
    if (url.pathname.endsWith('/roadmaps')) return reply({ snapshots: [] });
    if (/roadmaps\/(current|42)$/.test(url.pathname)) return reply({ roadmaps:classic });
    if (/course-recommendations\/(generate|save)$/.test(url.pathname)) {
      if(req.postDataJSON().format==='unified-v1'){
        const {db}=mockRepository({attempts:[mockAttempt('COMPUTING',['ICT'])],offerings});
        return reply(await generateUnifiedRoadmap(db,101,req.postDataJSON()));
      }
      const base = mockRepository({ attempts: [mockAttempt('COMPUTING')], offerings }).db;
      const db = { academicResult: base.academicResult, assessmentAttempt: base.assessmentAttempt, programmeOffering: base.programmeOffering,
        $queryRaw: async () => [{id:101}], recommendation: {findFirst: async ({where}) => saved.find(r=>r.decisionTrace.courseSaveKey===where.decisionTrace.equals), create: async ({data}) => {const row={id:1,...data};saved.push(row);return row;} } };
      db.$transaction = fn => fn(db);
      try { return reply(url.pathname.endsWith('/generate') ? {snapshot: await generateCourseRoadmap(db,101,req.postDataJSON())} : await saveCourseRoadmap(db,101,req.postDataJSON())); }
      catch(e){return reply({message:e.message},e.status||500);}
    }
    if (url.pathname.endsWith('/course-recommendations/preview')) {
      if (!enabled) return reply({ code: 'COURSE_PREVIEW_DISABLED' }, 404);
      if (fail) return reply({ message: 'Synthetic unavailable API' }, 503);
      const { db } = mockRepository({ attempts: [changedAssessment ? mockAttempt('COMPUTING') : mockAttempt('COMPUTING', ['ICT'])], offerings });
      try { return reply({ preview: await previewCourseRecommendations(db, 101, req.postDataJSON()) }); }
      catch (error) { return reply({ code: error.code, message: error.message }, error.status || 500); }
    }
    return reply({ message: 'Unexpected API request in mock test' }, 404);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  // An older result must not force its field over the latest assessment's tie.
  const resultUrl=base+'/student/career-assessment?attempt=SYNTHETIC-ATTEMPT';
  await page.goto(resultUrl);
  await page.getByRole('link',{name:'View Education Roadmap'}).click();
  await page.getByRole('link',{name:'From Career Assessment'}).click();
  await page.getByRole('radio',{name:'ICT',exact:true}).waitFor();
  assert.equal(await page.locator('.cp-ties input:checked').count(),0);
  assert.equal(await page.locator('.cp-card').count(),0);
  await page.getByRole('radio',{name:'ICT',exact:true}).check();
  await page.locator('.unified-plan').waitFor();
  assert.equal(await page.locator('.journey-stage').count(),5);
  assert.match(await page.locator('[data-layer=form3]').innerText(),/ICT/);
  await page.getByRole('link',{name:'Education Roadmap',exact:true}).click();
  await page.getByRole('link',{name:'Create Custom Roadmap'}).waitFor();
  assert.equal(requests.some(r=>r.path.startsWith('/api/student/roadmaps')),false);
  await page.getByRole('button',{name:'BM',exact:true}).click();
  await page.getByRole('link',{name:'Bina Roadmap Sendiri'}).waitFor();
  await page.setViewportSize({width:390,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.getByRole('link',{name:'Create Custom Roadmap'}).click();
  await page.getByLabel('Chosen field').selectOption('COMPUTING');
  await page.locator('.unified-plan').waitFor();
  assert.equal(await page.locator('[data-layer=degrees] .cp-card').count(),3);
  await page.goto(base+'/student/course-preview?mode=CUSTOM');
  await page.getByLabel('Chosen field').selectOption('COMPUTING');
  await page.locator('.cp-card').nth(2).waitFor();
  assert.equal(await page.locator('.cp-card').count(), 3);
  await page.getByRole('button', { name: 'Select this course', exact: true }).first().click();
  const campus = page.getByLabel('Select campus offering').first();
  const offeringId = await campus.locator('option').nth(1).getAttribute('value');
  await campus.selectOption(offeringId);
  await page.getByRole('heading', { name: 'Your preview selection' }).waitFor();
  assert.match(await page.locator('.cp-selection').innerText(), /SYNTHETIC Campus A/);
  assert.match(await page.locator('.cp-selection').innerText(), /2 years/);
  const alternativeId = await campus.locator('option').nth(2).getAttribute('value');
  await campus.selectOption(alternativeId);
  assert.equal(await page.locator('.cp-selection').getAttribute('data-selection-offering-id'), alternativeId);
  assert.equal(await page.locator('.cp-offering-selected').getAttribute('data-selected-offering-id'), alternativeId);
  for (const selector of ['.cp-selection', '.cp-offering-selected']) {
    const text = await page.locator(selector).innerText();
    assert.match(text, /SYNTHETIC Campus B/); assert.match(text, /7 years/); assert.match(text, /Part-time/);
    assert.doesNotMatch(text, /Campus A|2 years|99 years/);
  }
  assert.equal(await page.locator('.cp-selected .cp-other-offerings').getAttribute('open'), null);
  await page.locator('.cp-offering-selected .cp-requirements > summary').click();
  for (const excerpt of await page.locator('.cp-offering-selected summary').filter({ hasText: 'Recorded official excerpt' }).all()) await excerpt.click();
  assert.match(await page.locator('.cp-offering-selected').innerText(), /SYNTHETIC requirement B only/);
  assert.doesNotMatch(await page.locator('.cp-offering-selected').innerText(), /SYNTHETIC requirement A only/);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, `Selected offering overflow at ${width}px`);
    assert.equal(await page.locator('.cp-offering-selected').getAttribute('data-selected-offering-id'), alternativeId);
  }
  await campus.selectOption(offeringId);
  assert.match(await page.locator('.cp-selection').innerText(), /Campus A/);
  assert.doesNotMatch(await page.locator('.cp-selection').innerText(), /7 years/);
  assert.equal(await page.locator('.cp-offering-selected .cp-requirements').getAttribute('open'), null);
  await page.locator('.cp-offering-selected .cp-requirements > summary').click();
  for (const excerpt of await page.locator('.cp-offering-selected summary').filter({ hasText: 'Recorded official excerpt' }).all()) await excerpt.click();
  assert.match(await page.locator('.cp-offering-selected').innerText(), /SYNTHETIC requirement A only/);
  assert.doesNotMatch(await page.locator('.cp-offering-selected').innerText(), /SYNTHETIC requirement B only/);
  await page.getByRole('button', {name:'Generate Roadmap',exact:true}).click();
  await page.locator('[data-course-roadmap]').waitFor();
  assert.match(await page.locator('[data-course-roadmap]').innerText(), /Campus A/);
  const journey = page.locator('[data-course-roadmap]');
  assert.equal(await journey.locator('[data-preparation-route]').count(), 2);
  assert.equal(await journey.locator('[data-course-full-requirements]').getAttribute('open'), null);
  assert.match(await journey.innerText(), /All of the following/);
  assert.match(await journey.innerText(), /One of the following alternatives/);
  assert.doesNotMatch(await journey.innerText(), /SYNTHETIC requirement A only/);
  await journey.locator('[data-course-full-requirements] > summary').click();
  for (const excerpt of await journey.locator('summary').filter({hasText:'Recorded official excerpt'}).all()) await excerpt.click();
  assert.match(await journey.innerText(), /SYNTHETIC requirement A only/);
  await journey.locator('[data-course-full-requirements] > summary').click();
  await page.getByRole('button',{name:'Bahasa Melayu',exact:true}).click();
  assert.match(await journey.innerText(), /Semua perkara berikut/);
  await page.getByRole('button',{name:'English',exact:true}).click();
  for (const width of [390,768,1440]) {
    await page.setViewportSize({width,height:1000});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  await page.getByRole('button',{name:'Save Roadmap',exact:true}).click();
  await page.getByRole('link',{name:'View history',exact:true}).waitFor();
  assert.equal(saved.length,1); assert.equal(saved[0].decisionTrace.courseRoadmap.offering.offeringId,Number(offeringId));
  await page.getByLabel('Destination level').selectOption('DIPLOMA');
  await page.getByText('No evidenced courses are available', { exact: false }).waitFor();
  assert.equal(await page.locator('.cp-selection').count(), 0);
  await page.getByRole('button', { name: 'From Career Assessment', exact: true }).click();
  await page.getByText('Equally highest-interest fields', { exact: false }).waitFor();
  assert.equal(await page.locator('input[name=interest-tie]:checked').count(), 0);
  await page.getByRole('radio', { name: 'ICT', exact: true }).check();
  await page.locator('.cp-card').first().waitFor();
  assert.equal(await page.locator('.cp-card').count(), 1);
  assert.match(page.url(), /mode=ASSESSMENT/);
  await page.getByRole('button', { name: 'Bahasa Melayu', exact: true }).click();
  await page.getByRole('heading', { name: 'Teroka Pilihan Kursus' }).waitFor();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `Horizontal overflow at ${width}px`);
  }
  await page.getByRole('button', { name: 'English', exact: true }).click();
  fail = true;
  await page.getByRole('button', { name: 'Refresh latest data', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Unable to load the preview' }).waitFor();
  assert.equal(await page.locator('.cp-card').count(), 0);
  fail = false;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.locator('.cp-card').first().waitFor();
  changedAssessment = true;
  await page.getByRole('button', { name: 'Refresh latest data', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Unable to load the preview' }).waitFor();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.locator('.cp-card').nth(2).waitFor();
  assert.equal(await page.locator('.cp-ties').count(), 0);
  await page.goto(base+'/student/roadmap?plan=42');
  await page.getByText('Saved snapshot #42',{exact:false}).waitFor();
  enabled = false;
  const postsBefore = requests.filter(r => r.method === 'POST').length;
  await page.goto(base+'/student/history');
  await page.locator('.history-row').waitFor();
  assert.equal(await page.locator('.history-row [data-student-scope]').count(),0);
  await page.getByRole('link',{name:'View',exact:true}).click();
  await page.locator('[data-course-roadmap]').waitFor();
  assert.equal(await page.locator('.journey-stage').count(),6);
  assert.match(await page.locator('[data-course-roadmap]').innerText(),/Campus A/);
  await page.goto(resultUrl);
  await page.getByRole('link',{name:'View Education Roadmap'}).click();
  await page.getByRole('link',{name:'Create Custom Roadmap'}).waitFor();
  await page.locator('#ep-tab-compare').waitFor();
  // The classic experience remains available by explicit choice only.
  await page.locator('a[href="/student/roadmap?workflow=legacy"]').click();
  await page.getByRole('button',{name:'Explore My Interest'}).waitFor();
  assert.ok(requests.some(r=>r.path.endsWith('/roadmaps/current')));
  assert.equal(await page.getByRole('link',{name:'Create Custom Roadmap'}).count(),0);
  await page.goto(base + '/student/course-preview?mode=CUSTOM');
  await page.getByRole('heading', { name: 'Preview is not enabled' }).waitFor();
  assert.equal(requests.filter(r => r.method === 'POST').length, postsBefore);
  assert.equal(await page.locator('.cp-controls').count(), 0);
  assert.ok(requests.filter(r => r.method !== 'GET').every(r => r.method === 'POST' && /^\/api\/student\/course-recommendations\/(preview|generate|save)$/.test(r.path)));
  assert.deepEqual(errors, []);
});
