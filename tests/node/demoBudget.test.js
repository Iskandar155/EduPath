import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,writeFileSync,readFileSync,unlinkSync,rmdirSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDeepSeek} from '../../server/deepseek.js';
import {generateUnifiedRoadmap} from '../../server/unifiedRoadmap.js';
import {mockRepository,mappedRecords,mockContrastingOfferings} from '../fixtures/courseRecommendation.js';

function lab(t){
  const dir=mkdtempSync(join(tmpdir(),'edupath-limit-')),file=join(dir,'ledger');
  writeFileSync(file,'edupath-ai-cents-v1\n');
  t.after(()=>{if(existsSync(file+'.json'))unlinkSync(file+'.json');unlinkSync(file);rmdirSync(dir);});
  const uuid=randomUUID(),student={id:101,status:'ACTIVE',role:'STUDENT',email:uuid+'@example.invalid'};
  const env={NODE_ENV:'production',DATABASE_URL:'mysql://localhost/edupath_fyp',
    DEEPSEEK_BASE_URL:'https://api.deepseek.com',DEEPSEEK_MODEL:'deepseek-flash',DEEPSEEK_API_KEY:randomUUID(),
    DEEPSEEK_DEMO_ENABLED:'true',DEEPSEEK_DEMO_ACCOUNTS:'101:'+uuid+',202:'+uuid,
    DEEPSEEK_DEMO_LEDGER:file,DEEPSEEK_DEMO_PER_MINUTE:'3',DEEPSEEK_DEMO_PER_STUDENT:'4',DEEPSEEK_DEMO_BUDGET_CENTS:'5'};
  const db={$queryRaw:async()=>[{target:'edupath_fyp'}]};
  const sent=[];
  const send=async(url,{body})=>{
    const payload=JSON.parse(JSON.parse(body).messages[1].content);
    sent.push(payload);
    const result=Object.fromEntries(Object.entries(payload.options).map(([k,v])=>
      [k,v.slice(0,3).map(({id})=>({id,reason:'FIELD'}))]));
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]});
  };
  return {file,env,db,student,sent,send};
}

test('production defaults off and never accepts lab ID alone, wrong address, role, status or schema',async t=>{
  const {env,db,student,send,sent}=lab(t);
  for(const flag of [undefined,'false','yes']){
    const engine=createDeepSeek({env:{...env,DEEPSEEK_DEMO_ENABLED:flag,DEEPSEEK_SYNTHETIC_USER_IDS:'101'},send});
    assert.equal(await engine.forStudent(db,student),null);
  }
  const engine=createDeepSeek({env,send});
  assert.equal(engine.rank,undefined);
  for(const change of [{id:303},{email:randomUUID()+'@example.invalid'},{email:'person@example.org'},{role:'ADMIN'},{status:'INACTIVE'}])
    assert.equal(await engine.forStudent(db,{...student,...change}),null);
  assert.equal(await engine.forStudent({$queryRaw:async()=>[{target:'edupath'}]},student),null);
  const owner=await engine.forStudent(db,student);
  assert.throws(()=>owner.rank({userId:202}),{code:'AI_CONFIG'});
  for(const override of [{DEEPSEEK_DEMO_ACCOUNTS:'*'},{DEEPSEEK_API_KEY:''},{DEEPSEEK_DEMO_PER_MINUTE:'0'},
    {DEEPSEEK_DEMO_BUDGET_CENTS:'1.1'},{DEEPSEEK_DEMO_LEDGER:env.DEEPSEEK_DEMO_LEDGER+'-missing'}])
    assert.throws(()=>createDeepSeek({env:{...env,...override},send}),/Invalid restricted/);
  assert.equal(sent.length,0);
});

