import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../../server/index.js';

// No external DB. Exercise Express middleware, real bcrypt and token verification.
async function fixture(t, env = {}) {
  for (const [key,value] of Object.entries({AUTH_RATE_WINDOW_SECONDS:'60', AUTH_TRUSTED_PROXIES:'', ...env})) {
    const old = process.env[key];
    process.env[key] = value;
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  }
  const secret = randomUUID(), password = randomUUID();
  const rows = ['STUDENT','ADMIN'].map((role,i) => ({id:i+1, role, sessionVersion:0, status:'ACTIVE',
    email: randomUUID()+'@example.invalid', password:bcrypt.hashSync(password,4)}));
  const find = where => rows.find(row => Object.entries(where).every(([k,v]) => row[k] === v));
  const revocations = new Map();
  const get = async ({where,include}) => {
    const user=structuredClone(find(where));
    if (user && include?.revokedSessions) {
      const row=revocations.get(include.revokedSessions.where.digest);
      user.revokedSessions=row?.userId===user.id ? [{userId:user.id}] : [];
    }
    return user;
  };
  const user = {
    findUnique:get, findFirst:get,
    count:async ({where})=>Number(Boolean(find(where))),
    async create({data}) {
      if (find({email:data.email})) throw Object.assign(new Error(),{code:'P2002',meta:{target:'User_email_key'}});
      rows.push({...data,id:rows.length+1,status:'ACTIVE',sessionVersion:0});
    },
    async update({where,data}) {
      const row=find(where);
      const {sessionVersion,...changes}=data;
      if(sessionVersion) row.sessionVersion+=sessionVersion.increment;
      return Object.assign(row,changes);
    },
    async updateMany({where,data}) {
      if (!find(where)) return {count:0};
      await user.update({where,data});
      return {count:1};
    }
  };
  const revokedSession={async create({data}){
    if (revocations.has(data.digest)) throw Object.assign(new Error(),{code:'P2002'});
    revocations.set(data.digest,data);
  }};
  const server = createApp({user,revokedSession},{jwtSecret:secret,uploadsDir:tmpdir()}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  async function call(path, status, body, token, ip) {
    const response = await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method: !body ? 'GET' : token && !path.startsWith('auth/logout') ? 'PUT' : 'POST',
      headers:{'Content-Type':'application/json', ...(token && {Authorization:'Bearer '+token}), ...(ip && {'X-Forwarded-For':ip})},
      body:body ? JSON.stringify(body) : undefined
    });
    assert.equal(response.status,status,path+' expected '+status+', got '+response.status);
    if (status === 204) return;
    const result = await response.json();
    if (status === 429) {
      assert.equal(result.code,'AUTH_RATE_LIMITED');
      assert.ok(result.retryAfter > 0 && result.retryAfter <= 60);
      assert.equal(response.headers.get('retry-after'),String(result.retryAfter));
    }
    return result;
  }
  const login = (index, pass = password, status = 200) => call('auth/login',status,{email:rows[index].email,password:pass});
  return {rows,password,secret,call,login,revocations,user};
}

test('C5-01: an uncertain lookup fails closed without expiring a valid session',async t=>{
  const {login,user,call,secret,rows}=await fixture(t);
  const {token}=await login(0);
  const lookup=user.findUnique;
  for(const code of [null,'P2028','P2023','P1017','P2024']){
    user.findUnique=async()=>{
      if(!code)return null;
      throw Object.assign(new Error('private diagnostic'),{code});
    };
    assert.deepEqual(await call('auth/me',503,null,token),{message:'Service temporarily unavailable.'});
    user.findUnique=lookup;
    assert.equal((await call('auth/me',200,null,token)).user.id,rows[0].id);
  }
  const expired=jwt.sign({...jwt.verify(token,secret),exp:1},secret);
  await call('auth/me',401,null,expired);
  rows[0].status='INACTIVE';
  await call('auth/me',401,null,token);
  rows[0].status='ACTIVE';
  rows[0].sessionVersion++;
  await call('auth/me',401,null,token);
  const fresh=await login(0);
  await call('auth/logout',204,{},fresh.token);
  await call('auth/me',401,null,fresh.token);
  rows.shift();
  await call('auth/me',401,null,token);
});

test('logout is idempotent, scoped to one signed jti, and stores only its digest',async t=>{
  const {login,call,secret,revocations,rows}=await fixture(t);
  const a=await login(0),b=await login(0);
  const claims=jwt.verify(a.token,secret);
  await call('auth/logout',401,{});
  await call('auth/logout',422,{userId:2},a.token);
  for(const key of ['jti','exp']){
    const copy={...claims};
    delete copy[key];
    await call('auth/me',401,null,jwt.sign(copy,secret));
  }
  const logout=()=>call('auth/logout',204,{},a.token);
  await Promise.all([logout(),logout()]);
  await logout();
  assert.equal(revocations.size,1);
  const [record]=revocations.values();
  assert.match(record.digest,/^[a-f0-9]{64}$/);
  assert.equal(record.userId,1);
  assert.equal(record.expiresAt.getTime(),claims.exp*1000);
  assert.equal(rows[0].sessionVersion,0);
  await call('auth/me',401,null,a.token);
  await call('auth/logout-all',401,{},a.token);
  await call('auth/me',200,null,b.token);
});

