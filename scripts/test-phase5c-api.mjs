import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { rm } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../server/index.js';

const database = process.argv[2];
if (!/^edupath_phase5b_[a-f0-9]{12}$/.test(database || '')) {
  throw new Error('Refusing API integration tests: pass a named Phase 5B isolated database.');
}
const source = new URL(process.env.DATABASE_URL);
const normalDatabase = decodeURIComponent(source.pathname.slice(1));
if (database === normalDatabase || database === 'edupath') throw new Error('Refusing to test against the development database.');
source.pathname = '/' + database;
const db = new PrismaClient({ datasourceUrl: source.href });
const secret = crypto.randomBytes(32).toString('hex');
const tokenFor = (id) => jwt.sign({ sub: id, role: 'STUDENT' }, secret, { expiresIn: '10m' });
const createdUsers = [];
const createdSubjects = [];
const createStudent = async (label) => {
  const testPassword = 'T1!' + crypto.randomUUID();
  const user = await db.user.create({ data: {
    name: `Phase 5C ${label}`, email: `phase5c-${crypto.randomUUID()}@example.invalid`,
    password: await bcrypt.hash(testPassword, 4), role: 'STUDENT', studentProfile: { create: { studentId: `P5C${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}` } }
  } });
  createdUsers.push(user.id);
  return { ...user, testPassword, token: tokenFor(user.id) };
};
const request = async (base, path, { method = 'GET', token, body, rawBody } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body || rawBody ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : rawBody ? { body: rawBody } : {})
  });
  let data = null;
  if (response.status !== 204) data = await response.json();
  return { status: response.status, data };
};
const start = async (prisma = db) => {
  const uploadsDir = path.join(os.tmpdir(), `edupath-phase5c-api-${crypto.randomUUID()}`);
  const app = createApp(prisma, { jwtSecret: secret, uploadsDir, courseRecommendationPreviewEnabled: false });
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    instance.once('error', reject);
  });
  return { base: `http://127.0.0.1:${server.address().port}`, close: async () => {
    await new Promise((resolve, reject) => server.close((e) => e ? reject(e) : resolve()));
    await rm(uploadsDir, { recursive: true, force: true });
  } };
};
const record = (name, result) => console.log(`${result ? 'PASS' : 'FAIL'} ${name}`);
let api;
let rollbackApi;
let passed = 0;
const check = (name, condition) => { assert.ok(condition, name); passed++; record(name, true); };

