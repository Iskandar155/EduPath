import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,writeFileSync,readFileSync,unlinkSync,rmdirSync,readdirSync} from 'node:fs';
import {consentRegistry,registrationGuardians} from '../../server/studentConsent.js';
import {guardianVersion,guardianPath,guardianNotice,ollamaVersion} from '../../server/guardianNotice.js';
import {createApp} from '../../server/index.js';
import {issueSession} from '../../server/authSecurity.js';
import {once} from 'node:events';
import express from 'express';
import {installBridge,workerPath,workerNotice,workerInput} from '../../server/roadmapBridge.js';
import {workerGuardianVersion,workerPolicy} from '../../server/guardianNotice.js';
import bcrypt from 'bcryptjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDeepSeek} from '../../server/deepseek.js';
import {generateUnifiedRoadmap,saveUnifiedRoadmap} from '../../server/unifiedRoadmap.js';
import {mockRepository,mappedRecords,mockContrastingOfferings} from '../fixtures/courseRecommendation.js';

function lab(t){
  const dir=mkdtempSync(join(tmpdir(),'edupath-limit-')),file=join(dir,'ledger');
  writeFileSync(file,'edupath-ai-cents-v1\n');
  t.after(()=>{for(const name of readdirSync(dir))unlinkSync(join(dir,name));rmdirSync(dir);});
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
  return {file,dir,env,db,student,sent,send};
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
  const grants=join(fixture.dir,'101.json');
  Object.assign(env,{DEEPSEEK_DEMO_ENABLED:'false',DEEPSEEK_STUDENT_ENABLED:'true',
    DEEPSEEK_DEMO_ACCOUNTS:'',DEEPSEEK_NOTICE_URL:'https://school.example.invalid/privacy',
    DEEPSEEK_NOTICE_VERSION:'v1',DEEPSEEK_PRIVACY_APPROVAL:randomUUID(),
    DATABASE_URL:'mysql://localhost/test_school',DEEPSEEK_STUDENT_DATABASE:'test_school',DEEPSEEK_CONSENT_DIR:fixture.dir});
  db.$queryRaw=async()=>[{target:'test_school'}];
  Object.assign(student,{email:'student@example.org',sessionVersion:2,createdAt:new Date(),
    studentProfile:{dateOfBirth:new Date('1990-01-01')}});
  const proof={verifiedBirthDate:'1990-01-01',identityChecked:true,notice:'v1',evidence:randomUUID(),
    verifier:randomUUID(),expiresAt:new Date(Date.now()+3*86400000).toISOString(),
    permission:{kind:'PERSONAL',adultSigned:true}};
  const registry=consentRegistry(env);
  registry.verify(student,proof);
  registry.choose(student,registry.status(student).id,'accept');
  const grant=JSON.parse(readFileSync(grants));
  return {...fixture,grants,grant,proof,registry};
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
  for(const body of ['[]','bad',JSON.stringify({...grant,expiresAt:new Date(0)})]){
    writeFileSync(grants,body);
    assert.equal(await engine.forStudent(db,student),null);
  }
  assert.equal(sent.length,0);
});

test('adult without institution UUID still needs fresh verified personal proof and opt-in; no child access',async t=>{
  const {env,student,proof}=adults(t);
  delete env.DEEPSEEK_PRIVACY_APPROVAL;
  const registry=consentRegistry(env);
  assert.equal(registry.active(student),null);
  assert.throws(()=>registry.verify(student,{...proof,permission:{kind:'PERSONAL',adultSigned:false}}));
  registry.verify(student,proof);
  assert.equal(registry.active(student),null);
  const id=registry.status(student).id;
  registry.choose(student,id,'accept');
  assert.equal(registry.active(student),id);
  const child={...student,studentProfile:{dateOfBirth:new Date()}};
  assert.equal(registry.active(child),null);
  assert.throws(()=>registry.verify(child,{...proof,verifiedBirthDate:new Date().toISOString().slice(0,10)}));
  assert.equal(consentRegistry({...env,DEEPSEEK_MINOR_APPROVAL:randomUUID()}).active(child),null);
  registry.choose(student,id,'withdraw');
  assert.equal(registry.active(student),null);
});

test('guardian authority, signed permission, child clearance and student assent are separate gates',async t=>{
  const {env,student,db,send,sent,proof}=adults(t);
  const dob=new Date('2012-05-01');
  t.mock.method(Date,'now',()=>Date.parse('2029-05-01'));
  const child={...student,studentProfile:{dateOfBirth:dob}};
  const parental={...proof,verifiedBirthDate:'2012-05-01',expiresAt:'2031-01-01T00:00:00.000Z',
    permission:{kind:'GUARDIAN',guardianIdentityChecked:true,parentalResponsibilityChecked:true,guardianSigned:true,
      termsReviewedTogether:true,overseasProcessingAuthorized:true}};
  assert.equal(consentRegistry(env).status(child).state,'MINOR_UNAVAILABLE');
  assert.throws(()=>consentRegistry(env).verify(child,parental));
  env.EDUPATH_MINOR_MIN_AGE='16';
  assert.throws(()=>consentRegistry({...env,EDUPATH_MINOR_MIN_AGE:'15'}));
  const registry=consentRegistry(env);
  const engine=createDeepSeek({env,send});
  assert.equal(registry.status(child).state,'GUARDIAN_REQUIRED');
  assert.throws(()=>registry.verify(child,{...parental,permission:proof.permission}));
  for(const key of ['guardianIdentityChecked','parentalResponsibilityChecked','guardianSigned','termsReviewedTogether','overseasProcessingAuthorized'])
    assert.throws(()=>registry.verify(child,{...parental,permission:{...parental.permission,[key]:false}}));
  registry.verify(child,parental);
  assert.equal(await engine.forStudent(db,child),null);
  registry.choose(child,registry.status(child).id,'accept');
  const client=await engine.forStudent(db,child);
  assert.equal((await client.rank(plan('A'))).basis,'LOCAL_MATCH');
  assert.equal(sent.length,0);
  assert.equal(consentRegistry({...env,EDUPATH_MINOR_MIN_AGE:'17'}).active(child),null);
  assert.doesNotMatch(JSON.stringify(sent),/2012|GUARDIAN|@|parent|identity|consent/);
  Date.now.mock.mockImplementation(()=>Date.parse('2030-05-01'));
  assert.equal(await engine.forStudent(db,child),null);
  await assert.rejects(client.rank(plan('A')),{code:'AI_STALE'});
  assert.equal(sent.length,0);
});

