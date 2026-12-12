// Real committed MySQL records, exclusively in a newly created isolated DB.
// No production user queries/writes. No DROP/reset/reseed of any database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createIsolation, connectIsolation, root } from '../../scripts/phase4g-isolation.mjs';
import { V2_FIELDS, V2_QUESTIONS } from '../../shared/assessmentV2.js';

test('isolated MySQL: real committed Save survives process restart, concurrent writers, ownership and PDF', {
  skip: process.env.RUN_EDUPATH_PHASE4G !== 'true', timeout: 240000
}, async () => {
  const { config, manifestPath } = await createIsolation();
  const db = await connectIsolation(config), processes = new Set(), out = resolve(root, 'docs/phase4g'); mkdirSync(out, { recursive: true });
  const report = { isolation: 'FRESH_SEPARATE_MYSQL_DATABASE', productionStudentDatabaseWrites: 0, coverage: {}, checks: [] };
  const start = async (ml = true) => {
    const child = fork(resolve(root, 'scripts/phase4g-server.mjs'), [manifestPath], {
      cwd: root, env: { ...process.env, PORT: '0', EDUPATH_DEMO_ML: String(ml) },
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true
    }); processes.add(child);
    const ready = await new Promise((yes, no) => {
      const timer = setTimeout(() => no(Error('Isolated API startup timed out')), 15000);
      child.once('error', e => { clearTimeout(timer); no(e); });
      child.once('exit', () => { clearTimeout(timer); no(Error('Isolated API exited before ready')); });
      child.once('message', m => { clearTimeout(timer); m.event === 'ready' ? yes(m) : no(Error('Unexpected child status')); });
    });
    return { child, base: 'http://127.0.0.1:' + ready.port + '/api' };
  };
  const stop = async server => { const exited = once(server.child, 'exit'); server.child.send('stop'); await exited; processes.delete(server.child); };
  let token;
  const call = async (server, path, body, auth = token, method = body === undefined ? 'GET' : 'POST') => {
    const r = await fetch(server.base + path, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: r.status, data: await r.json() };
  };
  const ok = async (...args) => { const r = await call(...args); assert.ok([200, 201].includes(r.status), JSON.stringify({ status: r.status, message: r.data.message })); return r.data; };
  const prefix = '/student/course-recommendations/';
  try {
    let a = await start(); const owner = config.accounts[0], other = config.accounts[1];
    const login = await ok(a, '/auth/login', { email: owner.email, password: owner.password }, null);
    assert.equal(login.user.password, undefined); token = login.token;
    const otherToken = (await ok(a, '/auth/login', { email: other.email, password: other.password }, null)).token;
    const pilots = JSON.parse(readFileSync(resolve(root, 'machine_learning/five_field_experiment_v1/run-v1/source.json'))).profiles;
    const expected = new Set(pilots.map(p => `${p.recordedFacts.programmeId}/${p.recordedFacts.offeringId}`)), actual = new Set();
    for (const selectedField of V2_FIELDS) {
      const p = (await ok(a, prefix + 'preview', { mode: 'CUSTOM', selectedField, experimentalRanking: true })).preview;
      assert.equal(p.selection.field, selectedField); assert.equal(p.ranking.modelInvoked, true);
      assert.equal(new Set(p.courses.map(c => c.programmeId)).size, p.courses.length);
      assert.equal(p.courses.length, ['ICT', 'ACCOUNTING'].includes(selectedField) ? 2 : 3);
      report.coverage[selectedField] = p.courses.map(c => ({ programmeId: c.programmeId, offeringId: c.experimental.recommendedOfferingId }));
      p.courses.forEach(c => actual.add(`${c.programmeId}/${c.experimental.recommendedOfferingId}`));
    }
    assert.deepEqual(actual, expected);
    assert.equal(await db.assessmentAttempt.count({ where: { userId: owner.id } }), 0);
    const request = { mode: 'CUSTOM', selectedField: 'COMPUTING', experimentalRanking: true };
    const p = (await ok(a, prefix + 'preview', request)).preview;
    const input = { request, programmeId: 414, offeringId: 376, revision: p.revision };
    const snapshot = (await ok(a, prefix + 'generate', input)).snapshot;
    const payload = { ...input, revision: snapshot.revision };
    const b = await start();
    const simultaneous = await Promise.all([call(a, prefix + 'save', payload), call(b, prefix + 'save', payload)]);
    assert.ok(simultaneous.some(r => r.status === 201));
    assert.ok(simultaneous.every(r => [200, 201, 409].includes(r.status)));
    const saved = await ok(a, prefix + 'save', payload);
    assert.equal(saved.reused, true); assert.equal(await db.recommendation.count({ where: { userId: owner.id } }), 1);
    const original = await db.recommendation.findUnique({ where: { id: saved.id } });
    assert.deepEqual(original.decisionTrace.courseRoadmap, snapshot);
    const oldPid = a.child.pid;
    await stop(a); await stop(b); await db.$disconnect();
    a = await start(); assert.notEqual(a.child.pid, oldPid);
    const historical = await ok(a, '/student/recommendations/' + saved.id);
    assert.deepEqual(historical.recommendation.decisionTrace.courseRoadmap, snapshot);
    const after = await ok(a, prefix + 'save', payload); assert.equal(after.id, saved.id); assert.equal(after.reused, true);
    assert.equal((await call(a, '/student/recommendations/' + saved.id, undefined, otherToken)).status, 404);
    assert.equal((await call(a, '/student/recommendations/' + saved.id + '/download', undefined, otherToken)).status, 404);
    const pdf = await fetch(a.base + '/student/recommendations/' + saved.id + '/download', { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(pdf.status, 200); const bytes = Buffer.from(await pdf.arrayBuffer()); assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
    writeFileSync(resolve(out, 'persistent-course.pdf'), bytes);
    report.checks.push('Two actual Express processes/connections save concurrently; one committed record; restart both processes; identical snapshot/ID on retry; other owner denied; PDF downloaded after restart');

    const subjects = await db.subject.findMany(), grades = async values => {
      for (const [i, code] of ['MATH', 'SCI', 'BI', 'BM', 'HIST'].entries()) await db.academicResult.update({
        where: { userId_subjectId: { userId: owner.id, subjectId: subjects.find(s => s.code === code).id } }, data: { grade: values[i] }
      });
    };
    for (const selectedField of ['COMPUTING', 'BUSINESS_STUDIES']) {
      const body = { mode: 'CUSTOM', selectedField, experimentalRanking: true };
      await grades(['A', 'E', 'C', 'C', 'B']); const first = (await ok(a, prefix + 'preview', body)).preview;
      await grades(selectedField === 'COMPUTING' ? ['C', 'A', 'C', 'C', 'B'] : ['C', 'C', 'A', 'A', 'B']);
      const second = (await ok(a, prefix + 'preview', body)).preview;
      assert.equal(first.selection.field, selectedField); assert.equal(second.selection.field, selectedField);
      const ranks = preview => preview.courses.map(c => [c.programmeId, c.experimental.modelTierRank]);
      assert.notDeepEqual(ranks(first), ranks(second));
    }
    // Current assessment submitted through the real API, not a fabricated analysis.
    let attempt = (await ok(a, '/student/assessments', {})).attempt;
    const answers = Object.fromEntries(V2_QUESTIONS.map(q => [q.id, q.field === 'BUSINESS_STUDIES' ? 5 : 2]));
    attempt = (await ok(a, '/student/assessments/' + attempt.id, { answers, position: 15, revision: attempt.revision }, token, 'PUT')).attempt;
    await ok(a, '/student/assessments/' + attempt.id + '/submit', { revision: attempt.revision });
    assert.equal((await ok(a, prefix + 'preview', { mode: 'ASSESSMENT', experimentalRanking: true })).preview.selection.field, 'BUSINESS_STUDIES');
    await grades(['F', 'F', 'F', 'F', 'F']);
    assert.equal((await ok(a, prefix + 'preview', { mode: 'ASSESSMENT', experimentalRanking: true })).preview.selection.field, 'BUSINESS_STUDIES');
    assert.deepEqual(await db.recommendation.findUnique({ where: { id: saved.id } }), original);
    await stop(a); a = await start(false);
    assert.deepEqual((await ok(a, '/student/recommendations/' + saved.id)).recommendation.decisionTrace.courseRoadmap, snapshot);
    const disabled = await call(a, prefix + 'preview', request);
    assert.equal(disabled.status, 404);
    assert.equal(disabled.data.code, 'COURSE_PREVIEW_ML_DISABLED');
    report.checks.push('All 13 pilot identities; CUSTOM requires no assessment; real Computing/Business grade-sensitive ranks; submitted assessment selects field independently; stored history unchanged; ML-off history readable');
    report.status = 'PASS'; report.backendProcessRestartVerified = true; report.mysqlServiceRestartTested = false;
    report.concurrentStatuses = simultaneous.map(r => r.status);
    // Private marker is retained locally so this isolated fixture can be inspected.
    console.log('Disposable test database retained; private marker: ' + manifestPath);
  } catch (e) { report.status = 'FAIL'; throw e; }
  finally {
    for (const child of processes) if (child.exitCode === null) { const done = once(child, 'exit'); child.send('stop'); await done; }
    await db.$disconnect(); writeFileSync(resolve(out, 'persistence-results.json'), JSON.stringify(report, null, 2) + '\n');
  }
});