try {
  await db.$connect();
  const [identity] = await db.$queryRaw`SELECT DATABASE() AS dbName`;
  if (identity.dbName !== database) throw new Error(`Isolation mismatch: connected to ${identity.dbName}`);
  let math = await db.subject.findUnique({ where: { code: 'MATH' } });
  if (!math) { math = await db.subject.create({ data: { code: 'MATH', name: 'Mathematics', category: 'Common' } }); createdSubjects.push(math.id); }
  let science = await db.subject.findUnique({ where: { code: 'SCI' } });
  if (!science) { science = await db.subject.create({ data: { code: 'SCI', name: 'Science', category: 'Common' } }); createdSubjects.push(science.id); }
  api = await start();

  const student = await createStudent('Primary');
  const other = await createStudent('Other owner');
  const empty = await createStudent('Empty history');
  const login = await request(api.base, '/api/auth/login', { method: 'POST', body: { email: student.email, password: student.testPassword } });
  check('isolated synthetic student can log in and receives an authenticated session', login.status === 200 && login.data.token && login.data.user.id === student.id);
  const unauthenticated = await request(api.base, '/api/student/academic-results/history');
  check('unauthenticated history request rejected', unauthenticated.status === 401);
  const emptyHistory = await request(api.base, '/api/student/academic-results/history', { token: empty.token });
  check('empty history returns an empty list', emptyHistory.status === 200 && emptyHistory.data.snapshots.length === 0 && emptyHistory.data.nextCursor === null);

  let response = await request(api.base, '/api/student/academic-results', { method: 'POST', token: student.token, body: { subjectId: math.id, grade: 'A' } });
  check('adding a supported grade creates first result and snapshot', response.status === 201 && response.data.subjects.some((x) => x.resultId && x.grade === 'A'));
  let snapshots = (await request(api.base, '/api/student/academic-results/history', { token: student.token })).data.snapshots;
  check('first snapshot contains complete subject identity and genuine grade, no fabricated marks', snapshots.length === 1 && snapshots[0].items[0].subjectId === math.id && snapshots[0].items[0].subjectCode === 'MATH' && snapshots[0].items[0].subjectName === math.name && snapshots[0].items[0].grade === 'A' && !('marks' in snapshots[0].items[0]));
  const firstId = snapshots[0].id;

  response = await request(api.base, '/api/student/academic-results', { method: 'POST', token: student.token, body: { subjectId: science.id, grade: 'B+' } });
  check('adding another subject creates a complete state snapshot', response.status === 201);
  response = await request(api.base, '/api/student/academic-results', { method: 'PUT', token: student.token, body: { results: [{ subjectId: science.id, grade: 'B+' }, { subjectId: math.id, grade: 'A' }] } });
  snapshots = (await request(api.base, '/api/student/academic-results/history', { token: student.token })).data.snapshots;
  check('unchanged save and subject ordering alone do not duplicate snapshots', response.status === 200 && snapshots.length === 2);
  const beforeInvalid = snapshots.length;
  response = await request(api.base, '/api/student/academic-results', { method: 'PUT', token: student.token, body: { results: [{ subjectId: math.id, grade: 'Z' }, { subjectId: science.id, grade: 'B+' }] } });
  snapshots = (await request(api.base, '/api/student/academic-results/history', { token: student.token })).data.snapshots;
  check('invalid grade mutation is rejected and creates no snapshot', response.status === 422 && snapshots.length === beforeInvalid);

  response = await request(api.base, '/api/student/academic-results', { method: 'PUT', token: student.token, body: { results: [{ subjectId: math.id, grade: 'A-' }, { subjectId: science.id, grade: 'B+' }] } });
  check('editing a grade creates a new snapshot', response.status === 200);
  let firstDetail = await request(api.base, `/api/student/academic-results/history/${firstId}`, { token: student.token });
  check('older snapshot remains immutable after later edit', firstDetail.status === 200 && firstDetail.data.snapshot.items.find((x) => x.subjectCode === 'MATH').grade === 'A');

  response = await request(api.base, `/api/student/academic-results/${science.id}`, { method: 'DELETE', token: student.token });
  check('deleting one subject creates a snapshot of remaining state', response.status === 200 && response.data.subjects.length === 1);
  response = await request(api.base, `/api/student/academic-results/${math.id}`, { method: 'DELETE', token: student.token });
  check('deleting final subject records the supported empty state', response.status === 200 && response.data.subjects.length === 0);
  snapshots = (await request(api.base, '/api/student/academic-results/history', { token: student.token })).data.snapshots;
  check('final deletion snapshot stores an empty items array', snapshots[0].items.length === 0);

  const page1 = await request(api.base, '/api/student/academic-results/history?limit=2', { token: student.token });
  const page2 = await request(api.base, `/api/student/academic-results/history?limit=2&cursor=${page1.data.nextCursor}`, { token: student.token });
  check('history uses reverse chronological order and cursor pagination', page1.status === 200 && page1.data.snapshots.length === 2 && page1.data.nextCursor && page2.data.snapshots.length === 2 && page1.data.snapshots[0].createdAt >= page1.data.snapshots[1].createdAt && page1.data.snapshots[0].id > page1.data.snapshots[1].id);
  const foreign = await request(api.base, `/api/student/academic-results/history/${page1.data.snapshots[0].id}`, { token: other.token });
  check('another student cannot access snapshot details', foreign.status === 404);
  check('invalid snapshot identifier is rejected', (await request(api.base, '/api/student/academic-results/history/not-an-id', { token: student.token })).status === 422);
  const detail = await request(api.base, `/api/student/academic-results/history/${page1.data.snapshots[0].id}`, { token: student.token });
  check('history detail returns exact owner-scoped snapshot', detail.status === 200 && detail.data.snapshot.id === page1.data.snapshots[0].id);

  const admin = await createStudent('Retention administrator');
  await db.user.update({where:{id:admin.id},data:{role:'ADMIN'}});
  const remove = (id,token=admin.token,base=api.base) =>
    request(base,'/api/admin/students/'+id,{method:'DELETE',token});
  const history = () => db.academicResultSnapshot.findMany({where:{userId:student.id},orderBy:{id:'asc'}});
  const prior = await history();
  assert.equal(await db.academicResult.count({where:{userId:student.id}}),0);
  check('snapshot-only history blocks administrator deletion',(await remove(student.id)).status===409);
  assert.deepEqual(await history(),prior);
  check('rejected deletion preserves owner and history',prior.length>0 && !!await db.user.findUnique({where:{id:student.id}}));
  const disposable = await createStudent('Disposable');
  check('unauthenticated deletion denied',(await remove(disposable.id,null)).status===401);
  check('cross-student deletion denied',(await remove(disposable.id,other.token)).status===403);
  check('self deletion denied',(await remove(disposable.id,disposable.token)).status===403);
  check('empty student deletion allowed',(await remove(disposable.id)).status===204 && !await db.user.findUnique({where:{id:disposable.id}}));
  createdUsers.splice(createdUsers.indexOf(disposable.id),1);
  const currentOnly=await createStudent('Current only');
  const row=await db.academicResult.create({data:{userId:currentOnly.id,subjectId:math.id,grade:'A'}});
  check('current results alone block deletion',(await remove(currentOnly.id)).status===409);
  assert.deepEqual(await db.academicResult.findUnique({where:{id:row.id}}),row);

  // Hold the uncommitted snapshot's FK lock until the real admin transaction
  // dispatches its locking SELECT on a second connection.
  const racing=await createStudent('Concurrent history');
  const started=Promise.withResolvers();
  const observed=new Proxy(db,{get(target,key){
    if(key!=='$transaction')return target[key];
    return (fn,options)=>target.$transaction(tx=>fn(new Proxy(tx,{get(client,field){
      if(field!=='$queryRaw')return client[field];
      return async (...args)=>{
        const pending=client.$queryRaw(...args).then(rows=>rows);
        started.resolve();
        return pending;
      };
    }})),options);
  }});
  const raceApi=await start(observed);
  let deletion;
  try {
    const snapshot=await db.$transaction(async tx=>{
      const inserted=await tx.academicResultSnapshot.create({data:{userId:racing.id,items:[]}});
      deletion=remove(racing.id,admin.token,raceApi.base);
      await Promise.race([started.promise,deletion.then(()=>{throw Error('Delete did not lock parent');})]);
      return inserted;
    });
    check('concurrent committed snapshot blocks deletion',(await deletion).status===409);
    assert.deepEqual(await db.academicResultSnapshot.findUnique({where:{id:snapshot.id}}),snapshot);
  } finally { await raceApi.close(); }
  await assert.rejects(db.academicResultSnapshot.create({data:{userId:disposable.id,items:[]}}),{code:'P2003'});
  check('deleted parent cannot acquire orphan history',await db.academicResultSnapshot.count({where:{userId:disposable.id}})===0);

  // The real route is used; this proxy injects only a snapshot-write failure inside its transaction.
  const failingPrisma = new Proxy(db, { get(target, key) {
    if (key !== '$transaction') { const value = Reflect.get(target, key, target); return typeof value === 'function' ? value.bind(target) : value; }
    return (callback, options) => target.$transaction((tx) => callback(new Proxy(tx, { get(transaction, field) {
      if (field === 'academicResultSnapshot') return new Proxy(tx.academicResultSnapshot, { get(delegate, operation) {
        if (operation === 'create') return async () => { throw Object.assign(new Error('injected isolated snapshot failure'), { code: 'TEST_SNAPSHOT_WRITE_FAILURE' }); };
        const value = Reflect.get(delegate, operation, delegate); return typeof value === 'function' ? value.bind(delegate) : value;
      } });
      const value = Reflect.get(tx, field, tx); return typeof value === 'function' ? value.bind(tx) : value;
    } })), options);
  } });
  rollbackApi = await start(failingPrisma);
  response = await request(rollbackApi.base, '/api/student/academic-results', { method: 'POST', token: empty.token, body: { subjectId: math.id, grade: 'C+' } });
  check('snapshot write failure returns server failure', response.status === 500);
  check('snapshot failure rolls back current result mutation', await db.academicResult.count({ where: { userId: empty.id } }) === 0);
  await rollbackApi.close(); rollbackApi = null;

  // Two concurrent valid grade writes must serialize/retry rather than lose history.
  await request(api.base, '/api/student/academic-results', { method: 'POST', token: student.token, body: { subjectId: math.id, grade: 'B' } });
  const concurrent = await Promise.all([
    request(api.base, '/api/student/academic-results', { method: 'PUT', token: student.token, body: { results: [{ subjectId: math.id, grade: 'B+' }] } }),
    request(api.base, '/api/student/academic-results', { method: 'PUT', token: student.token, body: { results: [{ subjectId: math.id, grade: 'A-' }] } })
  ]);
  check('concurrent updates both complete through serializable retry', concurrent.every((r) => r.status === 200));
  const concurrentState = await db.academicResult.findUnique({ where: { userId_subjectId: { userId: student.id, subjectId: math.id } } });
  snapshots = (await request(api.base, '/api/student/academic-results/history', { token: student.token })).data.snapshots;
  check('concurrent update state is represented by latest immutable snapshot', snapshots[0].items.some((x) => x.subjectId === math.id && x.grade === concurrentState.grade));

  // Stored JSON corruption is rejected at read time rather than returned as trusted history.
  await db.academicResultSnapshot.update({ where: { id: snapshots[0].id }, data: { items: [{ subjectId: math.id, subjectCode: 'MATH', subjectName: math.name, grade: 'XYZ' }] } });
  response = await request(api.base, `/api/student/academic-results/history/${snapshots[0].id}`, { token: student.token });
  check('malformed stored snapshot JSON is rejected by response validation', response.status === 422);
  console.log(`Phase 5C isolated API integration: ${passed}/${passed} checks passed.`);
} finally {
  if (rollbackApi) await rollbackApi.close();
  if (api) await api.close();
  for (const userId of createdUsers.reverse()) await db.user.delete({ where: { id: userId } }).catch(() => {});
  for (const subjectId of createdSubjects.reverse()) await db.subject.delete({ where: { id: subjectId } }).catch(() => {});
  await db.$disconnect();
}