test('production assessment and custom use saved scores and grades with no identity fields',async t=>{
  const {env,db,student,send,sent}=lab(t);
  const offerings=mappedRecords('COMPUTING').slice(0,4).flatMap(r=>mockContrastingOfferings(r));
  const repo=mockRepository({offerings}).db;
  const client=await createDeepSeek({env,send}).forStudent(db,student);
  for(const request of [{mode:'ASSESSMENT'},{mode:'CUSTOM',selectedField:'COMPUTING'}]){
    const {snapshot}=await generateUnifiedRoadmap(repo,101,{format:'unified-v1',request},client);
    assert.equal(snapshot.recommendationBasis,'DEEPSEEK');
  }
  assert.equal(sent.length,2);
  assert.equal(sent[0].scores.COMPUTING,15);
  assert.equal(sent[1].scores,undefined);
  assert.deepEqual(sent[0].grades,[['MATH','B']]);
  assert.doesNotMatch(JSON.stringify(sent),/@|userId|attemptId|password/);
});

const plan=(grade,userId=101)=>({userId,selection:{field:'COMPUTING',source:'MANUAL'},
  academic:{results:[{subjectCode:'MATH',grade}]},packages:[],post:[],degrees:[{name:'Test'}]});

function adults(t){
  const fixture=lab(t),{env,student,db,file}=fixture;
  const grants=file+'.json';
  Object.assign(env,{DEEPSEEK_DEMO_ENABLED:'false',DEEPSEEK_STUDENT_ENABLED:'true',
    DATABASE_URL:'mysql://localhost/test_school',DEEPSEEK_STUDENT_DATABASE:'test_school',DEEPSEEK_ADULT_GRANTS:grants});
  db.$queryRaw=async()=>[{target:'test_school'}];
  Object.assign(student,{email:'student@example.org',sessionVersion:2,createdAt:new Date(),
    studentProfile:{dateOfBirth:new Date('1990-01-01')}});
  const grant={id:student.id,sessionVersion:2,createdAt:student.createdAt,expiresAt:new Date(Date.now()+3*86400000)};
  writeFileSync(grants,JSON.stringify([grant]));
  return {...fixture,grants,grant};
}

test('student mode requires an independent, current adult grant and matching authenticated account',async t=>{
  const {env,student,db,send,sent,grant,grants}=adults(t);
  const engine=createDeepSeek({env,send});
  assert.throws(()=>createDeepSeek({env:{...env,DEEPSEEK_DEMO_ENABLED:'true'},send}));
  assert.ok(await engine.forStudent(db,student));
  for(const change of [{id:202},{sessionVersion:3},{createdAt:new Date(0)},{role:'ADMIN'},{status:'INACTIVE'},
    {studentProfile:null},{studentProfile:{dateOfBirth:new Date()}},{studentProfile:{dateOfBirth:new Date(NaN)}}])
    assert.equal(await engine.forStudent(db,{...student,...change}),null);
  assert.equal(await engine.forStudent({$queryRaw:async()=>[{target:'other'}]},student),null);
  for(const body of ['[]','bad',JSON.stringify([{...grant,expiresAt:new Date(0)}])]){
    writeFileSync(grants,body);
    assert.equal(await engine.forStudent(db,student),null);
  }
  assert.equal(sent.length,0);
});

test('ordinary account: only selected field and bounded bands leave local assessment/custom generation',async t=>{
  const {env,student,db,send,sent}=adults(t);
  const client=await createDeepSeek({env,send}).forStudent(db,student);
  const offerings=mappedRecords('COMPUTING').slice(0,4).flatMap(r=>mockContrastingOfferings(r));
  const repo=mockRepository({offerings}).db;
  for(const request of [{mode:'ASSESSMENT'},{mode:'CUSTOM',selectedField:'COMPUTING'}]){
    const {snapshot}=await generateUnifiedRoadmap(repo,student.id,{format:'unified-v1',request},client);
    assert.equal(snapshot.recommendationBasis,'DEEPSEEK');
  }
  assert.equal(sent.length,2);
  for(const payload of sent){
    assert.deepEqual(Object.keys(payload),['field','mode','grades','options']);
    assert.deepEqual(payload.grades,[['MATH','STRONG']]);
    assert.doesNotMatch(JSON.stringify(payload),/@|userId|attemptId|programmeId|offeringId|dateOfBirth|scores|password/);
  }
});

