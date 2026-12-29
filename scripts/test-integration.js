// Real MySQL tests. All database writes are rolled back, including on failure.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient, Prisma } from '@prisma/client';
import { createApp } from '../server/index.js';
import { GRADES } from '../shared/academics.js';
import { assessmentIntegrationCases } from './assessment-integration-cases.js';
import { catalogueIntegrationCases } from './catalogue-integration-cases.js';
import { requirementsIntegrationCases } from './requirements-integration-cases.js';
import { courseDetailsIntegrationCases } from './course-details-integration-cases.js';
import { approveRollbackFixtures, approvalIntegrationCases } from './approval-integration-cases.js';
import { currentCatalogueIntegrationCases } from './current-catalogue-integration-cases.js';
import {referenceAdminIntegrationCases} from './reference-admin-integration-cases.js';
import { ROADMAP_VERSION } from '../shared/roadmap.js';
import { isReferenceVisible } from '../server/catalogueVisibility.js';
import { V2_QUESTIONS, V2_VERSION } from '../shared/assessmentV2.js';
const prisma = new PrismaClient({log:[{emit:'event',level:'error'}]});
// Report safe driver diagnostics without SQL, parameters, user data or secrets.
prisma.$on('error',event=>{
  const message=event.message||'';
  const driverCode=/code:\s*(\d+)/.exec(message)?.[1]||null;
  const categories=['Out of sort memory','max_allowed_packet','Transaction already closed','prepared statement','Connection reset','timed out'].filter(s=>message.toLowerCase().includes(s.toLowerCase()));
  if(driverCode||categories.length)console.error('Database diagnostic:',JSON.stringify({driverCode,categories}));
});
const uploadDirectory = await mkdtemp(path.join(os.tmpdir(), 'edupath-integration-'));
const rollback = new Error('ROLLBACK_TEST_FIXTURES');
const secret = randomUUID() + randomUUID();
const password = 'T1!' + randomUUID();
let checks = 0;
let server;
async function fingerprint() {
  const hash = createHash('sha256');
  for (const model of Prisma.dmmf.datamodel.models) {
    const key = model.name[0].toLowerCase() + model.name.slice(1);
    hash.update(JSON.stringify(await prisma[key].findMany({ orderBy: { [model.fields.find(field => field.isId).name]: 'asc' } })));
  }
  return hash.digest('hex');
}
try {
  const before = await fingerprint();
  try {
    await prisma.$transaction(async (tx) => {
      const db = new Proxy(tx, { get(target, key) {
        // Keep every HTTP operation on the outer rollback-only transaction.
        // Prisma/MySQL does not support nested SAVEPOINT prepared statements.
        if (key === '$transaction') return (operations) => typeof operations === 'function' ? operations(db) : Promise.all(operations);
        const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
      } });
      server = createApp(db, { jwtSecret: secret, uploadsDir: uploadDirectory }).listen(0, '127.0.0.1');
      await new Promise((resolve) => server.once('listening', resolve));
      const base = `http://127.0.0.1:${server.address().port}/api`;
      async function request(route, { token, method = 'GET', body, expected = 200, raw, headers = {} } = {}) {
        const response = await fetch(base + route, { method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
        const type = response.headers.get('content-type') || '';
        const data = type.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer());
        assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, received ${response.status}; ${data?.message || ''}`);
        if (type.includes('application/json')) assert.ok(!/"password"\s*:\s*"/.test(JSON.stringify(data)), 'Password values must not be returned (validation field names are permitted)');
        checks++;
        return data;
      }
      const admin = await tx.user.create({ data: { name: 'Integration Admin', email: `admin-${randomUUID()}@example.invalid`, role: 'ADMIN', password: await bcrypt.hash(password, 12) } });
      const adminLogin = await request('/auth/login', { method: 'POST', body: { email: admin.email.toUpperCase(), password } });
      const adminToken = adminLogin.token;
      const email = `student-${randomUUID()}@example.invalid`;
      const accepted = await request('/auth/register', { method: 'POST', expected: 202, body: { name: 'Integration Student', email: ' ' + email.toUpperCase() + ' ', password, confirmPassword: password, phone: '+12025550100', acceptedTerms: true } });
      assert.ok(!accepted.token && !accepted.user);
      const student = await request('/auth/login',{method:'POST',body:{email,password}});
      let token = student.token;
      await currentCatalogueIntegrationCases({ request, db, token });
      await approveRollbackFixtures(db);
      assert.equal(student.user.email, email);
      const stored = await tx.user.findUnique({ where: { id: student.user.id } });
      assert.notEqual(stored.password, password); assert.equal(await bcrypt.compare(password, stored.password), true);
      assert.deepEqual(await request('/auth/register', { method: 'POST', expected: 202, body: { name: 'Duplicate', email, password, confirmPassword: password, phone: '+12025550100', acceptedTerms: true } }), accepted);
      await request('/auth/register', { method: 'POST', expected: 422, body: { email: 'invalid' } });
      await request('/auth/register', { method: 'POST', expected: 403, body: { name: 'No Admin', email: 'no-admin@example.invalid', password, confirmPassword: password, phone: '+12025550100', acceptedTerms: true, role: 'ADMIN' } });
      await request('/auth/login', { method: 'POST', expected: 401, body: { email, password: 'wrong' } });
      await request('/auth/login', { method: 'POST', body: { email: ' ' + email.toUpperCase() + ' ', password } });
      await request('/student/profile', { expected: 401 });
      await request('/student/profile', { token: 'bad-token', expected: 401 });
      await request('/student/profile', { token: jwt.sign({ sub: student.user.id }, secret, { expiresIn: -1 }), expected: 401 });
      await request('/admin/dashboard', { token, expected: 403 });
      await request('/student/dashboard', { token: adminToken, expected: 403 });
      const empty = await request('/student/recommendations/latest', { token }); assert.equal(empty.recommendation, null);
      assert.equal((await request('/student/recommendations', { token })).recommendations.length, 0);
      const rows = () => db.recommendation.findMany({where:{userId:student.user.id},orderBy:{id:'asc'}});
      const retired = async () => {
        const prior = await rows();
        const rejected = await request('/student/recommendations/generate', {token,method:'POST',expected:409});
        assert.equal(rejected.code,'ROADMAP_REQUIRED');
        assert.deepEqual(await rows(),prior,'Retired endpoint must leave all student recommendations intact');
      };
      const current = async () => (await request('/student/roadmaps/current',{token})).roadmaps;
      const explore = async () => (await request('/student/roadmaps/explore',{token,method:'POST',body:{field:'COMPUTING'}})).roadmaps;
      const save = (preview,expected=201) => request('/student/roadmaps',{token,method:'POST',expected,
        body:{field:preview.interest?.field??null,academicField:preview.academicField,revision:preview.revision}});
      assert.equal((await request('/student/course-recommendations/capabilities',{token})).enabled,true);
      console.log('Authenticated synthetic student: Roadmap enabled');
      await retired();
      const blank = await current();
      assert.equal(blank.hybrid.status,'NEEDS_BOTH');
      assert.equal(blank.prediction.status,'INSUFFICIENT_RESULTS');
      await save(blank,422);
      await request('/student/roadmaps/explore',{token,method:'POST',body:{field:'COMPUTING',userId:admin.id},expected:422});
      assert.deepEqual(await rows(),[]);
      const profileBody = { name: 'Updated Integration Student', email, phone: '+12025550101', dateOfBirth: '2011-03-15', gender: 'Female', nationality: 'Malaysia', bio: 'I enjoy technology and programming.' };
      await request('/student/profile', { token, method: 'PUT', body: { ...profileBody, dateOfBirth: 'not-a-date' }, expected: 422 });
      await request('/student/profile', { token, method: 'PUT', body: profileBody });
      assert.ok(!('bio' in (await request('/auth/me', { token })).user.studentProfile));
      assert.equal((await request('/student/profile', { token })).user.studentProfile.bio, profileBody.bio);
      assert.equal((await tx.studentProfile.findUnique({ where: { userId: student.user.id } })).bio, profileBody.bio);
      const initialAcademic = await request('/student/academic-results', { token });
      assert.deepEqual(initialAcademic.subjects, [], 'A new student must not be enrolled into the global catalogue');
      const subjects = initialAcademic.catalog.filter((s) => s.id);
      assert.ok(subjects.length >= 3, 'At least three reference subjects are required for this integration test');
      await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: subjects[0].id, grade: 'Z' }] }, expected: 422 });
      await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: 2147483647, grade: 'A' }] }, expected: 409 });
      await request('/student/academic-results', { method: 'POST', body: { subjectId: subjects[0].id, grade: 'A' }, expected: 401 });
      await request('/student/academic-results', { token: adminToken, method: 'POST', body: { subjectId: subjects[0].id, grade: 'A' }, expected: 403 });
      await request('/student/academic-results', { token, method: 'POST', body: { subjectId: subjects[0].id }, expected: 422 });
      await request('/student/academic-results', { token, method: 'POST', body: { name: '   ', grade: 'A' }, expected: 422 });
      await request('/student/academic-results', { token, method: 'POST', body: { name: 'x'.repeat(101), grade: 'A' }, expected: 422 });
      for (const s of subjects) await request('/student/academic-results', { token, method: 'POST', body: { subjectId: s.id, grade: 'A' }, expected: 201 });
      await request('/student/academic-results', { token, method: 'POST', body: { subjectId: subjects[0].id, grade: 'B' }, expected: 409 });
      await request('/student/academic-results', { token, method: 'POST', body: { name: '  matematik  ', grade: 'B' }, expected: 409 });
      await request('/student/academic-results', { token, method: 'POST', body: { subjectId: subjects[0].id, grade: 'B', userId: admin.id }, expected: 422 });
      await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: subjects[0].id, grade: 'A' }, { subjectId: subjects[0].id, grade: 'B' }] }, expected: 422 });
      await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: subjects[0].id, grade: 'F' }, { subjectId: 2147483647, grade: 'B' }] }, expected: 409 });
      assert.equal((await tx.academicResult.findUnique({ where: { userId_subjectId: { userId: student.user.id, subjectId: subjects[0].id } } })).grade, 'A', 'Failed bulk saves must be atomic');
      const customName = 'Japanese Language ' + randomUUID();
      const withCustom = await request('/student/academic-results', { token, method: 'POST', expected: 201, body: { name: customName, grade: 'F' } });
      const custom = withCustom.subjects.find((s) => s.name === customName); assert.ok(custom); assert.equal(custom.grade, 'F');
      await request('/student/academic-results', { token, method: 'POST', expected: 409, body: { name: '  ' + customName.toUpperCase().replaceAll(' ', '   ') + ' ', grade: 'C+' } });
      for (const grade of GRADES) {
        const response = await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: custom.id, grade }] } });
        assert.equal(response.subjects.find((s) => s.id === custom.id).grade, grade);
        assert.equal((await tx.academicResult.findUnique({ where: { userId_subjectId: { userId: student.user.id, subjectId: custom.id } } })).grade, grade);
      }
      await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: custom.id, grade: 'C+' }] } });
      assert.equal((await request('/student/academic-results', { token })).subjects.find((s) => s.id === custom.id).grade, 'C+', 'Refresh reads saved grade');
      const renewedLogin = await request('/auth/login', { method: 'POST', body: { email, password } });
      assert.equal((await request('/student/academic-results', { token: renewedLogin.token })).subjects.find((s) => s.id === custom.id).grade, 'C+', 'New session reads saved grade');
      const removed = await request('/student/academic-results/' + custom.id, { token, method: 'DELETE' });
      assert.ok(!removed.subjects.some((s) => s.id === custom.id));
      assert.ok(await tx.subject.findUnique({ where: { id: custom.id } }), 'Removing a student result must retain the reference');
      await request('/student/academic-results/' + custom.id, { token, method: 'DELETE', expected: 404 });
      await request('/student/academic-results', { token, method: 'PUT', body: { results: [{ subjectId: custom.id, grade: 'A' }] }, expected: 409 });
      const gradesOnly = await current();
      assert.equal(gradesOnly.hybrid.status,'NEEDS_ASSESSMENT');
      await save(gradesOnly,422);
      assert.deepEqual(await rows(),[]);
      await request('/student/career-assessment',{token,expected:410});
      await request('/student/career-assessment/1',{token,method:'PUT',body:{selections:['Invented answer']},expected:410});
      const {attempt} = await request('/student/assessments',{token,method:'POST',body:{},expected:201});
      assert.equal(attempt.questionnaireVersion,V2_VERSION);
      const url = '/student/assessments/'+attempt.id;
      await request(url,{token,method:'PUT',body:{answers:{V2_Q1:6},position:1,revision:0},expected:422});
      const answers = Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,q.field==='COMPUTING'?5:1]));
      const draft = await request(url,{token,method:'PUT',body:{answers,position:15,revision:0}});
      const submitted = await request(url+'/submit',{token,method:'POST',body:{revision:draft.attempt.revision}});
      assert.deepEqual(submitted.attempt.answers,answers);
      const high = await explore();
      assert.equal(high.careerAssessment.attemptId,attempt.id);
      assert.deepEqual(high.careerAssessment.primaryTies,['COMPUTING']);
      assert.equal(high.hybrid.status,'READY');
      assert.equal(high.version,ROADMAP_VERSION);
      assert.equal(high.prediction.field,'TECHNOLOGY');
      assert.equal(high.interest.field,'COMPUTING');
      assert.deepEqual(await rows(),[],'Submission and exploration are not saves');
      const rec = await save(high);
      const [original] = await rows();
      assert.equal(original.id,rec.id);
      assert.deepEqual(original.decisionTrace.roadmapSnapshot,rec.roadmaps);
      assert.deepEqual(original.careers,high.recommended.careers.map(c=>c.name));
      assert.ok(high.recommended.degrees.length);
      for (const option of [...high.recommended.degrees,...high.recommended.postSpm]) {
        const source = await db.programmeOffering.findUniqueOrThrow({where:{id:option.id},include:{programme:{include:{provider:true,university:true}}}});
        assert.ok(isReferenceVisible(source));
        assert.equal(option.provider,source.programme.provider?.code || source.programme.university?.universityCode);
        assert.equal(option.programmeId,source.programmeId);
        assert.equal(option.level,source.programme.level);
        assert.deepEqual(option.careers,source.programme.careers.filter(c=>c.trim()));
        assert.ok(['UiTM','UTM','UTHM','UPSI','KPM'].includes(option.provider));
      }
      await retired();
      assert.deepEqual((await request('/student/roadmaps/'+rec.id,{token})).roadmaps,rec.roadmaps);
      const pdf = await request('/student/recommendations/' + rec.id + '/download', { token }); assert.equal(pdf.subarray(0,4).toString(), '%PDF');
      const otherEmail = `other-${randomUUID()}@example.invalid`;
      await request('/auth/register', { method: 'POST', expected: 202, body: { name: 'Other Integration Student', email: otherEmail, password, confirmPassword: password, phone: '+12025550100', acceptedTerms: true } });
      const other = await request('/auth/login',{method:'POST',body:{email:otherEmail,password}});
      assert.deepEqual((await request('/student/academic-results', { token: other.token })).subjects, []);
      await request('/student/academic-results/' + subjects[0].id, { token: other.token, method: 'DELETE', expected: 404 });
      await request('/student/academic-results', { token: other.token, method: 'PUT', body: { results: [{ subjectId: subjects[0].id, grade: 'F' }] }, expected: 409 });
      await request('/student/academic-results', { token: other.token, method: 'POST', body: { subjectId: subjects[0].id, grade: 'B' }, expected: 201 });
      assert.equal((await request('/student/academic-results', { token: other.token })).subjects.length, 1);
      assert.equal((await request('/student/academic-results', { token })).subjects.find((s) => s.id === subjects[0].id).grade, 'A');
      await request('/student/academic-results/' + subjects[0].id, { token: other.token, method: 'DELETE' });
      assert.ok((await request('/student/academic-results', { token })).subjects.some((s) => s.id === subjects[0].id));
      const math = subjects.find((s) => s.code === 'MATH'); const science = subjects.find((s) => s.code === 'SCI');
      assert.equal((await request('/student/recommendations/latest', { token })).recommendationNeedsRegeneration, false);
      const academicChange = await request('/student/academic-results', { token, method: 'PUT', body: { results: [math, science].map((s) => ({ subjectId: s.id, grade: 'F' })) } });
      assert.equal(academicChange.recommendationNeedsRegeneration, true);
      assert.equal((await request('/student/recommendations/' + rec.id, { token })).recommendationNeedsRegeneration, true);
      await save(high,409);
      assert.deepEqual(await rows(),[original]);
      const low = await explore();
      assert.equal(low.prediction.features.stemMinimum,0);
      assert.notEqual(low.prediction.field,high.prediction.field);
      assert.equal(low.academics.find(s=>s.subject.code==='SCI').grade,'F');
      const lowRec = await save(low);
      assert.deepEqual((await request('/student/roadmaps',{token})).snapshots.map(s=>s.id),[lowRec.id,rec.id]);
      assert.deepEqual((await request('/student/roadmaps',{token:other.token})).snapshots,[]);
      await request('/student/roadmaps/'+rec.id,{token:other.token,expected:404});
      await request('/student/roadmaps/'+rec.id,{expected:401});
      await request('/student/roadmaps/'+rec.id,{token:adminToken,expected:403});
      assert.equal((await request('/student/recommendations/latest', { token })).recommendationNeedsRegeneration, false);
      await request('/student/academic-results/' + math.id, { token, method: 'DELETE' });
      assert.equal((await request('/student/recommendations/latest', { token })).recommendationNeedsRegeneration, true);
      // Missing Math is not a blanket prohibition: a missing grade is not a zero.
      const missingMath = await current();
      assert.equal(missingMath.prediction.features.math,null);
      assert.equal(missingMath.prediction.features.stemMinimum,null);
      assert.ok(!missingMath.academics.some(s=>s.subject.code==='MATH'));
      await save(low,409);
      assert.deepEqual((await rows())[0],original,'History must not be overwritten');
      assert.deepEqual((await request('/student/roadmaps/'+rec.id,{token})).roadmaps,rec.roadmaps);
      assert.equal(await tx.recommendation.count({ where: { userId: student.user.id } }), 2, 'Failed generation must not save a new recommendation');
      await request('/student/recommendations/' + rec.id, { token: other.token, expected: 404 });
      await request('/student/recommendations/' + rec.id + '/download', { token: other.token, expected: 404 });
      assert.equal((await request('/student/academic-results', { token: other.token })).subjects.some((s) => s.grade), false);
      const universities = (await request('/universities', { token })).universities;
      for (const u of universities) await request('/universities/' + u.universityCode, { token });
      await request('/student/favorites/' + universities[0].id, { token, method: 'POST', expected: 201 });
      assert.equal((await request('/student/favorites', { token })).favorites.length, 1);
      await request('/student/favorites/' + universities[0].id, { token, method: 'POST' });
      const photo = new FormData(); photo.append('photo', new Blob([await (await import('sharp')).default({create:{width:4,height:4,channels:3,background:'navy'}}).png().toBuffer()], { type: 'image/png' }), 'photo.png');
      const uploaded = await request('/student/profile/photo', { token, method: 'POST', raw: photo });
      assert.match(uploaded.user.avatar, /^\/profile-photos\/\d+\?v=[a-f0-9]+$/);
      const photoUrl = base + uploaded.user.avatar;
      assert.equal((await fetch(photoUrl)).status,401);
      const image = await fetch(photoUrl,{headers:{Authorization:'Bearer '+token}});
      assert.equal(image.status,200);
      assert.equal(image.headers.get('content-type'), 'image/webp');
      const fakePhoto = new FormData(); fakePhoto.append('photo', new Blob(['not-image'], { type: 'image/png' }), 'fake.png');
      await request('/student/profile/photo', { token, method: 'POST', raw: fakePhoto, expected: 400 });
      const dashboard = await request('/student/dashboard', { token }); assert.equal(dashboard.statistics.assessmentProgress, 100); assert.equal(dashboard.statistics.recommendations, 2); assert.equal(dashboard.statistics.results, await tx.academicResult.count({where:{userId:student.user.id}}));
      const adminDashboard = await request('/admin/dashboard', { token: adminToken }); assert.equal(adminDashboard.trends.length, 7);
      for (const resource of ['students', 'subject-packages', 'pathways', 'programmes', 'universities']) {
        await request('/admin/' + resource, { token: adminToken });
        await request('/admin/' + resource + '?search=NoSuchRecord&status=ACTIVE', { token: adminToken });
        await request('/admin/' + resource, { token, expected: 403 });
      }
      await request('/admin/students?page=not-a-page', { token: adminToken, expected: 422 });
      await request('/admin/students/' + admin.id, { token: adminToken, method: 'PUT', body: { name: 'Forbidden target' }, expected: 404 });
      await request('/admin/students/' + admin.id, { token: adminToken, method: 'DELETE', expected: 404 });
      const managed = (await request('/admin/students', { token: adminToken, method: 'POST', expected: 201, body: { name: 'Managed Student', email: `managed-${randomUUID()}@example.invalid`, password, phone: '+12025550100' } })).data;
      await request('/admin/students/' + managed.id, { token: adminToken, method: 'PUT', body: { status: 'INACTIVE' } });
      await request('/auth/login', { method: 'POST', body: { email: managed.email, password }, expected: 401 });
      await request('/admin/students/' + managed.id, { token: adminToken, method: 'DELETE', expected: 204 });
      await request('/admin/students/' + student.user.id, { token: adminToken, method: 'DELETE', expected: 409 });
      for (const [resource, body] of [
        ['subject-packages', { packageId: 'TEST-' + Date.now(), name: 'Test Package', formLevel: 'Form 4', subjects: ['Mathematics'] }],
        ['pathways', { pathwayId: 'TEST-' + Date.now(), name: 'Test Pathway', type: 'Test' }],
        ['programmes', { programmeCode: 'TEST-' + Date.now(), name: 'Test Programme', fieldOfStudy: 'Computing & IT', level: 'Degree', duration: '4 years', careers: ['Test Career'], universityId: universities[0].id, pathwayId: (await db.educationPathway.findFirstOrThrow({where:{status:'ACTIVE'},orderBy:{id:'asc'}})).id }]
      ]) {
        const row = (await request('/admin/' + resource, { token: adminToken, method: 'POST', expected: 201, body })).data;
        await request('/admin/' + resource + '/' + row.id, { token: adminToken, method: 'PUT', body: { name: 'Updated test record' } });
        await request('/admin/' + resource + '/' + row.id, { token: adminToken, method: 'DELETE', expected: 204 });
      }
      await request('/admin/universities', { token: adminToken, method: 'POST', body: { universityCode: 'OTHER', name: 'Not allowed' }, expected: 422 });
      await request('/admin/universities/' + universities[0].id, { token: adminToken, method: 'PUT', body: { about: 'Temporary transaction-only verification' } });
      assert.equal((await request('/universities/' + universities[0].universityCode, { token })).university.about, 'Temporary transaction-only verification');
      await request('/admin/universities/' + universities[0].id, { token: adminToken, method: 'DELETE', expected: 409 });
      const report = (await request('/admin/reports/generate', { token: adminToken, method: 'POST', expected: 201, body: { category: 'Students', name: 'Integration Report', description: 'Temporary verification report.' } })).report;
      const preview = await request('/admin/reports/' + report.id + '/preview', { token: adminToken }); assert.ok(preview.preview.sections.find(s=>s.id==='students').rows.some(r=>r[0]==='Updated Integration Student')); assert.ok(!JSON.stringify(preview.preview).includes(email));
      const adminPdf = await request('/admin/reports/' + report.id + '/download', { token: adminToken }); assert.equal(adminPdf.subarray(0,4).toString(), '%PDF');
      await request('/admin/reports/' + report.id + '/download', { token, expected: 403 });
      await request('/admin/reports/' + report.id, { token: adminToken, method: 'DELETE', expected: 204 });
      await request('/auth/password', { token, method: 'PUT', body: { currentPassword: 'bad', password: password + '2', confirmPassword: password + '2' }, expected: 401 });
      const rotated = await request('/auth/password', { token, method: 'PUT', body: { currentPassword: password, password: password + '2', confirmPassword: password + '2' } });
      await request('/auth/me', { token, expected: 401 });
      token = student.token = rotated.token;
      await request('/auth/me', { token });
      await request('/auth/login', { method: 'POST', body: { email, password }, expected: 401 });
      await request('/auth/login', { method: 'POST', body: { email, password: password + '2' } });
      await request('/health');
      await request('/nonexistent', { expected: 404 });
      await request('/auth/login', { method: 'POST', raw: '{broken', headers: { 'Content-Type': 'application/json' }, expected: 400 });
      await assessmentIntegrationCases({ request, db, student, other, adminToken, password: password + '2' });
      await catalogueIntegrationCases({ request, db, token, adminToken });
      await requirementsIntegrationCases({ request, db, token, adminToken });
      await approveRollbackFixtures(db);
      await approvalIntegrationCases({request,db,token,adminToken});
      await courseDetailsIntegrationCases({ request, db, token, adminToken });
      await referenceAdminIntegrationCases({request,db,token,adminToken});
      await new Promise((resolve) => server.close(resolve)); server = null;
      throw rollback;
    }, { maxWait: 10000, timeout: 180000 });
  } catch (error) { if (error !== rollback) throw error; }
  finally {
    await prisma.$disconnect(); await prisma.$connect();
    assert.equal(await fingerprint(), before, 'Existing database records must be unchanged after rollback and reconnect');
    console.log('Database fingerprint matched after rollback and reconnect');
  }
  console.log(`PASS: ${checks} HTTP assertions plus classifier, bcrypt, ownership, PDFs, uploads and database checks. All fixtures rolled back. Existing-record fingerprint unchanged after reconnect.`);
} catch (error) {
  console.error('Integration test failed:', error.message);
  console.error(`HTTP checks passed before failure: ${checks}`);
  console.error(error.stack?.split('\n').filter((line) => line.trim().startsWith('at ')).join('\n'));
  process.exitCode = 1;
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
  await rm(uploadDirectory, { recursive: true, force: true });
}
