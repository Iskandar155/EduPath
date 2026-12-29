// Run only against a validated disposable EduPath database and its matching dev pair.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import jwt from 'jsonwebtoken';
import {connectIsolation, readIsolation} from '../../scripts/phase4g-isolation.mjs';

const marker = process.env.EDUPATH_5C_ISOLATION;
test('auth: responsive forms, English and BM, role redirects and student-only registration',
  {skip: !marker || process.env.EDUPATH_ISOLATED_PORTS !== 'true', timeout: 180000}, async t => {
    const config = readIsolation(marker);
    assert.ok(config.ready && config.accounts.every(a => a.email.endsWith('@example.invalid')));
    const db = await connectIsolation(config);
    t.after(() => db.$disconnect());
    const base = 'http://127.0.0.1:5275';
    const [student, , admin] = config.accounts;

    // Verify the server's fixture-specific signing key and identity before any registration.
    const probe = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({email: student.email, password: student.password})
    });
    assert.equal(probe.status, 200);
    assert.equal(Number(jwt.verify((await probe.json()).token, config.jwtSecret).sub), student.id);

    // HTML and the proxy can be healthy before Vite finishes its cold module
    // transforms. Require real JavaScript, not the SPA's HTML fallback.
    for (const path of ['/src/main.jsx', '/src/App.jsx']) {
      const module = await fetch(base + path);
      assert.equal(module.status, 200, path);
      assert.match(module.headers.get('content-type') ?? '', /javascript/i);
      assert.ok((await module.text()).trim(), path);
    }

    const {chromium} = createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE || 'playwright');
    const browser = await chromium.launch({channel: 'msedge', headless: true});
    t.after(() => browser.close());
    const page = await browser.newPage({reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.name));
    const button = name => page.getByRole('button', {name, exact: true});
    const field = name => page.locator('input[name="' + name + '"]');
    const status = async (endpoint, action) => {
      const response = page.waitForResponse(r => r.url() === base + '/api/auth/' + endpoint);
      await action();
      return (await response).status();
    };

    for (const screen of ['login', 'register']) {
      await page.goto(base + '/' + screen);
      for (const [width, height] of [[1440,900], [1024,768], [768,1024], [390,844], [360,800]]) {
        await page.setViewportSize({width, height});
        for (const language of ['BM', 'EN']) {
          await button(language).click();
          await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
          assert.equal(await page.locator('main').getAttribute('lang'), language === 'BM' ? 'ms' : 'en');
          assert.equal(await page.locator('.brand-logo img').getAttribute('src'), '/images/edupath-logo.jpg');
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('input, button, a')].every(el => {
              const rect = el.getBoundingClientRect();
              return rect.left >= 0 && rect.right <= innerWidth + 1 && rect.width > 0;
            })), screen + ' controls at ' + width);
          assert.equal(await field('email').evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
          if (process.env.EDUPATH_AUTH_SCREENSHOTS === 'true') {
            await page.screenshot({path: 'tmp/auth-ui/' + screen + '-' + language + '-' + width + '.png', fullPage: true});
          }
        }
      }
    }

    await page.getByRole('link', {name: 'Login'}).click();
    await field('email').fill(student.email);
    await field('password').fill(randomUUID());
    await button('Show Password').press('Enter');
    assert.equal(await field('password').getAttribute('type'), 'text');
    await button('Hide Password').click();
    assert.equal(await status('login', () => field('password').press('Enter')), 401);
    await page.getByText('Invalid email address or password.').waitFor();
    await button('BM').click();
    assert.match(await page.getByRole('alert').innerText(), /tidak sah/);
    await button('EN').click();
    await page.getByRole('link', {name: 'Register'}).click();
    assert.equal(await field('password').inputValue(), '');
    assert.equal(await field('role').isEditable(), false);
    assert.equal(await field('role').inputValue(), 'Student');
    assert.equal(await page.locator('select').count(), 0);

    const data = {
      name: 'Synthetic Registration', email: randomUUID() + '@example.invalid', phone: '0000000000',
      password: randomUUID(), acceptedTerms: true
    };
    const rejected = await page.request.post(base + '/api/auth/register', {
      data: {...data, confirmPassword: data.password, role: 'ADMIN'}
    });
    assert.equal(rejected.status(), 403);
    assert.equal(await db.user.count({where: {email: data.email}}), 0);

    for (const name of ['name', 'phone', 'email', 'password']) await field(name).fill(data[name]);
    await field('confirmPassword').fill(randomUUID());
    await button('Show Confirm Password').click();
    assert.equal(await field('password').getAttribute('type'), 'password');
    await button('Hide Confirm Password').click();
    assert.ok(await field('acceptedTerms').evaluate(el => el.validity.valueMissing));
    await field('acceptedTerms').check();
    const register = () => status('register', () => button('Register').click());
    assert.equal(await register(), 422);
    await page.getByText('Passwords do not match.').waitFor();
    await field('confirmPassword').fill(data.password);
    await field('email').fill(student.email);
    assert.equal(await register(), 202);
    await page.getByText('Registration request processed. Please sign in.').waitFor();
    assert.equal(await db.user.count({where:{email:student.email}}),1);
    await page.getByRole('link', {name: 'Register'}).click();
    for (const name of ['name','phone','password']) await field(name).fill(data[name]);
    await field('confirmPassword').fill(data.password);
    await field('acceptedTerms').check();
    await field('email').fill(data.email);
    assert.equal(await register(), 202);
    await page.getByText('Registration request processed. Please sign in.').waitFor();
    await field('email').fill(data.email);
    await field('password').fill(data.password);
    await button('Login').click();
    await page.waitForURL('**/student/dashboard');
    const created = await db.user.findUnique({where: {email: data.email}, select: {role: true}});
    assert.equal(created.role, 'STUDENT');
    assert.ok(await page.evaluate(() => Boolean(sessionStorage.getItem('edupath-token')) && !localStorage.getItem('edupath-token')));

    for (const [account, role] of [[student, 'student'], [admin, 'admin']]) {
      const fresh = await browser.newPage();
      await fresh.goto(base + '/login');
      await fresh.getByRole('button', {name: 'EN', exact: true}).click();
      await fresh.getByLabel('Email Address', {exact: true}).fill(account.email);
      await fresh.getByLabel('Password', {exact: true}).fill(account.password);
      if (role === 'student') await fresh.getByLabel('Remember me').check();
      await fresh.getByRole('button', {name: 'Login', exact: true}).click();
      await fresh.waitForURL('**/' + role + '/dashboard');
      assert.equal(await fresh.evaluate(() => Boolean(localStorage.getItem('edupath-token'))), role === 'student');
      await fresh.close();
    }
    assert.deepEqual(errors, []);
  });
