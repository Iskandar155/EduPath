// Environment smoke only. No schema creation, seed, system cases or UI workflows.
import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtemp,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PrismaClient,Prisma} from '@prisma/client';
import bcrypt from 'bcryptjs';
import {createApp} from '../server/index.js';
import {formalData} from '../tests/fixtures/formalData.mjs';
import {fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {protectedUrl} from './phase4g-isolation.mjs';

test('isolated MySQL, login, session fixture and cleanup',async()=>{
  const url=new URL(protectedUrl());
  const target=process.env.EDUPATH_EMPTY_TEST_DB;
  assert.ok(/^edupath_(?:b43_[a-f0-9]{32}|phase4g_[a-f0-9]{16})$/.test(target));
  assert.ok(['127.0.0.1','localhost'].includes(url.hostname) && url.protocol==='mysql:' &&
    decodeURIComponent(url.pathname).toLowerCase()!=='/'+target);
  url.pathname='/'+target;
  const db=new PrismaClient({datasourceUrl:url.href});
  const secret=randomBytes(48).toString('hex');
  const rollback=new Error('expected rollback');
  const uploadsDir=await mkdtemp(join(tmpdir(),'edupath-c1-'));
  async function checkEmpty(){
    const [row]=await db.$queryRaw`SELECT DATABASE() AS db`;
    assert.ok(row.db===target);
    for(const {name} of Prisma.dmmf.datamodel.models){
      assert.equal(await db[name[0].toLowerCase()+name.slice(1)].count(),0,name);
    }
  }
  try {
    await checkEmpty();
    await assert.rejects(db.$transaction(async tx=>{
      const server=createApp(tx,{jwtSecret:secret,uploadsDir}).listen(0,'127.0.0.1');
      await once(server,'listening');
      try {
        const base='http://127.0.0.1:'+server.address().port+'/api/auth/';
        const {owner,admin}=formalData();
        for(const {password,...identity} of [owner,admin]){
          const row=await tx.user.create({data:{...identity,password:await bcrypt.hash(password,10)}});
          const login=await fetch(base+'login',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({email:row.email,password})});
          assert.equal(login.status,200);
          const session=await login.json();
          const fixture=await fixtureSession(tx,row.id,secret);
          assert.ok(session.token && fixture!==session.token);
          const request=(path,token,method='GET')=>fetch(base+path,{method,headers:{Authorization:'Bearer '+token}});
          for(const token of [session.token,fixture]){
            const me=await request('me',token);
            assert.equal(me.status,200);
            const {user}=await me.json();
            assert.equal(user.id,row.id);
            assert.equal(user.role,identity.role);
          }
          assert.equal((await request('logout',fixture,'POST')).status,204);
          assert.equal((await request('me',fixture)).status,401);
          assert.equal((await request('me',session.token)).status,200);
        }
      } finally { await new Promise(resolve=>server.close(resolve)); }
      throw rollback;
    },{timeout:20000}),e=>e===rollback);
    await checkEmpty();
  } catch(error) {
    throw Error('Isolation smoke failed: '+(error.code||error.name));
  } finally {
    await db.$disconnect();
    await rmdir(uploadsDir);
  }
});

test('browser runner can launch and render a local DOM',async()=>{
  const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({channel:process.env.EDUPATH_BROWSER_CHANNEL||
    (process.platform==='win32'?'msedge':'chromium')});
  try{
    const page=await browser.newPage();
    await page.setContent('<main>EduPath smoke</main>');
    assert.equal(await page.locator('main').textContent(),'EduPath smoke');
  } finally {await browser.close()}
});
