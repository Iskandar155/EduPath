// Isolated browser regression: mock API responses only, never writes to MySQL.
// Set EDUPATH_PLAYWRIGHT_MODULE to an installed playwright module if not local.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
const { chromium } = await import(process.env.EDUPATH_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href : 'playwright');
const vite = await createServer({ server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, open: false } });
let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const page = await browser.newPage();
  const errors = [], requests = [], styles = new Map();
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { sessionStorage.setItem('edupath-token', 'isolated-browser-fixture'); localStorage.setItem('edupath-assessment-language', 'en'); });
  let name = 'Official Programme — Responsive Test';
  let failDetail = false;
  const course = id => ({ id, programme: { name, level: ['BACHELOR_DEGREE','DIPLOMA','FOUNDATION'][id-1], provider:{code:'UTM'}, faculty: 'HIDDEN-FACULTY', officialCode: 'HIDDEN-CODE' },
    facts: { campus: 'Campus '+id, duration: '2.5 years / 5 semesters', studyMode: 'HIDDEN-MODE', description: 'HIDDEN-DESCRIPTION' },
    provenance: { duration: { status: 'VERIFIED' } }, requirements: (id===1?['STPM','MATRICULATION','FOUNDATION','DIPLOMA']:['SPM']).map((r,i)=>({ id:id*10+i, offeringId: id, qualificationRoute: r, scope: 'PROGRAMME_SPECIFIC', verificationStatus: 'VERIFIED',sourceUrl:'https://admission.utm.my/', conditions: { completeness: 'PARTIAL', officialText: 'Fixture excerpt only.', rules:{type:'ALL',children:[{type:'GRADE',qualification:r,subject:'Mathematics',minimum:'C'},{type:'MANUAL',text:'Interview required.'},{type:'CGPA',qualification:r,minimum:3}]} } })) });
  const university = { id: 1, universityCode: 'UTM', name: 'University test fixture', location: 'University location', state: 'Johor', website: 'https://www.utm.my', careerOpportunities: [] };
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url()), p = url.pathname.replace('/api', '');
    requests.push(p);
    assert.equal(route.request().method(), 'GET', 'Browser checks must be read-only');
    let body;
    if (p === '/auth/me') body = { user: { id: 1, name: 'Browser Fixture', role: 'STUDENT' } };
    else if (p === '/universities') body = { universities: [university] };
    else if (p === '/universities/UTM') body = { university, favorite: false };
    else if (p === '/courses') {assert.equal(url.searchParams.get('view'),'planning');body = { courses: [course(1), course(2),course(3)], total: 3, programmeTotal: 3, pendingReview: 0, page: 1, pages: 1, facets: { campuses: ['Campus 1', 'Campus 2','Campus 3'] } };}
    else if (/^\/courses\/\d+$/.test(p)) {
      assert.equal(url.searchParams.get('view'),'planning');
      if (failDetail) return route.fulfill({ status: 503, json: { message: 'Fixture unavailable' } });
      body = { course: course(Number(p.split('/').pop())) };
    } else if (p === '/student/recommendations/latest') body = { recommendation: { id: 10, createdAt: '2026-01-01', careers: ['Saved Career'], decisionTrace: { catalogueVersion: 1, verifiedOfferings: [1, 2, 3].map(id => ({ id, programme: { name: 'Old snapshot name' } })), catalogueSnapshot: { subjectPackage: { name: 'Saved Package', subjects: ['Mathematics'] }, pathway: { id: 1, name: 'Saved Pathway', type: 'DIPLOMA' } } } } };
    else if (p === '/student/academic-results') body = { subjects: [] };
    else if (p === '/student/assessments') body = { attempts: [] };
    else if (p === '/catalogue') body = { offerings: [], total: 0, page: 1, pages: 0 };
    else { errors.push('Unexpected API request: ' + p); return route.fulfill({ status: 404, json: {} }); }
    await route.fulfill({ json: body });
  });
  const base = `http://127.0.0.1:${vite.httpServer.address().port}`;
  async function open(kind) {
    await page.goto(base + '/student/' + kind);
    if (kind === 'universities') await page.getByRole('button', { name: 'Programmes and Entry Requirements', exact: true }).click();
    await page.locator('.student-programme-card h3').first().getByText(name, { exact: true }).waitFor();
  }
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const kind of ['universities', 'roadmap']) {
      await open(kind);
      for (const language of ['BM', 'EN']) {
        await page.getByRole('button', { name: language, exact: true }).first().click();
        const cards = page.locator('.student-programme-card');
        assert.equal(await cards.count(), 3);
        const style = await cards.first().evaluate(card => ['h3', 'details', 'summary', 'p'].map(selector => {
          const s = getComputedStyle(card.querySelector(selector));
          return [s.fontSize, s.fontWeight, s.lineHeight, s.margin, s.padding, s.backgroundColor];
        }));
        const key = `${width}-${language}`;
        if (kind === 'universities') styles.set(key, style);
        else assert.deepEqual(style, styles.get(key), 'Shared card styling must match between pages');
        assert.deepEqual(await cards.locator('[data-programme-field=campus] dd').allTextContents(), ['Campus 1', 'Campus 2','Campus 3']);
        for (const card of await cards.all()) {
          assert.equal(await card.locator('[data-programme-field]').count(), 4);
          assert.equal(await card.locator('[data-programme-field=duration] dd').textContent(), language === 'BM' ? '2.5 Tahun' : '2.5 Years');
          const details = card.locator('details[data-programme-field=requirements]');
          if (!await details.evaluate(e => e.open)) await details.locator(':scope > summary').click();
          for(const summary of await details.locator('details > summary').all())if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();
          assert.match(await details.innerText(), /Mathematics/);
          assert.match(await details.innerText(), /Interview required/);
          assert.equal(await page.locator('.education-disclaimer').count(),1);
          assert.match(await page.locator('.education-disclaimer').innerText(),language==='BM'?/EduPath ialah panduan perancangan pendidikan/:/EduPath is an educational planning guide/);
          assert.doesNotMatch(await details.innerText(), /Eligible|Not Eligible|Rejected|Form 3 results/);
          assert.doesNotMatch(await card.innerText(), /HIDDEN/);
          assert.equal(await card.evaluate(e => e.scrollWidth <= e.clientWidth + 1), true);
        }
        const degree=cards.first();
        assert.deepEqual(await degree.locator('.student-programme-route > summary').allTextContents(),language==='BM'?['STPM','Matrikulasi','Asasi','DIPLOMA']:['STPM','Matriculation','Foundation','DIPLOMA']);
        for(const index of [1,2])assert.deepEqual(await cards.nth(index).locator('.student-programme-route > summary').allTextContents(),['SPM']);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, `${kind} ${width} ${language} horizontal overflow`);
        if (process.env.EDUPATH_UI_SCREENSHOTS && language === 'EN') {
          await mkdir(process.env.EDUPATH_UI_SCREENSHOTS, { recursive: true });
          await cards.first().screenshot({ path: path.join(process.env.EDUPATH_UI_SCREENSHOTS, `${kind}-${width}.png`) });
        }
      }
      if (kind === 'roadmap') {
        for (const id of ['roadmap-package', 'roadmap-pathways', 'roadmap-careers']) assert.equal(await page.locator('#' + id).count(), 1);
      }
    }
  }
  name = 'Updated official name';
  await open('universities');
  await open('roadmap');
  assert.equal(await page.locator('.student-programme-card h3').first().textContent(), name);
  failDetail = true;
  await page.reload();
  await page.locator('.student-programme-card details').first().locator('summary').click();
  const retry = page.locator('.student-programme-card').first().getByRole('button', { name: 'Retry', exact: true });
  await retry.waitFor();
  failDetail = false;
  await retry.click();
  await page.locator('.student-programme-card h3').first().getByText(name, { exact: true }).waitFor();
  assert.ok(requests.includes('/courses') && requests.includes('/courses/1'));
  assert.deepEqual(errors, []);
  console.log('PASS: both real page layouts at 360/768/1440 px, BM/EN, four fields, distinct campuses, expandable requirements, refreshed data and retry; no browser runtime errors. API fixtures only; no database writes.');
} finally {
  await browser?.close();
  await vite.close();
}
