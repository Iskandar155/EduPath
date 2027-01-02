import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {z} from 'zod';
import express from 'express';
import {registerGuardianAdmin} from '../../server/guardianAdmin.js';
import {consentRegistry,registrationGuardians} from '../../server/studentConsent.js';
import {workerPolicy} from '../../server/guardianNotice.js';

test('guardian queue: separate admin review, password, rejection, stale decisions, assent and reuse',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'edu-review-'));
  t.after(()=>{for(const f of readdirSync(dir))unlinkSync(join(dir,f));rmdirSync(dir);});
  const env={EDUPATH_EXHIBITION:'true',EDUPATH_RAILWAY_STUDENTS:'true',EDUPATH_ROADMAP_WORKER:'true',
    EDUPATH_MINOR_MIN_AGE:'15',DEEPSEEK_STUDENT_ENABLED:'true',DEEPSEEK_DEMO_ENABLED:'false',
    DEEPSEEK_NOTICE_VERSION:'fyp-adult-2',CLIENT_ORIGIN:'https://test.invalid',
    DEEPSEEK_NOTICE_URL:'https://test.invalid/privacy',DEEPSEEK_CONSENT_DIR:dir,DEEPSEEK_STUDENT_DATABASE:'fixture'};
  const registry=consentRegistry(env),operator=registrationGuardians(env),notice=workerPolicy(env).version;
  const day=(new Date().getUTCFullYear()-15)+'-01-01';
  const students=[1,2].map(id=>({id,name:'Synthetic',role:'STUDENT',email:id+'@example.invalid',status:'ACTIVE',
    sessionVersion:0,createdAt:new Date(),studentProfile:{dateOfBirth:new Date(day)}}));
  const apply=user=>operator.claim(user.email,day,{notice,authorizeWorkerRanking:true,reviewedTogether:true})(user);
  const [student,peer]=students;
  students.forEach(apply);
  const app=express(),password=randomUUID();
  app.use(express.json());
  const pass=(_req,_res,next)=>next();
  registerGuardianAdmin(app,{env,prisma:{$queryRaw:async()=>[{target:'fixture'}],user:{
    findMany:async()=>students,findUnique:async({where})=>students.find(u=>u.id===where.id)}},
    authenticate:(req,res,next)=>{if(!req.headers.authorization)return res.sendStatus(401);req.user={id:99,role:req.headers.authorization};next();},
    admin:(req,res,next)=>req.user.role==='ADMIN'?next():res.sendStatus(403),
    asyncRoute:fn=>(req,res,next)=>fn(req,res).catch(next),limit:pass,passwordInput:z.string().min(1),
    reauthenticate:async(req,value)=>value===password});
  app.use((e,req,res,next)=>res.sendStatus(e instanceof z.ZodError?422:e.status||500));
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const endpoint='http://127.0.0.1:'+server.address().port+'/api/admin/students/guardian-consent';
  const call=(body,role='ADMIN',id=1)=>fetch(endpoint+(body?'/'+id:''),{
    method:body?'POST':'GET',headers:{Authorization:role,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const queue=async()=>(await (await call()).json()).requests;
  assert.equal((await call(null,'')).status,401);
  assert.equal((await call(null,'STUDENT')).status,403);
  const rows=await queue();
  assert.equal(rows.length,2);
  assert.ok(!JSON.stringify(rows).includes(day));
  const verify={action:'verify',currentPassword:password,requestId:rows.find(r=>r.studentId===1).requestId,
    notice,verifiedBirthDate:day,expiresAt:new Date(Date.now()+3600000).toISOString(),identityChecked:true,
    guardianIdentityChecked:true,parentalResponsibilityChecked:true,guardianConfirmedInPerson:true};
  assert.equal((await call(verify,'STUDENT')).status,403);
  assert.equal((await call({...verify,currentPassword:'wrong'})).status,403);
  assert.equal((await call({...verify,verifiedBirthDate:'2000-01-01'})).status,422);
  assert.equal((await call({...verify,guardianConfirmedInPerson:false})).status,422);
  assert.equal((await call(verify,'ADMIN',2)).status,409);
  assert.equal((await call(verify)).status,200);
  assert.equal((await call(verify)).status,409);
  const audit=readFileSync(join(dir,verify.requestId+'.closed'),'utf8');
  assert.equal(JSON.parse(audit).review.adminId,99);
  assert.ok(!audit.includes(password)&&!audit.includes(day));
  const grant=registry.status(student);
  assert.equal(grant.state,'VERIFIED');
  assert.equal(registry.active(student),null);
  registry.choose(student,grant.id,'accept');
  assert.equal(consentRegistry(env).active(student),grant.id);
  const reject={action:'reject',requestId:(await queue())[0].requestId,currentPassword:password};
  assert.equal((await call(reject,'ADMIN',2)).status,200);
  assert.equal(registry.status(peer).state,'GUARDIAN_REQUIRED');
  assert.deepEqual(await queue(),[]);
  apply(peer);
  assert.equal((await call(reject,'ADMIN',2)).status,409);
  assert.equal(registry.active(student),grant.id);
  assert.equal((await queue()).length,1);
});