test('rolling student quotas, 24h cache and persistent shared reservation ceiling',async t=>{
  const {env,db,student,send,sent,file}=adults(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const client=await createDeepSeek({env,send}).forStudent(db,student);
  await Promise.all([client.rank(plan('A')),client.rank(plan('A'))]);
  await client.rank(plan('B'));
  await assert.rejects(client.rank(plan('C')),{code:'AI_LIMIT'});
  now+=60001;
  await client.rank(plan('C'));
  await client.rank(plan('D'));
  now+=60001;
  await client.rank(plan('E'));
  const restarted=await createDeepSeek({env,send}).forStudent(db,student);
  await assert.rejects(restarted.rank(plan('F')),{code:'AI_BUDGET'});
  now+=23*3600000;
  await client.rank(plan('A'));
  assert.equal(sent.length,5);
  now+=3600000;
  await client.rank(plan('A'));
  assert.equal(sent.length,6);
  writeFileSync(file,readFileSync(file,'utf8')+(now+' 202\n').repeat(194));
  await assert.rejects(restarted.rank(plan('F')),{code:'AI_BUDGET'});
  assert.equal(sent.length,6);
});

test('three simultaneous dispatches maximum across accounts; duplicate joins in flight',async t=>{
  const {env,student,db,send,sent,grant,grants}=adults(t);
  writeFileSync(grants,JSON.stringify([grant,{...grant,id:202}]));
  const engine=createDeepSeek({env,send});
  const a=await engine.forStudent(db,student),b=await engine.forStudent(db,{...student,id:202});
  const running=Promise.all([a.rank(plan('A')),a.rank(plan('B')),b.rank(plan('C',202)),a.rank(plan('A'))]);
  await assert.rejects(b.rank(plan('D',202)),{code:'AI_LIMIT'});
  await running;
  assert.equal(sent.length,3);
});

test('deduplication, per-account rate, durable shared spend and save-only reads',async t=>{
  const {env,db,student,send,sent}=lab(t);
  env.DEEPSEEK_DEMO_PER_MINUTE='1';
  env.DEEPSEEK_DEMO_BUDGET_CENTS='2';
  const engine=createDeepSeek({env,send}),client=await engine.forStudent(db,student);
  await Promise.all([client.rank(plan('A')),client.rank(plan('A'))]);
  await client.rank({...plan('A'),cacheOnly:true});
  assert.equal(sent.length,1);
  await assert.rejects(client.rank(plan('B')),{code:'AI_LIMIT'});
  const other=await engine.forStudent(db,{...student,id:202});
  await other.rank(plan('D',202));
  const restarted=await createDeepSeek({env,send}).forStudent(db,student);
  await assert.rejects(restarted.rank(plan('F')),{code:'AI_BUDGET'});
  assert.equal(sent.length,2);
});

test('failed requests consume allowance; corrupt ledger prevents dispatch',async t=>{
  const {env,db,student,file}=lab(t);
  env.DEEPSEEK_DEMO_PER_STUDENT='1';
  let calls=0;
  const client=await createDeepSeek({env,send:async()=>{calls++;throw Error();}}).forStudent(db,student);
  await assert.rejects(client.rank(plan('A')),{code:'AI_NETWORK'});
  await assert.rejects(client.rank(plan('A')),{code:'AI_BUDGET'});
  assert.match(readFileSync(file,'utf8'),/ 101\n$/);
  writeFileSync(file,'incomplete');
  await assert.rejects(client.rank(plan('A')),{code:'AI_CONFIG'});
  assert.equal(calls,1);
});
