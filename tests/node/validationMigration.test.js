import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { mockSession, mockCredential } from '../fixtures/session.js';
import { createApp } from '../../server/index.js';
import { adminSchemas, adminUpdateSchemas, idSchema, sourceUrlSchema } from '../../server/validation.js';
import { reportQuery } from '../../server/reportRoutes.js';
import { coursePreviewInput } from '../../server/courseRecommendation.js';
import { validateSnapshotItems } from '../../server/academicResultSnapshots.js';

test('admin edits never inherit create-only defaults or unknown properties', () => {
  for (const schema of Object.values(adminUpdateSchemas)) {
    assert.deepEqual(schema.parse({name:'  Test  ',role:'ADMIN'}), {name:'Test'});
    assert.deepEqual(schema.parse({status:'INACTIVE'}), {status:'INACTIVE'});
    assert.equal(schema.safeParse({status:null}).success, false);
  }
  assert.equal(adminSchemas.students.parse({name:'Fixture', email:'test@example.invalid'}).status, 'ACTIVE');
  assert.deepEqual(adminUpdateSchemas.programmes.parse({universityId:null}), {universityId:null});
  assert.equal(idSchema.parse('42'), 42);
  assert.equal(idSchema.safeParse('42.1').success, false);
});

test('preserve source text, GUID syntax, defaults, enums and strict historical items', () => {
  const url = ' https://example.invalid/path ';
  assert.equal(sourceUrlSchema.parse(url), url);
  assert.equal(sourceUrlSchema.safeParse('not a URL').success, false);
  assert.equal(reportQuery.parse({previewKey:'00000000-0000-0000-0000-000000000001'}).language, 'en');
  assert.equal(reportQuery.safeParse({previewKey:'invalid'}).success, false);
  assert.equal(coursePreviewInput.parse({mode:'ASSESSMENT'}).targetQualificationLevel, 'BACHELOR_DEGREE');
  assert.equal(coursePreviewInput.safeParse({mode:'CUSTOM'}).success, false);
  const item = {subjectId:1,subjectCode:'MATH',subjectName:'Mathematics',grade:'A'};
  assert.deepEqual(validateSnapshotItems([item]), [item]);
  for (const rows of [[{...item,grade:'?'}],[{...item,userId:2}],Array(101).fill(item)]) {
    assert.throws(() => validateSnapshotItems(rows));
  }
});

test('rejected requests retain HTTP contracts and cannot reach a write', async t => {
  const jwtSecret = randomBytes(32).toString('hex');
  const writes = [];
  const db = new Proxy({
    user: {findUnique: async ({where}) => ({id:where.id,role:where.id===1?'STUDENT':'ADMIN',sessionVersion:0,revokedSessions:[],password:mockCredential,status:'ACTIVE'})}
  }, {get(target, key) {
    if (key in target) return target[key];
    return new Proxy({}, {get: (_, operation) => () => writes.push([key,operation])});
  }});
  const server = createApp(db,{jwtSecret,uploadsDir:tmpdir()}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const cases = [
    ['POST','auth/login',{email:'invalid'}],
    ['PUT','student/profile',{name:null}],
    ['PUT','student/academic-results',{results:Array(101).fill({subjectId:1,grade:'A'})}],
    ['POST','student/academic-results',{subjectId:1,grade:'A',userId:2}],
    ['GET','student/academic-results/history?limit=0'],
    ['POST','student/assessments',{extra:true}],
    ['POST','student/roadmaps/explore',{field:'unknown'}],
    ['POST','student/reminders',{title:'x'.repeat(121)}],
    ['POST','admin/programmes',{careers:Array(101).fill('Test')}],
    ['POST','admin/universities',{universityCode:'invalid'}],
    ['PUT','admin/catalogue/offerings/1/requirements',{confirm:true,requirement:{}}],
    ['POST','admin/reports/generate',{category:'invalid'}],
    ['POST','auth/register','{',400],
    ['POST','auth/login',{email:'x'.repeat(1024*1024)},413]
  ];
  for (const [method,path,data,status=422] of cases) {
    const token = mockSession(path.startsWith('admin/')?2:1,jwtSecret);
    const result = await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},
      body:typeof data==='string'?data:JSON.stringify(data)
    });
    assert.equal(result.status,status,path);
    const body=await result.json();
    assert.ok(body.message,path);
    if (path==='student/assessments') assert.equal(body.code,'INVALID_ANSWERS');
    else if (status===422) {
      assert.ok(Array.isArray(body.errors.formErrors),path);
      assert.equal(typeof body.errors.fieldErrors,'object',path);
    }
  }
  assert.deepEqual(writes,[]);
});
