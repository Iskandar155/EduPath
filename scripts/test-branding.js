// Read-only live browser checks: never submits forms or changes database records.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
const db = new PrismaClient();
const base = process.env.EDUPATH_TEST_URL || 'http://edupath.test:8080';
const dir = 'docs/branding-2026-11-22';
const { chromium } = await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);
let browser;
const results = [], errors = [];
try {
  await mkdir(dir, { recursive:true });
  assert.equal(createHash('sha256').update(await readFile('public/images/edupath-logo.jpg')).digest('hex'), 'f8ce2c505753b139958f4e5b8c5a11a8b3f0a4fe917652192da795f70e8485ed');
  for (const asset of ['/images/edupath-logo.jpg','/images/edupath-icon-32.png','/images/edupath-icon-180.png','/images/edupath-icon-192.png','/images/edupath-icon-512.png','/favicon.ico','/site.webmanifest']) {
    const response = await fetch(base+asset); assert.equal(response.status,200,asset); assert.ok((await response.arrayBuffer()).byteLength>0,asset);
  }
  browser = await chromium.launch({ channel:'msedge', headless:true });
  async function context(token) {
    const ctx = await browser.newContext();
    if (token) await ctx.addInitScript(token => sessionStorage.setItem('edupath-token',token), token);
    await ctx.route('**/api/**',route => { assert.equal(route.request().method(),'GET'); return route.continue(); });
    return ctx;
  }
  async function check(page, name, width, screenshot=false) {
    await page.waitForFunction(() => { const drawer=document.querySelector('.sidebar.open'); return !drawer || Math.abs(drawer.getBoundingClientRect().left)<1; });
    await page.waitForFunction(() => [...document.querySelectorAll('.brand-logo img')].some(i=>i.complete&&i.naturalWidth===1024));
    assert.equal(await page.title(),'EduPath – Guiding Your Journey');
    const layout = await page.evaluate(() => {
      const images = [...document.querySelectorAll('.brand-logo img')].filter(i=>i.checkVisibility({ visibilityProperty:true }));
      return { overflow:document.documentElement.scrollWidth>innerWidth+1, logos:images.map(i=>{const r=i.getBoundingClientRect(),s=getComputedStyle(i);return { width:r.width,height:r.height,right:r.right,left:r.left,fit:s.objectFit,filter:s.filter,src:i.getAttribute('src') };}) };
    });
    assert.ok(layout.logos.length,`${name}: visible logo`);
    assert.equal(layout.overflow,false,`${name} ${width}: overflow`);
    for (const logo of layout.logos) {
      assert.equal(logo.src,'/images/edupath-logo.jpg'); assert.equal(logo.fit,'contain'); assert.equal(logo.filter,'none');
      assert.ok(Math.abs(logo.width/logo.height-1024/559)<0.01,`${name}: aspect ratio`);
      assert.ok(logo.left>=0&&logo.right<=width+1,`${name}: logo clipped`);
    }
    const overlap = await page.evaluate(()=>{const logo=document.querySelector('.topbar .brand-logo');if(!logo?.checkVisibility({ visibilityProperty:true }))return false; const l=logo.getBoundingClientRect(),p=document.querySelector('.profile-menu').getBoundingClientRect();return l.right>p.left;});
    assert.equal(overlap,false,`${name}: profile overlap`);
    if (screenshot) await page.screenshot({path:`${dir}/${name}-${width}.png`});
    results.push({page:name,width,passed:true});
  }
  const publicContext=await context();const publicPage=await publicContext.newPage();publicPage.on('pageerror',e=>errors.push(e.message));
  for (const route of ['login','register']) for (const width of [360,768,1440]) {
    await publicPage.setViewportSize({width,height:1000});await publicPage.goto(base+'/'+route);await check(publicPage,route,width,true);
  }
  await publicContext.close();
  const routes = {
    STUDENT:['dashboard','profile','academic-results','career-assessment','universities','roadmap','history','favorites','settings'],
    ADMIN:['dashboard','students','academic-information','entry-requirements','catalogue','programmes','universities','subject-packages','pathways','reports']
  };
  for (const [role,paths] of Object.entries(routes)) {
    const user=await db.user.findFirst({where:{role,status:'ACTIVE'},select:{id:true}});assert.ok(user,`${role} fixture needed`);
    const token=jwt.sign({sub:user.id},process.env.JWT_SECRET,{expiresIn:'15m'});
    const ctx=await context(token),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
    for (const width of [360,768,1440]) for (const route of paths) {
      await page.setViewportSize({width,height:1000});await page.goto(`${base}/${role.toLowerCase()}/${route}`);await page.locator('.topbar').waitFor();
      await check(page,role.toLowerCase()+'-'+route,width,route==='dashboard');
      if(route==='dashboard'&&width<961){await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.locator('.sidebar.open').waitFor();await check(page,role.toLowerCase()+'-navigation',width,true);await page.getByRole('button',{name:'Close navigation',exact:true}).click();}
    }
    await ctx.close();
    if(role==='STUDENT') {
      const errorContext=await context(token),errorPage=await errorContext.newPage();
      let release;const hold=new Promise(resolve=>{release=resolve;});
      await errorPage.route('**/api/auth/me',async route=>{await hold;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Branding test: service unavailable'})});});
      await errorPage.setViewportSize({width:360,height:800});await errorPage.goto(base+'/student/dashboard');
      await errorPage.getByText('Loading EduPath…',{exact:true}).waitFor();await check(errorPage,'loading',360,true);
      release();await errorPage.getByRole('button',{name:'Retry Connection'}).waitFor();await check(errorPage,'connection-error',360,true);await errorContext.close();
    }
  }
  assert.deepEqual(errors,[]);
  await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks:results.length,results,errors,apiWrites:0,originalLogoUnchanged:true},null,2));
  console.log(JSON.stringify({passed:true,checks:results.length,errors,apiWrites:0,originalLogoUnchanged:true}));
} finally { await browser?.close(); await db.$disconnect(); }