test('withdrawal, evidence renewal, operator revocation and notice changes invalidate even cached access',async t=>{
  const {env,db,student,registry,grant,proof,send,sent}=adults(t);
  const engine=createDeepSeek({env,send});
  const client=await engine.forStudent(db,student);
  await client.rank(plan('B'));
  registry.choose(student,grant.id,'withdraw');
  assert.throws(()=>registry.choose(student,grant.id,'accept'));
  await assert.rejects(client.rank(plan('B')),{code:'AI_STALE'});
  assert.equal(await createDeepSeek({env,send}).forStudent(db,student),null);
  registry.verify(student,{...proof,evidence:randomUUID()});
  assert.throws(()=>registry.choose(student,grant.id,'accept'));
  registry.choose(student,registry.status(student).id,'accept');
  assert.equal(consentRegistry({...env,DEEPSEEK_NOTICE_VERSION:'v2'}).active(student),null);
  registry.revoke(student);
  assert.equal(await engine.forStudent(db,student),null);
  assert.equal(sent.length,1);
});

test('authenticated student API cannot self-verify, redeem a peer receipt or skip password confirmation',async t=>{
  const {env,db,student,registry,proof,dir}=adults(t);
  const password=randomUUID(),secret=randomUUID();
  Object.assign(student,{password:await bcrypt.hash(password,10),revokedSessions:[]});
  const peer={...student,id:202},admin={...student,id:303,role:'ADMIN'};
  const dob=new Date();
  dob.setUTCFullYear(dob.getUTCFullYear()-16);
  peer.studentProfile={dateOfBirth:dob};
  env.EDUPATH_MINOR_MIN_AGE='16';
  const verified=consentRegistry(env);
  assert.ok(verified.active(student));
  const permission={kind:'GUARDIAN',guardianIdentityChecked:true,parentalResponsibilityChecked:true,
    guardianSigned:true,termsReviewedTogether:true,overseasProcessingAuthorized:true};
  const evidence={...proof,verifiedBirthDate:dob.toISOString().slice(0,10),permission,evidence:randomUUID()};
  const younger={...peer,studentProfile:{dateOfBirth:new Date(Date.now()-86400000)}};
  assert.equal(verified.status(younger).state,'MINOR_UNAVAILABLE');
  assert.throws(()=>verified.verify(younger,{...evidence,verifiedBirthDate:younger.studentProfile.dateOfBirth.toISOString().slice(0,10)}));
  db.user={findUnique:async({where})=>[student,peer,admin].find(u=>u.id===where.id)};
  registry.verify(student,proof);
  const {id}=registry.status(student);
  for(const [key,value] of Object.entries({...env,NODE_ENV:'test'})){
    const old=process.env[key];
    process.env[key]=value;
    t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old;});
  }
  let clock=Date.now();
  t.mock.method(Date,'now',()=>clock);
  const server=createApp(db,{jwtSecret:secret,uploadsDir:dir}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const call=(user,body)=>fetch('http://127.0.0.1:'+server.address().port+'/api/student/roadmap-consent',{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json',
      ...(user&&{Authorization:'Bearer '+issueSession(user,secret)})},body:body&&JSON.stringify(body)});
  const accept={action:'accept',id,notice:proof.notice,currentPassword:password};
  assert.equal((await call(null)).status,401);
  assert.equal((await call(admin)).status,403);
  assert.equal((await call(peer,accept)).status,409);
  assert.equal((await call(student,{...accept,proof})).status,422);
  assert.equal((await call(student,{...accept,currentPassword:randomUUID()})).status,403);
  assert.equal((await call(student,{...accept,notice:'old'})).status,403);
  assert.equal((await (await call(student)).json()).state,'VERIFIED');
  const result=await (await call(student,accept)).json();
  assert.equal(result.state,'ACTIVE');
  assert.doesNotMatch(JSON.stringify(result),/verifier|evidence|birth|password|email/i);
  assert.equal((await (await call(student,{action:'withdraw',id})).json()).state,'UNVERIFIED');
  assert.equal((await call(student,accept)).status,409);
  // Keep the real five-attempt throttle; model a later consent visit.
  assert.equal((await call(student,accept)).status,429);
  clock+=86400001;
  const status=async()=> (await call(peer)).json();
  assert.equal((await status()).state,'GUARDIAN_REQUIRED');
  assert.equal((await call(peer,{...accept,proof:evidence})).status,422);
  assert.equal((await call(peer,{action:'declare',adultConfirmed:true,overseasConsent:true,
    notice:proof.notice,currentPassword:password})).status,422);
  verified.verify(peer,evidence);
  const pending=await status();
  assert.equal(pending.kind,'GUARDIAN');
  assert.equal(pending.state,'VERIFIED');
  const assent={...accept,id:pending.id};
  assert.equal((await call(peer,{...assent,currentPassword:randomUUID()})).status,403);
  assert.equal((await call(student,assent)).status,409);
  assert.equal((await (await call(peer,assent)).json()).state,'ACTIVE');
  assert.equal((await (await call(peer,{action:'withdraw',id:pending.id})).json()).state,'GUARDIAN_REQUIRED');
  assert.equal((await call(peer,assent)).status,409);
  assert.equal((await call(peer,assent)).status,429);
  clock+=86400001;
  verified.verify(peer,evidence);
  assert.equal((await call(peer,{...accept,id:(await status()).id})).status,200);
  verified.revoke(peer);
  assert.equal((await status()).state,'GUARDIAN_REQUIRED');
});

