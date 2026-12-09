import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
test('public login distributes no demo credential autofill', () => {
  const auth = read('src/App.jsx').split('function AuthPage(')[1].split('\nfunction ')[0];
  assert.ok(auth.includes("'/auth/login'"));
  assert.ok(auth.includes("'/auth/register'"));
  assert.doesNotMatch(auth, /const demo\s*=|demo-login/);
});
test('environment example and live admin check require user-supplied credentials', () => {
  assert.match(read('.env.example'), /YOUR_MYSQL_USER:YOUR_MYSQL_PASSWORD/);
  assert.match(read('scripts/test-admin-workspace.js'), /const password=process\.env\.EDUPATH_TEST_ADMIN_PASSWORD;/);
  assert.match(read('scripts/test-admin-workspace.js'), /if\(password && await bcrypt\.compare/);
});
test('public ignore rules protect private evidence without excluding Prisma migrations', () => {
  const rules = read('.gitignore').split(/\r?\n/);
  for (const p of ['.env.*','!.env.example','local-revisions/','/tmp/','/profile-input.json','/machine_learning/five_field_experiment_v1/run-v1/source.json']) assert.ok(rules.includes(p));
  assert.equal(rules.includes('*.sql'), false);
  assert.equal(rules.includes('/prisma/'), false);
});
