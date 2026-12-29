import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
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