test('adult consent uses Malaysia midnight and distinguishes missing birth dates and restricted accounts',t=>{
  const {env,student}=adults(t);
  const registry=consentRegistry({...env,EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2'});
  const user={...student,studentProfile:{dateOfBirth:new Date('2008-06-15')}};
  const now=t.mock.method(Date,'now',()=>Date.parse('2026-06-14T15:59:59Z'));
  assert.equal(registry.status(user).state,'GUARDIAN_REQUIRED');
  assert.throws(()=>registry.choose(user,null,'declare'));
  now.mock.mockImplementation(()=>Date.parse('2026-06-14T16:00:00Z'));
  assert.equal(registry.status(user).state,'CONFIRM');
  assert.equal(registry.active(user),null);
  assert.equal(registry.status({...user,studentProfile:null}).state,'BIRTH_REQUIRED');
  assert.equal(registry.status({...user,status:'INACTIVE'}).state,'UNAVAILABLE');
  assert.equal(registry.status({...user,role:'ADMIN'}).state,'UNAVAILABLE');
  registry.choose(user,null,'declare');
  assert.ok(registry.active(user));
  assert.equal(registry.active({...user,studentProfile:{dateOfBirth:new Date('2008-06-16')}}),null);
});

test('exhibition: verified local permission, Student assent, both modes, save and withdrawal without inference traffic',async t=>{
  const {env,db,student,proof,send,sent,file,dir}=adults(t);
  Object.assign(env,{EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2'});
  delete env.DEEPSEEK_PRIVACY_APPROVAL;
  const dob=new Date();
  dob.setUTCFullYear(dob.getUTCFullYear()-15);
  const password=randomUUID(),secret=randomUUID();
  const child={...student,studentProfile:{dateOfBirth:dob},password:await bcrypt.hash(password,10),revokedSessions:[]};
  db.user={findUnique:async()=>child};
  const registry=consentRegistry(env),engine=createDeepSeek({env,send});
  const ledger=readFileSync(file,'utf8');
  const permission={kind:'GUARDIAN',guardianIdentityChecked:true,parentalResponsibilityChecked:true,
    guardianSigned:true,termsReviewedTogether:true,localMatchingOnly:true,hostingClearance:randomUUID()};
  const grant={...proof,notice:'local-guardian-1',verifiedBirthDate:dob.toISOString().slice(0,10),permission};
  for(const key of Object.keys(permission))
    assert.throws(()=>registry.verify(child,{...grant,permission:{...permission,[key]:undefined}}));
  for(const [key,value] of Object.entries({...env,NODE_ENV:'test',DEEPSEEK_MINOR_APPROVAL:'',DEEPSEEK_PRIVACY_APPROVAL:''})){
    const old=process.env[key];process.env[key]=value;
    t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old;});
  }
  const server=createApp(db,{jwtSecret:secret,uploadsDir:dir}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const call=(body,profile=false)=>fetch('http://127.0.0.1:'+server.address().port+'/api/student/'+(profile?'profile':'roadmap-consent'),{
    method:profile?'PUT':body?'POST':'GET',headers:{'Content-Type':'application/json',
      Authorization:'Bearer '+issueSession(child,secret)},body:body&&JSON.stringify(body)});
  for(const dateOfBirth of [null,'1990-01-01']){
    const response=await call({name:'Test Student',email:child.email,phone:'0000000000',dateOfBirth},true);
    assert.equal((await response.json()).code,'BIRTH_REVIEW');
  }
  assert.equal((await (await call()).json()).state,'GUARDIAN_REQUIRED');
  assert.equal((await call({action:'declare',adultConfirmed:true,overseasConsent:true,
    notice:env.DEEPSEEK_NOTICE_VERSION,currentPassword:password})).status,422);
  registry.verify(child,grant);
  const pending=await (await call()).json();
  assert.equal(pending.localOnly,true);
  assert.equal(pending.notice,grant.notice);
  assert.equal(await engine.forStudent(db,child),null);
  const accept={action:'accept',id:pending.id,notice:pending.notice,currentPassword:password};
  assert.equal((await call({...accept,currentPassword:randomUUID()})).status,403);
  assert.equal((await (await call(accept)).json()).state,'ACTIVE');
  const client=await engine.forStudent(db,child);
  const packages=[{subjects:['Mathematics']},{subjects:['Science']}];
  for(const grade of ['A','F']){
    const input=plan(grade);
    input.academic.results.push({subjectCode:'SCI',subjectName:'Science',grade:'B'});
    input.academic.results[0].subjectName='Mathematics';
    const ranked=await client.rank({...input,packages});
    assert.equal(ranked.packages[0].aiReason.subject,grade==='A'?'Mathematics':'Science');
  }
  const offerings=mappedRecords('COMPUTING').slice(0,4).flatMap(r=>mockContrastingOfferings(r));
  const saved=[];
  const repo={...mockRepository({offerings}).db,$transaction:fn=>fn(repo),$queryRaw:async()=>[{id:101}],
    recommendation:{findFirst:async()=>null,create:async({data})=>{saved.push(data);return {id:saved.length};}}};
  for(const request of [{mode:'ASSESSMENT'},{mode:'CUSTOM',selectedField:'COMPUTING'}]){
    const input={format:'unified-v1',request};
    const {snapshot}=await generateUnifiedRoadmap(repo,child.id,input,client);
    assert.equal(snapshot.recommendationBasis,'LOCAL_MATCH');
    assert.equal(snapshot.degrees.length,3);
    assert.ok(snapshot.degrees.every(p=>offerings.some(o=>o.programmeId===p.programmeId)));
    await saveUnifiedRoadmap(repo,child.id,{...input,revision:snapshot.revision},client);
    assert.deepEqual(saved.at(-1).decisionTrace.unifiedRoadmap,snapshot);
  }
  assert.equal((await (await call({action:'withdraw',id:pending.id})).json()).state,'GUARDIAN_REQUIRED');
  await assert.rejects(client.rank(plan('A')),{code:'AI_STALE'});
  assert.equal(await engine.forStudent(db,child),null);
  assert.equal(sent.length,0);
  assert.equal(readFileSync(file,'utf8'),ledger);
});

test('live guardian scope requires a safe age policy, published notice, explicit permission and fresh assent',async t=>{
  const {env,db,student,proof,send,sent,dir,file}=adults(t);
  const dob=new Date();
  dob.setUTCFullYear(dob.getUTCFullYear()-16);
  const secret=randomUUID(),password=randomUUID();
  const child={...student,studentProfile:{dateOfBirth:dob},password:await bcrypt.hash(password,10),revokedSessions:[]};
  db.user={findUnique:async()=>child};
  Object.assign(env,{EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2'});
  const old=consentRegistry(env);
  old.choose(student,null,'declare');
  const verifiedBirthDate=dob.toISOString().slice(0,10);
  const permission={kind:'GUARDIAN',guardianIdentityChecked:true,parentalResponsibilityChecked:true,
    guardianSigned:true,termsReviewedTogether:true};
  old.verify(child,{...proof,verifiedBirthDate,notice:'local-guardian-1',
    permission:{...permission,localMatchingOnly:true,hostingClearance:randomUUID()}});
  old.choose(child,old.status(child).id,'accept');
  delete env.DEEPSEEK_PRIVACY_APPROVAL;
  Object.assign(env,{DEEPSEEK_MINOR_LIVE_ENABLED:'true',EDUPATH_MINOR_MIN_AGE:'16',
    CLIENT_ORIGIN:'https://school.example.invalid'});
  for(const key of ['CLIENT_ORIGIN','EDUPATH_MINOR_MIN_AGE'])
    assert.throws(()=>consentRegistry({...env,[key]:undefined}));
  for(const age of ['14','15','18','16.5',''])
    assert.throws(()=>consentRegistry({...env,EDUPATH_MINOR_MIN_AGE:age}));
  assert.throws(()=>consentRegistry({...env,CLIENT_ORIGIN:'http://school.example.invalid'}));
  const registry=consentRegistry(env),engine=createDeepSeek({env,send});
  assert.equal(registry.active(student),old.active(student));
  assert.equal(registry.status(child).state,'GUARDIAN_REQUIRED');
  assert.equal(await engine.forStudent(db,child),null);
  assert.equal(consentRegistry({...env,EDUPATH_MINOR_MIN_AGE:'17'}).status(child).state,'MINOR_UNAVAILABLE');
  const grant={...proof,verifiedBirthDate,notice:guardianVersion,
    permission:{...permission,overseasProcessingAuthorized:true,deepSeekRankingAuthorized:true}};
  assert.throws(()=>registry.verify(child,{...grant,permission:{...permission,overseasProcessingAuthorized:true}}));
  assert.throws(()=>registry.verify(child,{...grant,notice:'local-guardian-1'}));
  registry.verify(child,grant);
  assert.equal(await engine.forStudent(db,child),null);
  for(const [key,value] of Object.entries({...env,NODE_ENV:'test'})){
    const prev=process.env[key];process.env[key]=value;
    t.after(()=>{if(prev===undefined)delete process.env[key];else process.env[key]=prev;});
  }
  const server=createApp(db,{jwtSecret:secret,uploadsDir:dir}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const call=body=>fetch('http://127.0.0.1:'+server.address().port+'/api/student/roadmap-consent',{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+issueSession(child,secret)},
    body:body&&JSON.stringify(body)});
  const pending=await (await call()).json();
  assert.equal(pending.externalGuardian,true);
  assert.equal(pending.url,env.CLIENT_ORIGIN+guardianPath);
  const published=await fetch('http://127.0.0.1:'+server.address().port+guardianPath);
  assert.equal(published.status,200);
  assert.equal(await published.text(),guardianVersion+'\n\n'+guardianNotice);
  assert.match(guardianNotice,/penjaga/);
  assert.match(guardianNotice,/guardian/);
  const accept={action:'accept',id:pending.id,notice:grant.notice,currentPassword:password};
  assert.equal((await call(accept)).status,422);
  assert.equal((await call({...accept,overseasConsent:true,currentPassword:randomUUID()})).status,403);
  assert.equal((await (await call({...accept,overseasConsent:true})).json()).state,'ACTIVE');
  const client=await engine.forStudent(db,child);
  const repo=mockRepository({offerings:mappedRecords('COMPUTING').slice(0,4).flatMap(r=>mockContrastingOfferings(r))}).db;
  for(const request of [{mode:'ASSESSMENT'},{mode:'CUSTOM',selectedField:'COMPUTING'}]){
    const input={format:'unified-v1',request};
    const {snapshot}=await generateUnifiedRoadmap(repo,child.id,input,client);
    assert.equal(snapshot.recommendationBasis,'DEEPSEEK');
    assert.equal((await generateUnifiedRoadmap(repo,child.id,input,client,true)).snapshot.revision,snapshot.revision);
  }
  assert.equal(sent.length,2);
  for(const payload of sent){
    assert.deepEqual(Object.keys(payload).sort(),['field','mode','options']);
    assert.doesNotMatch(JSON.stringify(payload),/grade|subject|student|guardian|answer|score|@|userId|offer[i]?ngId|birth|attemptId/i);
  }
  assert.equal(readFileSync(file,'utf8').trim().split('\n').length,3);
  await assert.rejects(client.rank(plan('F')),{code:'AI_LIMIT'});
  // Exercise upstream failure and cached-result revocation without real API traffic.
  const providerFailure=createDeepSeek({env:{...env,DEEPSEEK_STUDENT_PER_MINUTE:'3'},
    send:async()=>new Response(null,{status:402})});
  await assert.rejects((await providerFailure.forStudent(db,child)).rank(plan('A')),{code:'AI_BALANCE'});
  assert.equal(consentRegistry({...env,CLIENT_ORIGIN:'https://other.example.invalid'}).active(child),null);
  registry.revoke(child);
  await assert.rejects(generateUnifiedRoadmap(repo,child.id,
    {format:'unified-v1',request:{mode:'CUSTOM',selectedField:'COMPUTING'}},client,true),{code:'AI_STALE'});
  await assert.rejects(client.rank(plan('A')),{code:'AI_STALE'});
  assert.equal(sent.length,2);
});

test('Railway worker preserves active matching-only consent without asking again or dispatching minor data',async t=>{
  const {env,student,db,proof}=adults(t);
  Object.assign(env,{EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2'});
  const dob=new Date();
  dob.setUTCFullYear(dob.getUTCFullYear()-15);
  const minor={...student,studentProfile:{dateOfBirth:dob}};
  const previous=consentRegistry(env);
  const workerEnv={...env,EDUPATH_ROADMAP_WORKER:'true',EDUPATH_RAILWAY_STUDENTS:'true'};
  const registry=consentRegistry(workerEnv);
  let calls=0;
  const engine=createDeepSeek({env:workerEnv,bridge:()=>{calls++;},send:()=>{calls++;}});
  assert.equal(registrationGuardians(workerEnv),null);
  assert.equal(registry.status(minor).state,'GUARDIAN_REQUIRED');
  assert.equal(registry.status(minor).localOnly,true);
  assert.equal(await engine.forStudent(db,minor),null);
  previous.verify(minor,{...proof,notice:'local-guardian-1',verifiedBirthDate:dob.toISOString().slice(0,10),
    permission:{kind:'GUARDIAN',guardianIdentityChecked:true,parentalResponsibilityChecked:true,
      guardianSigned:true,termsReviewedTogether:true,localMatchingOnly:true,hostingClearance:randomUUID()}});
  const {id,state}=registry.status(minor);
  assert.equal(state,'VERIFIED');
  assert.equal(await engine.forStudent(db,minor),null);
  previous.choose(minor,id,'accept');
  assert.equal(registry.status(minor).state,'ACTIVE');
  assert.equal(registry.active(minor),id);
  const client=await engine.forStudent(db,minor);
  assert.equal((await client.rank(plan('A'))).basis,'LOCAL_MATCH');
  registry.choose(minor,id,'withdraw');
  await assert.rejects(client.rank(plan('A')),{code:'AI_STALE'});
  assert.equal(calls,0);
});

for(const age of [16,15])test(`verified ${age} guardian and student assent permit only authenticated Ollama worker inference`,async t=>{
  const {env,student,db,proof}=adults(t);
  const token=(randomUUID()+randomUUID()).slice(0,43);
  Object.assign(env,{EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2',
    EDUPATH_ROADMAP_WORKER:'true',EDUPATH_WORKER_TOKEN:token,EDUPATH_RAILWAY_STUDENTS:'true',
    CLIENT_ORIGIN:'https://school.example.invalid',EDUPATH_MINOR_MIN_AGE:String(age)});
  const app=express(),bridge=installBridge(app,env);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const post=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+workerPath+'/'+path,{
    method:'POST',headers:{authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const registry=consentRegistry(env),invites=registrationGuardians(env);
  const engine=createDeepSeek({env,bridge,send:()=>assert.fail('No cloud fallback')});
  const child=age=>({...student,studentProfile:{dateOfBirth:new Date(Date.UTC(new Date().getUTCFullYear()-age,0,1))}});
  const checks=age=>({email:student.email,verifiedBirthDate:child(age).studentProfile.dateOfBirth.toISOString().slice(0,10),
    identityChecked:true,guardianIdentityChecked:true,parentalResponsibilityChecked:true,
    verifier:proof.verifier,evidence:proof.evidence,expiresAt:proof.expiresAt});
  assert.equal(registry.status(child(age-1)).state,'MINOR_UNAVAILABLE');
  const user=child(age),day=checks(age).verifiedBirthDate;
  assert.equal(registry.status(user).state,'GUARDIAN_REQUIRED');
  const policy=workerPolicy(env);
  assert.ok(policy.text.includes(age+'–17'));
  const input={notice:policy.version,reviewedTogether:true,authorizeWorkerRanking:true};
  const witness={...checks(age),notice:policy.version,guardianConfirmedInPerson:true};
  assert.equal(invites.claim(student.email,checks(age-1).verifiedBirthDate,input),null);
  assert.throws(()=>invites.confirm(user,witness));
  if(age===15)assert.throws(()=>invites.claim(student.email,day,{...input,notice:workerGuardianVersion}));
  assert.throws(()=>invites.claim(student.email,day,{...input,guardianIdentityChecked:true}));
  if(age===15){
    const now=Date.now(),clock=t.mock.method(Date,'now',()=>now);
    const expiring={...user,id:303};
    invites.claim(student.email,day,input)(expiring);
    clock.mock.mockImplementation(()=>now+86400000);
    assert.equal(registry.status(expiring).state,'GUARDIAN_REQUIRED');
    assert.throws(()=>invites.confirm(expiring,witness));
    clock.mock.restore();
    invites.claim(student.email,day,input)(user);
    registry.choose(user,registry.status(user).id,'withdraw');
    assert.equal(registry.status(user).state,'GUARDIAN_REQUIRED');
    assert.throws(()=>invites.confirm(user,witness));
  }
  invites.claim(student.email,day,input)(user);
  assert.equal(consentRegistry(env).status(user).state,'GUARDIAN_PENDING');
  assert.equal(await engine.forStudent(db,user),null);
  assert.throws(()=>invites.claim(student.email,day,input)(user));
  assert.throws(()=>invites.confirm(user,{...witness,email:'different@example.invalid'}));
  assert.throws(()=>invites.confirm(user,{...witness,guardianConfirmedInPerson:false}));
  assert.throws(()=>invites.confirm({...user,id:202},witness));
  assert.throws(()=>invites.confirm({...user,sessionVersion:3},witness));
  invites.confirm(user,witness);
  assert.throws(()=>invites.confirm(user,witness));
  const receipt=JSON.parse(readFileSync(join(env.DEEPSEEK_CONSENT_DIR,'worker-guardian-101.json'),'utf8'));
  assert.equal(receipt.digitalConsent.status,'GRANTED');
  assert.equal(receipt.digitalConsent.notice,policy.version);
  assert.ok(Date.parse(receipt.digitalConsent.at)<=Date.parse(receipt.verifiedAt));
  const {id,state}=registry.status(user);
  assert.equal(state,'VERIFIED');
  assert.equal(await engine.forStudent(db,user),null);
  registry.choose(user,id,'accept');
  assert.equal(consentRegistry(env).active(user),id);
  const expanded=consentRegistry({...env,EDUPATH_MINOR_MIN_AGE:'15'});
  assert.equal(expanded.active(user),id);
  assert.throws(()=>invites.claim(student.email,day,input)(user));
  assert.equal(expanded.active({...user,sessionVersion:user.sessionVersion+1}),null);
  assert.equal(consentRegistry({...env,EDUPATH_MINOR_MIN_AGE:'16'}).active(user),age===15?null:id);
  const client=await engine.forStudent(db,user);
  const claim=post('claim',{});
  await once(server,'request');
  const pending=client.rank({...plan('A'),degrees:[{name:'Computer Science'},{name:'Business Administration'}]});
  const job=await (await claim).json();
  assert.doesNotMatch(JSON.stringify(job),/grade|subject|userId|student|score|answer|email|@|programmeId|offeringId/i);
  const live=process.env.EDUPATH_TEST_LOCAL_R1==='true';
  const picks=live?await createDeepSeek({env:{EDUPATH_LOCAL_OLLAMA:'true'},timeout:75000}).infer(workerInput.parse(job.input)):
    {packages:[],post:[],degrees:[{id:1,reason:'FIELD'},{id:2,reason:'FIELD'}]};
  assert.equal((await post('result',{id:job.id,picks})).status,204);
  const result=await pending;
  assert.equal(result.ranking.modelVersion,'deepseek-r1:7b');
  assert.equal(result.ranking.modelInvoked,true);
  if(live)t.diagnostic('Local R1 validated selections: '+picks.degrees.map(p=>p.id).join(','));
  registry.choose(user,id,'withdraw');
  assert.equal(expanded.active(user),null);
  await assert.rejects(client.rank(plan('A')),{code:'AI_STALE'});
});

test('outbound worker requires dedicated auth, new adult consent and validated, single-use rankings',async t=>{
  const {env,db,student,file}=adults(t);
  Object.assign(env,{EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2'});
  consentRegistry(env).choose(student,null,'declare');
  const token=(randomUUID()+randomUUID()).slice(0,43);
  Object.assign(env,{EDUPATH_ROADMAP_WORKER:'true',EDUPATH_WORKER_TOKEN:token,EDUPATH_RAILWAY_STUDENTS:'true'});
  const app=express();
  assert.throws(()=>installBridge(app,{...env,EDUPATH_WORKER_TOKEN:''}));
  for(const minimum of ['15','16']){
    const settings={...env,EDUPATH_MINOR_MIN_AGE:minimum};
    assert.equal(typeof installBridge(express(),settings),'function');
    assert.throws(()=>installBridge(express(),{...settings,DEEPSEEK_STUDENT_ENABLED:'false',EDUPATH_INITIALIZE_LEDGER:'true'}),
      {message:'Invalid worker configuration: DEEPSEEK_STUDENT_ENABLED, EDUPATH_INITIALIZE_LEDGER'});
  }
  assert.throws(()=>createDeepSeek({env}));
  const bridge=installBridge(app,env,1200);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const post=(path,body,secret=token)=>fetch('http://127.0.0.1:'+server.address().port+workerPath+'/'+path,{
    method:'POST',headers:{authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post('claim',{},randomUUID())).status,401);
  assert.equal((await post('result',{},randomUUID())).status,401);
  const engine=createDeepSeek({env,bridge,send:()=>assert.fail('Unexpected paid request')});
  const registry=consentRegistry(env);
  assert.equal(registry.notice,workerNotice);
  assert.equal(await engine.forStudent(db,student),null);
  const {id}=registry.choose(student,null,'declare');
  const client=await engine.forStudent(db,student);
  assert.equal(await engine.forStudent(db,{...student,studentProfile:{dateOfBirth:new Date(Date.now()-86400000)}}),null);
  const input=plan('A');
  const initial=readFileSync(file,'utf8');
  const claim=post('claim');
  await once(server,'request');
  const result=Promise.all([client.rank(input),client.rank(input)]);
  const job=await (await claim).json();
  assert.doesNotMatch(JSON.stringify(job),/grade|subject|userId|student|score|answer|email|@|programmeId|offeringId/i);
  assert.throws(()=>workerInput.parse({...job.input,grades:[]}));
  const reply={id:job.id,picks:{packages:[],post:[],degrees:[{id:1,reason:'FIELD'}]}};
  assert.equal((await post('result',reply)).status,204);
  assert.equal((await post('result',reply)).status,409);
  assert.equal((await result)[0].ranking.modelVersion,'deepseek-r1:7b');
  const bad=assert.rejects(client.rank(plan('B')),{code:'AI_INVALID'});
  const second=await (await post('claim')).json();
  reply.picks.degrees[0].id=999;
  await post('result',{...reply,id:second.id});
  await bad;
  await assert.rejects(client.rank(plan('C')),{code:'AI_LIMIT'});
  assert.equal(readFileSync(file,'utf8'),initial);
  registry.choose(student,id,'withdraw');
  await assert.rejects(client.rank(input),{code:'AI_STALE'});
  await assert.rejects(bridge(job.input,()=>true),{code:'AI_NETWORK'});
});

test('exhibition consent is personal, adult-only and never exports grade-derived information',async t=>{
  const {env,student,db,send,sent}=adults(t);
  Object.assign(env,{EDUPATH_EXHIBITION:'true',DEEPSEEK_NOTICE_VERSION:'fyp-adult-2'});
  delete env.DEEPSEEK_PRIVACY_APPROVAL;
  const registry=consentRegistry(env);
  const engine=createDeepSeek({env,send});
  for(const profile of [null,{dateOfBirth:new Date(Date.now()-86400000)}]){
    const other={...student,studentProfile:profile};
    assert.throws(()=>registry.choose(other,null,'declare'));
    assert.equal(await engine.forStudent(db,other),null);
  }
  assert.equal(registry.status(student).state,'CONFIRM');
  const {id}=registry.choose(student,null,'declare');
  const client=await engine.forStudent(db,student);
  await client.rank(plan('A'));
  await client.rank(plan('F'));
  assert.deepEqual(sent[0].grades,[]);
  assert.deepEqual(sent[0],sent[1]);
  assert.equal(await engine.forStudent(db,{...student,id:222}),null);
  registry.choose(student,id,'withdraw');
  await assert.rejects(client.rank(plan('A')),{code:'AI_STALE'});
  assert.equal(sent.length,2);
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
  const {env,student,db,send,sent,registry,proof}=adults(t);
  const peer={...student,id:202};
  registry.verify(peer,{...proof,evidence:randomUUID()});
  registry.choose(peer,registry.status(peer).id,'accept');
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

test('local FYP accepts ordinary adult and Form 3 accounts only with scoped permission and no cloud dispatch',async t=>{
  const {dir,db,student,proof}=adults(t);
  const env={NODE_ENV:'test',EDUPATH_LOCAL_OLLAMA:'true',EDUPATH_LOCAL_STUDENTS:'true',
    DEEPSEEK_STUDENT_DATABASE:'test_school',DATABASE_URL:'mysql://localhost/test_school',DEEPSEEK_CONSENT_DIR:dir};
  for(const bad of [{NODE_ENV:'production'},{DATABASE_URL:'mysql://example.org/test_school'},
    {EDUPATH_LOCAL_OLLAMA:'false'},{DEEPSEEK_STUDENT_ENABLED:'true'},{DEEPSEEK_MINOR_LIVE_ENABLED:'true'}])
    assert.throws(()=>createDeepSeek({env:{...env,...bad}}));
  const registry=consentRegistry(env);
  const sent=[];
  const engine=createDeepSeek({env,send:async(url,opts)=>{
    sent.push(url);
    assert.equal(opts.headers.Authorization,undefined);
    assert.doesNotMatch(opts.body,/@|userId|birth|verifier|password|guardian|attemptId|thinking/);
    const {options,grades}=JSON.parse(JSON.parse(opts.body).prompt.split('<｜User｜>')[1].split('<｜Assistant｜>')[0]);
    assert.deepEqual(grades,[['MATH','STRONG']]);
    const picks=Object.fromEntries(Object.entries(options).map(([k,v])=>[k,v.slice(0,3).map(({id})=>({id,reason:'FIELD'}))]));
    return Response.json({done:true,done_reason:'stop',model:'deepseek-r1:7b',response:JSON.stringify(picks)});
  }});
  assert.equal(await engine.forStudent(db,student),null);
  assert.equal(registry.status(student).state,'CONFIRM');
  registry.choose(student,null,'declare');
  assert.equal((await (await engine.forStudent(db,student)).rank(plan('A'))).ranking.modelVersion,'deepseek-r1:7b');
  const dateOfBirth=new Date();
  dateOfBirth.setUTCFullYear(dateOfBirth.getUTCFullYear()-15);
  const minor={...student,id:103,studentProfile:{dateOfBirth}};
  assert.equal(registry.status(minor).state,'GUARDIAN_REQUIRED');
  assert.equal(await engine.forStudent(db,minor),null);
  const invites=registrationGuardians(env),day=dateOfBirth.toISOString().slice(0,10);
  const code=invites.issue({email:minor.email,verifiedBirthDate:day,identityChecked:true,guardianIdentityChecked:true,
    parentalResponsibilityChecked:true,evidence:proof.evidence,verifier:proof.verifier,expiresAt:proof.expiresAt});
  assert.throws(()=>invites.claim(minor.email,day,{code,notice:guardianVersion,reviewedTogether:true,authorizeOverseasRanking:true}));
  invites.claim(minor.email,day,{code,notice:ollamaVersion,reviewedTogether:true,authorizeLocalRanking:true})(minor);
  assert.equal(await engine.forStudent(db,minor),null);
  const {id}=registry.status(minor);
  registry.choose(minor,id,'accept');
  for(const diff of [{id:104},{role:'ADMIN'},{sessionVersion:88},{status:'INACTIVE'}])
    assert.equal(await engine.forStudent(db,{...minor,...diff}),null);
  assert.equal(await engine.forStudent({$queryRaw:async()=>[{target:'wrong'}]},minor),null);
  const client=await engine.forStudent(db,minor);
  assert.equal((await client.rank(plan('A',103))).ranking.modelVersion,'deepseek-r1:7b');
  registry.choose(minor,id,'withdraw');
  await assert.rejects(client.rank(plan('A',103)),{code:'AI_STALE'});
  assert.deepEqual(sent,Array(2).fill('http://127.0.0.1:11434/api/generate'));
});

test('digital registration needs a witnessed, fresh, account-bound code and later student assent',async t=>{
  const {env,db,dir,send,sent,proof}=adults(t);
  assert.equal(registrationGuardians(env),null);
  Object.assign(env,{CLIENT_ORIGIN:'https://school.example.invalid',DEEPSEEK_MINOR_LIVE_ENABLED:'true',
    EDUPATH_MINOR_MIN_AGE:'16',EDUPATH_EXHIBITION:'false'});
  assert.equal(registrationGuardians({...env,EDUPATH_EXHIBITION:'true'}),null);
  const invitations=registrationGuardians(env);
  const dob=new Date();
  dob.setUTCFullYear(dob.getUTCFullYear()-16);
  const dateOfBirth=dob.toISOString().slice(0,10),email='minor@example.invalid';
  const checks={email,verifiedBirthDate:dateOfBirth,identityChecked:true,guardianIdentityChecked:true,
    parentalResponsibilityChecked:true,evidence:proof.evidence,verifier:proof.verifier,expiresAt:proof.expiresAt};
  assert.throws(()=>invitations.issue({...checks,parentalResponsibilityChecked:false}));
  assert.throws(()=>invitations.issue({...checks,verifiedBirthDate:new Date().toISOString().slice(0,10)}));
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const guardian={code:invitations.issue(checks),notice:guardianVersion,reviewedTogether:true,authorizeOverseasRanking:true};
  now+=600001;
  assert.equal(invitations.claim(email,dateOfBirth,guardian),null);
  guardian.code=invitations.issue(checks);
  assert.equal(invitations.claim('different@example.invalid',dateOfBirth,guardian),null);
  assert.equal(invitations.claim(email,'2000-01-01',guardian),null);
  const users=[];
  db.user={create:async({data})=>{
    const user={...data,id:400+users.length,status:'ACTIVE',sessionVersion:0,createdAt:new Date(),
      studentProfile:data.studentProfile.create};
    users.push(user);
    return user;
  }};
  db.$transaction=fn=>fn(db);
  for(const [key,value] of Object.entries({...env,NODE_ENV:'test'})){
    const old=process.env[key];process.env[key]=value;
    t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old;});
  }
  const server=createApp(db,{jwtSecret:randomUUID(),uploadsDir:dir}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port+'/api/auth/';
  assert.deepEqual(await (await fetch(base+'guardian-policy')).json(),
    {available:true,notice:guardianVersion,url:guardianPath,minimumAge:16});
  const password=randomUUID();
  const submit=async fields=>(await fetch(base+'register',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'Test Student',email,dateOfBirth,password,confirmPassword:password,
      phone:'0000000000',acceptedTerms:true,...fields})})).status;
  assert.equal(await submit({guardian:{...guardian,notice:'old'}}),422);
  assert.equal(await submit({guardian:{...guardian,authorizeOverseasRanking:false}}),422);
  assert.equal(users.length,0);
  assert.equal(await submit({guardian}),202);
  assert.equal(await submit({guardian}),422);
  assert.equal(await submit({email:'no-ai@example.invalid'}),202);
  assert.equal(users.length,2);
  const registry=consentRegistry(env),student=users[0];
  assert.equal(registry.status(users[1]).state,'GUARDIAN_REQUIRED');
  const saved=readFileSync(join(dir,'live-guardian-400.json'),'utf8');
  assert.equal(saved.includes(guardian.code)||saved.includes(email),false);
  assert.deepEqual(JSON.parse(saved).digitalConsent,{status:'GRANTED',at:new Date(now).toISOString(),notice:guardianVersion});
  const engine=createDeepSeek({env,send});
  assert.equal(await engine.forStudent(db,student),null);
  const {id,state}=registry.status(student);
  assert.equal(state,'VERIFIED');
  registry.choose(student,id,'accept');
  await (await engine.forStudent(db,student)).rank(plan('B',student.id));
  assert.equal(sent.length,1);
  registry.choose(student,id,'withdraw');
  assert.equal(await engine.forStudent(db,student),null);
});
