import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import {createHash} from 'node:crypto';
import {mkdtempSync,unlinkSync,rmdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import express from 'express';
import {restrictExhibition} from '../../server/exhibition.js';
import { tmpdir } from 'node:os';
import { createApp } from '../../server/index.js';
import { securityConfig } from '../../server/productionSecurity.js';
import { issueSession } from '../../server/authSecurity.js';

const origin = 'https://school.example.invalid';
const secret = randomBytes(48).toString('base64url');
const config = {
  NODE_ENV:'production', CLIENT_ORIGIN:origin, PORT:'4000',
  AUTH_TRUSTED_PROXIES:'127.0.0.1',
  DATABASE_URL:'mysql://fixture:'+randomUUID()+'@localhost/isolated'
};

test('production fails closed on missing or ambiguous security settings',()=>{
  for (const [key,values] of Object.entries({
    NODE_ENV:['prod'], PORT:['0','-1','65536','80.0'],
    CLIENT_ORIGIN:['', '*','http://school.example.invalid',origin+'/path',origin+',','null'],
    AUTH_TRUSTED_PROXIES:['','true','0.0.0.0/0','127.0.0.1/8','::'],
    DATABASE_URL:['','invalid','mysql://localhost/isolated']
  })) for(const value of values) assert.throws(()=>securityConfig({...config,[key]:value},secret));
  for(const key of ['',randomUUID(),'a'.repeat(64)]) assert.throws(()=>securityConfig(config,key));
  assert.ok(securityConfig(config,secret).production);
  assert.ok(securityConfig({},secret).origins.has('http://edupath.test:8080'));
});

async function start(t, overrides={}) {
  for(const [key,value] of Object.entries({...config,...overrides})){
    const previous=process.env[key];
    process.env[key]=value;
    t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous;});
  }
  const student={id:1,email:'synthetic@example.invalid',role:'STUDENT',password:randomUUID(),status:'ACTIVE',sessionVersion:0,revokedSessions:[]};
  const db={$queryRaw:async()=>[],user:{findUnique:async()=>student}};
  const app=createApp(db,{jwtSecret:secret,uploadsDir:tmpdir()});
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(done=>server.close(done)));
  const call=(path,headers={},method='GET',body)=>fetch('http://127.0.0.1:'+server.address().port+path,
    {method,headers,body,redirect:'manual'});
  return {call,db,token:issueSession(student,secret)};
}
const tls={'X-Forwarded-Proto':'https',Origin:origin};
test('Railway demo requires private MySQL, persistent storage and a single HTTPS edge',async t=>{
  const domain='test-only.up.railway.app';
  const railway={...config,EDUPATH_RAILWAY_DEMO:'true',AUTH_TRUSTED_PROXIES:'',
    CLIENT_ORIGIN:'https://'+domain,RAILWAY_PUBLIC_DOMAIN:domain,EDUPATH_DEMO_IPS:'192.0.2.41',
    DATABASE_URL:'mysql://edupath_app:'+randomUUID()+'@mysql.railway.internal:3306/edupath_fyp?connection_limit=3&pool_timeout=10',
    PORT:'19874',RAILWAY_VOLUME_MOUNT_PATH:'/var/lib/edupath',
    DEEPSEEK_STUDENT_ENABLED:'false',DEEPSEEK_DEMO_ENABLED:'false',DEEPSEEK_SYNTHETIC_USER_IDS:'',
    DEEPSEEK_DEMO_LEDGER:'/var/lib/edupath/ai/spend.log'};
  for(const changes of [{DEEPSEEK_STUDENT_ENABLED:'true'},{RAILWAY_VOLUME_MOUNT_PATH:''},
    {DATABASE_URL:config.DATABASE_URL},{CLIENT_ORIGIN:origin},{EDUPATH_DEMO_IPS:'*'},{PORT:''}])
    assert.throws(()=>securityConfig({...railway,...changes},secret));
  const {call}=await start(t,railway);
  const edge={'X-Real-IP':'192.0.2.41','X-Railway-Edge':'test','X-Forwarded-Proto':'https',Origin:railway.CLIENT_ORIGIN};
  // Use native HTTP: fetch does not consistently allow overriding Host.
  const {request}=await import('node:http');
  const address=(await call('/')).url;
  const get=(path,headers={},method='GET')=>new Promise((resolve,reject)=>{
    request(new URL(path,address),{method,headers:{Host:domain,...edge,...headers}},res=>{
      res.resume();resolve(res);
    }).on('error',reject).end();
  });
  const ok=await get('/api/health');
  assert.equal(ok.statusCode,200);
  assert.match(ok.headers['strict-transport-security'],/max-age/);
  assert.equal(ok.headers['access-control-allow-origin'],railway.CLIENT_ORIGIN);
  for(const bad of [{Host:'other.invalid'},{Origin:origin},{'X-Forwarded-Proto':'http'},
    {'X-Railway-Edge':''},{'X-Real-IP':'192.0.2.42','X-Forwarded-For':'192.0.2.41'}])
    assert.equal((await get('/api/health',bad)).statusCode,403);
  assert.equal((await get('/api/auth/register',{},'POST')).statusCode,403);
  assert.equal((await get('/api/auth/me')).statusCode,401);
  assert.equal((await get('/readyz',{Host:'healthcheck.railway.app','X-Real-IP':''})).statusCode,200);
});
test('Railway student mode admits new IPs and registration only behind the existing secure edge',async t=>{
  const domain='school.up.railway.app';
  const env={...config,EDUPATH_RAILWAY_DEMO:'false',EDUPATH_RAILWAY_STUDENTS:'true',
    AUTH_TRUSTED_PROXIES:'',CLIENT_ORIGIN:'https://'+domain,RAILWAY_PUBLIC_DOMAIN:domain,
    DATABASE_URL:'mysql://edupath_app:'+randomUUID()+'@mysql.railway.internal:3306/edupath_fyp?connection_limit=3&pool_timeout=10',
    RAILWAY_VOLUME_MOUNT_PATH:'/var/lib/edupath',DEEPSEEK_STUDENT_DATABASE:'edupath_fyp',
    DEEPSEEK_CONSENT_DIR:'/var/lib/edupath/ai/consent',DEEPSEEK_DEMO_LEDGER:'/var/lib/edupath/ai/spend.log',
    DEEPSEEK_STUDENT_ENABLED:'false',DEEPSEEK_DEMO_ENABLED:'false'};
  for(const change of [{EDUPATH_RAILWAY_DEMO:'true'},{EDUPATH_DEMO_IPS:'*'},{DEEPSEEK_DEMO_ENABLED:'true'},
    {DATABASE_URL:config.DATABASE_URL},{DEEPSEEK_CONSENT_DIR:'/tmp'},{AUTH_TRUSTED_PROXIES:'127.0.0.1'}])
    assert.throws(()=>securityConfig({...env,...change},secret));
  const {call}=await start(t,env);
  const address=(await call('/')).url;
  const {request}=await import('node:http');
  const send=(ip,proto='https')=>new Promise((resolve,reject)=>{
    request(new URL('/api/auth/register',address),{method:'POST',headers:{
      Host:domain,'X-Real-IP':ip,'X-Railway-Edge':'fixture','X-Forwarded-Proto':proto,
      'Content-Type':'application/json'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject).end('{}');
  });
  for(const ip of ['192.0.2.42','2001:db8::1'])assert.equal(await send(ip),422);
  assert.equal(await send('192.0.2.42','http'),403);
  assert.equal(await send('not-an-ip'),403);
  await t.test('visitor credentials are separate from login and expire across network changes',async t=>{
  const code=randomBytes(24).toString('base64url');
  const hash=s=>createHash('sha256').update(s).digest('hex');
  const settings={...env,EDUPATH_EXHIBITION:'true',F7_ACCESS_SHA256:hash(randomUUID()),
    EDUPATH_VISITOR_HASHES:hash(code),EDUPATH_VISITOR_UNTIL:new Date(Date.now()+3600000).toISOString()};
  const dir=mkdtempSync(join(tmpdir(),'edupath-visit-'));
  const marker=join(dir,'visit-'+hash(code));
  t.after(()=>{if(existsSync(marker))unlinkSync(marker);rmdirSync(dir);});
  const outer=express();
  restrictExhibition(outer,{...settings,DEEPSEEK_CONSENT_DIR:dir});
  outer.use(async(req,res)=>{
    const r=await new Promise((resolve,reject)=>request(new URL(req.url,address),{headers:req.headers},resolve).on('error',reject).end());
    r.resume();res.status(r.statusCode).end();
  });
  const listener=outer.listen(0,'127.0.0.1');
  await once(listener,'listening');
  t.after(()=>listener.close());
  const host='http://127.0.0.1:'+listener.address().port;
  const visit=(path,body,cookie='',ip='192.0.2.42')=>new Promise((resolve,reject)=>{
    request(new URL(path,host),{method:body?'POST':'GET',headers:{
      Host:domain,Origin:env.CLIENT_ORIGIN,'X-Real-IP':ip,'X-Railway-Edge':'fixture',
      'X-Forwarded-Proto':'https',Cookie:cookie,'Content-Type':'application/x-www-form-urlencoded'
    }},res=>{res.resume();resolve(res);}).on('error',reject).end(body);
  });
  assert.equal((await visit('/privacy')).statusCode,200);
  assert.equal((await visit('/exhibition')).headers['referrer-policy'],'same-origin');
  assert.equal((await visit('/register')).statusCode,403);
  assert.equal((await visit('/exhibition','code=bad')).statusCode,403);
  assert.equal((await visit('/exhibition','code='+code)).statusCode,403);
  const result=await visit('/exhibition','notice=yes&code='+code);
  assert.ok(existsSync(marker));
  assert.equal(result.statusCode,303);
  const ticket=result.headers['set-cookie'][0];
  assert.match(ticket,/HttpOnly; Secure; SameSite=Strict/);
  const cookie=ticket.split(';')[0];
  assert.equal((await visit('/exhibition','notice=yes&code='+code)).statusCode,403);
  assert.equal((await visit('/api/health',undefined,cookie,'2001:db8::1')).statusCode,200);
  assert.equal((await visit('/api/auth/me',undefined,cookie)).statusCode,401);
  const later=Date.now()+1900000;
  t.mock.method(Date,'now',()=>later);
  assert.equal((await visit('/api/health',undefined,cookie)).statusCode,403);
  });
});

test('only the configured TLS proxy may assert HTTPS',async t=>{
  const {call}=await start(t,{AUTH_TRUSTED_PROXIES:'192.0.2.1'});
  assert.equal((await call('/api/auth/me',tls)).status,403);
});
test('TLS, CORS, preflight, session, private caching and error boundaries',async t=>{
  const {call,db,token}=await start(t);
  for (const value of ['http','https, http','']) {
    assert.equal((await call('/api/health',{'X-Forwarded-Proto':value})).status,403);
  }
  const blocked=await call('/api/health',{...tls,Origin:origin+'.untrusted.invalid'});
  assert.equal(blocked.status,403);
  assert.ok(!blocked.headers.has('access-control-allow-origin'));
  const preflight=await call('/api/auth/me',{...tls,'Access-Control-Request-Method':'GET'},'OPTIONS');
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
  assert.ok(!preflight.headers.has('access-control-allow-credentials'));
  assert.deepEqual(await (await call('/api/health',tls)).json(),{status:'ok'});
  assert.equal((await call('/api/auth/me',tls)).status,401);
  const auth={...tls,Authorization:'Bearer '+token};
  const me=await call('/api/auth/me',auth);
  assert.equal(me.status,200);
  assert.equal(me.headers.get('cache-control'),'private, no-store');
  assert.ok(!me.headers.has('x-powered-by'));
  assert.equal(me.headers.get('x-content-type-options'),'nosniff');
  assert.equal(me.headers.get('x-frame-options'),'DENY');
  assert.equal(me.headers.get('referrer-policy'),'no-referrer');
  assert.match(me.headers.get('strict-transport-security'),/max-age=31536000/);
  assert.match(me.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  for (const path of ['/server/index.js','/src/main.jsx','/@vite/client','/.env','/index.php','/assets/private.js.map','/uploads/test.png'])
    assert.equal((await call(path,tls)).status,404,path);
  const post={'Content-Type':'application/json',...tls};
  assert.equal((await call('/api/auth/login',post,'POST','{')).status,400);
  assert.equal((await call('/api/auth/login',post,'POST',JSON.stringify({x:'x'.repeat(1048576)}))).status,413);
  db.user.findUnique=async()=>{throw Error('synthetic-private-marker');};
  const failure=await call('/api/auth/me',auth);
  assert.equal(failure.status,500);
  assert.doesNotMatch(await failure.text(),/marker|stack|findUnique/);
  db.$queryRaw=async()=>{throw Object.assign(Error('synthetic-private-marker'),{code:'P1001'});};
  const unavailable=await call('/api/health',tls);
  assert.equal(unavailable.status,503);
  assert.deepEqual(await unavailable.json(),{message:'Service temporarily unavailable.'});
});