test('student/admin restrictions, legacy sessions, password rotation, reset and deactivation', async t => {
  const {call,login,rows,password,secret} = await fixture(t,{AUTH_RESET_ACCOUNT_LIMIT:'1'});
  const student = await login(0), admin = await login(1);
  assert.equal(student.user.role,'STUDENT');
  assert.equal(admin.user.role,'ADMIN');
  assert.ok(!('password' in admin.user));
  await call('auth/me',401,null,jwt.sign({sub:1},secret));
  const claims=jwt.verify(student.token,secret);
  assert.equal(claims.sessionVersion,0);
  delete claims.sessionVersion;
  await call('auth/me',401,null,jwt.sign(claims,secret));
  await call('student/profile',403,null,admin.token);
  await call('admin/students/1',403,{password:randomUUID()},student.token);
  const next = randomUUID();
  const change = {currentPassword:password,password:next,confirmPassword:next};
  await call('auth/password',401,{...change,currentPassword:randomUUID()},student.token);
  await call('auth/me',200,null,student.token);
  const changed = await call('auth/password',200,change,student.token);
  assert.equal(rows[0].sessionVersion,1);
  await call('auth/me',401,null,student.token);
  await call('auth/me',200,null,changed.token);
  await login(0,password,401);
  const again = await login(0,next);
  // Even restoring the same plaintext gets a fresh salt; the first JWT stays dead.
  await call('admin/students/1',200,{password},admin.token);
  assert.equal(rows[0].sessionVersion,2);
  await call('admin/students/1',429,{password:randomUUID()},admin.token);
  for (const session of [student,changed,again]) await call('auth/me',401,null,session.token);
  await login(0,next,401);
  const restored = await login(0);
  await call('admin/students/1',200,{status:'INACTIVE'},admin.token);
  await call('auth/me',401,null,restored.token);
  const inactive = await login(0,password,401);
  await call('admin/students/1',200,{status:'ACTIVE'},admin.token);
  assert.equal(rows[0].sessionVersion,3);
  await call('auth/me',401,null,restored.token);
  await login(0);
  assert.deepEqual(inactive, await call('auth/login',401,{email:randomUUID()+'@example.invalid',password}));
  assert.equal(rows.length,2);
  const rotated = await call('auth/password',200,change,admin.token);
  await call('auth/me',401,null,admin.token);
  await call('auth/me',200,null,rotated.token);
});

test('admin email reversal, unrelated edits and explicit logout-all',async t=>{
  const {call,login,rows,password}=await fixture(t);
  const original=await login(0),admin=await login(1);
  const update=body=>call('admin/students/1',200,body,admin.token);
  const email=rows[0].email;
  await update({name:'Edited',sessionVersion:55});
  assert.equal(rows[0].sessionVersion,0);
  await update({email:randomUUID()+'@example.invalid',currentPassword:password});
  const during=await login(0);
  await update({email,currentPassword:password});
  assert.equal(rows[0].sessionVersion,2);
  for(const x of [original,during])await call('auth/me',401,null,x.token);
  const a=await login(0),b=await login(0);
  assert.notEqual(a.token,b.token);
  await call('auth/logout-all',422,{userId:2},a.token);
  await call('auth/logout-all',200,{},a.token);
  await call('auth/logout-all',401,{},a.token);
  assert.equal(rows[0].sessionVersion,3);
  for(const x of [a,b])await call('auth/me',401,null,x.token);
  await call('auth/me',200,null,admin.token);
  await login(0);
});

test('trusted forwarding separates networks but groups addresses on one IPv6 /64', async t => {
  const {call,rows} = await fixture(t,{AUTH_LOGIN_IP_LIMIT:'1',AUTH_TRUSTED_PROXIES:'127.0.0.1'});
  const attempt = (ip,status) => call('auth/login',status,{email:rows[0].email,password:randomUUID()},null,ip);
  await attempt('2001:db8::1',401);
  await attempt('2001:db8::2',429);
  await attempt('2001:db8:1::1',401);
});

test('normalized account spans trusted IPs; failures expire without extending cooldown', async t => {
  const before = Date.now();
  t.mock.method(Date,'now',()=>before);
  const {rows,call,password,login} = await fixture(t,{AUTH_LOGIN_ACCOUNT_LIMIT:'2', AUTH_TRUSTED_PROXIES:'127.0.0.1'});
  const email = rows[0].email;
  await Promise.all([email,' '+email.toUpperCase()+' '].map((value,i) =>
    call('auth/login',401,{email:value,password:randomUUID()},null,'192.0.2.'+(i+1))));
  await login(1);
  await login(0,password,429);
  Date.now.mock.mockImplementation(()=>before+59000);
  assert.equal((await login(0,password,429)).retryAfter,1);
  Date.now.mock.mockImplementation(()=>before+60000);
  for(let i=0;i<3;i++) await login(0);
});

test('untrusted forwarding cannot bypass IP limit; signup and change limits are independent', async t => {
  const {rows,call,password,login} = await fixture(t,{AUTH_LOGIN_IP_LIMIT:'2',AUTH_REGISTER_ACCOUNT_LIMIT:'2',AUTH_PASSWORD_ACCOUNT_LIMIT:'1'});
  const student = await login(0);
  for(let i=0;i<3;i++) await call('auth/login',i===2?429:401,{email:rows[i%2].email,password:randomUUID()},null,'192.0.2.'+(i+1));
  const signup = {name:'Synthetic Test',phone:'0000000000',password,confirmPassword:password,email:randomUUID()+'@example.invalid',acceptedTerms:true};
  const first = await call('auth/register',202,signup);
  assert.ok(!first.token && !first.user);
  assert.deepEqual(first,await call('auth/register',202,signup));
  await call('auth/register',429,signup);
  assert.equal(rows.length,3);
  const change = {currentPassword:randomUUID(),password,confirmPassword:password};
  await call('auth/password',401,change,student.token);
  await call('auth/password',429,change,student.token);
  await call('auth/me',200,null,student.token);
});
