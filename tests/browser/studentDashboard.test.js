import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import jwt from 'jsonwebtoken';
import {connectIsolation, readIsolation} from '../../scripts/phase4g-isolation.mjs';
import {V2_VERSION, V2_QUESTIONS} from '../../shared/assessmentV2.js';
import {scoreVersion} from '../../server/assessmentVersions.js';

const marker = process.env.EDUPATH_5C_ISOLATION;
test('dashboard: new and returning students, ties, real activity, navigation and responsive layouts',
  {skip: !marker || process.env.EDUPATH_ISOLATED_PORTS !== 'true', timeout: 240000}, async t => {
    const config = readIsolation(marker);
    const db = await connectIsolation(config);
    t.after(() => db.$disconnect());
    const base = 'http://127.0.0.1:5275';
    const home = base + '/student/dashboard';
    const {email, password, id} = config.accounts[0];
    assert.ok(config.ready && email.endsWith('@example.invalid'));
    const post = async (path, body, token) => {
      const response = await fetch(base + '/api/' + path, {
        method: 'POST', headers: {'Content-Type': 'application/json', ...(token && {Authorization: 'Bearer ' + token})},
        body: JSON.stringify(body)
      });
      assert.ok(response.ok, path + ': ' + response.status);
      return response.json();
    };
    const login = await post('auth/login', {email, password});
    assert.equal(Number(jwt.verify(login.token, config.jwtSecret).sub), id);

    const {chromium} = createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
    const browser = await chromium.launch({channel: 'msedge', headless: true});
    t.after(() => browser.close());
    const page = await browser.newPage({reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(45000);
    const hub = page.locator('.student-dashboard');
    const load = async () => {
      await page.goto(home);
      await hub.locator('.hub-next').waitFor();
    };
    const shot = async name => {
      if (process.env.EDUPATH_DASHBOARD_SCREENSHOTS === 'true') {
        await page.screenshot({path: 'tmp/dashboard-ui/' + name + '.png', fullPage: true});
      }
    };
    const pass = randomUUID() + 'Aa1!';
    const newEmail = randomUUID() + '@example.invalid';
    await post('auth/register', {name: 'Aina Demo', phone: '0000000000',
      email: newEmail, password: pass, confirmPassword: pass, acceptedTerms: true});
    const {token} = await post('auth/login', {email:newEmail,password:pass});
    const userId = Number(jwt.verify(token, config.jwtSecret).sub);
    await page.addInitScript(value => {
      sessionStorage.setItem('edupath-token', value);
      localStorage.setItem('edupath-assessment-language', 'en');
    }, token);
    await load();
    assert.match(await hub.locator('h1').textContent(), /Aina/);
    assert.match(await hub.locator('.hub-progress').innerText(), /0 subjects/);
    assert.equal(await hub.locator('.is-done, time, .hub-interest strong').count(), 0);
    assert.match(await hub.locator('.hub-next').innerText(), /Complete My Profile/);
    assert.match(await hub.locator('.hub-empty').innerText(), /No activity yet/);
    assert.match(await hub.locator('.hub-interest').innerText(), /Complete the assessment/);
    await hub.locator('.hub-strip a[href*="reminders?id="]').first().waitFor();
    await shot('new-student');
    const reminder = hub.locator('.hub-strip a[href*="reminders?id="]').first();
    const reminderUrl = await reminder.getAttribute('href');
    await reminder.press('Enter');
    await page.waitForURL(base + reminderUrl);
    await page.locator('.content h1').first().waitFor();

    const subjects = await db.subject.findMany({orderBy: {id: 'asc'}, take: 5});
    await db.studentProfile.update({where: {userId}, data: {icNumber: 'TEST-' + randomUUID().slice(0, 10),
      dateOfBirth: new Date('2010-05-01'), gender: 'Female', nationality: 'Malaysian'}});
    await db.academicResult.createMany({data: subjects.map(({id}) => ({userId, subjectId: id, grade: 'B'}))});
    const attempt = async fields => {
      const answers = Object.fromEntries(V2_QUESTIONS.map(q => [q.id, fields.includes(q.field) ? 5 : 2]));
      return db.assessmentAttempt.create({data: {userId, questionnaireVersion: V2_VERSION, answers,
        analysis: scoreVersion(V2_VERSION, answers), completedAt: new Date()}});
    };
    await attempt(['ENGINEERING']);
    const api = 'student/course-recommendations/';
    const {snapshot} = await post(api + 'generate', {format: 'unified-v1', request: {mode: 'ASSESSMENT'}}, token);
    const saved = await post(api + 'save', {format: snapshot.version, request: snapshot.request,
      revision: snapshot.revision, preference: null}, token);
    await load();
    assert.equal(await hub.locator('.is-done').count(), 3);
    assert.match(await hub.locator('.hub-progress').innerText(), /5 subjects/);
    assert.equal(await hub.locator('.hub-interest strong').innerText(), 'Engineering');
    assert.equal(await hub.locator('time').count(), 3);
    assert.equal(await hub.locator('.hub-activity a').first().getAttribute('href'), '/student/roadmap/' + saved.id);
    await hub.locator('.hub-journey').evaluate(el => {
      const image = new Image();
      image.src = getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)[1];
      return image.decode();
    });

    for (const [width, height] of [[1440,900],[1024,768],[768,1024],[390,844],[360,800]]) {
      await page.setViewportSize({width, height});
      for (const language of ['BM', 'EN']) {
        await page.locator('.topbar').getByRole('button', {name: language, exact: true}).click();
        await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
        assert.equal(await hub.getAttribute('lang'), language === 'BM' ? 'ms' : 'en');
        assert.equal(await hub.locator('.hub-journey li').count(), 5);
        await shot(language + '-' + width);
        // A long word can split even when the page itself has no overflow.
        assert.ok(await hub.locator('.hub-journey li span').evaluateAll(labels => labels.every(label => {
          const range = document.createRange();
          return [...label.textContent.matchAll(/\S+/g)].every(word => {
            range.setStart(label.firstChild, word.index);
            range.setEnd(label.firstChild, word.index + word[0].length);
            return range.getClientRects().length === 1;
          });
        })), 'Journey words: ' + language + ' at ' + width);
        assert.ok(await hub.evaluate(el => document.documentElement.scrollWidth <= innerWidth &&
          [...el.querySelectorAll('a, li, h1, h2, .hub-panel')].every(node =>
            node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().right <= innerWidth + 1)),
        language + ' at ' + width);
      }
    }
    await page.setViewportSize({width: 1440, height: 900});
    const links = await hub.locator('a').evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
    assert.deepEqual(await hub.locator('.hub-actions a').evaluateAll(nodes => nodes.map(a => a.pathname)),
      ['academic-results', 'career-assessment', 'roadmap', 'reminders'].map(p => '/student/' + p));
    for (const [i, href] of links.entries()) {
      assert.ok(href.startsWith('/student/'));
      await hub.locator('a').nth(i).click();
      await page.waitForURL(base + href);
      await page.locator('.content h1').first().waitFor();
      await load();
    }
    await attempt(['BUSINESS_STUDIES', 'ACCOUNTING']);
    await db.assessmentAttempt.create({data: {userId, activeUserId: userId, questionnaireVersion: V2_VERSION,
      answers: {[V2_QUESTIONS[0].id]: 4}}});
    await load();
    assert.equal(await hub.locator('.hub-interest strong').count(), 2);
    assert.match(await hub.locator('.hub-progress').innerText(), /Draft 7%/);
    assert.match(await hub.locator('.hub-next').innerText(), /Continue Assessment Draft/);
    await page.route('**/api/student/academic-results', route => route.fulfill({status: 503}));
    await load();
    assert.equal(await hub.locator('time').count(), 2);
    assert.match(await hub.locator('.hub-progress').innerText(), /5 subjects/);
    await page.unroute('**/api/student/academic-results');
    await page.route('**/api/student/dashboard', route => route.fulfill({status: 503}), {times: 2});
    await page.reload();
    await hub.getByRole('alert').waitFor();
    await page.unroute('**/api/student/dashboard');
    await hub.getByRole('button', {name: 'Retry'}).click();
    await hub.locator('.hub-next').waitFor();
    assert.deepEqual(errors, []);
  });
