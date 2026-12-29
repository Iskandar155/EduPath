// Real database/API browser smoke. GET requests only; no fixtures or mutations.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE?pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href:'playwright');
const {db, fixtureKey} = await fixtureDatabase();let browser;
try {
  const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);
  const token=await fixtureSession(db,user.id,fixtureKey);
  browser=await chromium.launch({headless:true,channel:'msedge'});const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  await page.route('**/api/**',async route=>{assert.equal(route.request().method(),'GET','Live checks must never mutate data');await route.continue();});
  const checks=[];
  for(const width of [360,768,1440]) for(const [provider,search,expected] of [
    ['UiTM','IC130',['SPM','Other qualifications','B+','TAJ080']],
    ['UTM','UT6481006',['STPM','Matriculation','Foundation','DIPLOMA','2.8','Mathematics']],
    ['UTM','Foundation',['SPM','credits']],
    ['UPSI','Diploma',['SPM']],
    ['UTHM','Diploma Teknologi Maklumat',['SPM','Matematik']],
    ['UTHM','UB6345004',['STPM','Matriculation','Foundation','DIPLOMA','STAM','Jayyid','2.5','MUET']],
    ['UiTM','PI007',['SPM','English','A-']],
    ['UPSI','UA4481001',['SPM','Matematik']],
    ['UTHM','UB6481003',['STAM','Jayyid','Matematik Tambahan','pengukuhan']]
  ]) {
    await page.setViewportSize({width,height:1000});
    await page.goto('http://127.0.0.1:5275/student/universities?code='+provider);
    await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();
    await Promise.all([
      page.waitForResponse(r=>r.url().includes('/api/courses?')&&new URL(r.url()).searchParams.get('search')===search&&r.status()===200),
      page.getByLabel('Search course name or code',{exact:true}).fill(search)
    ]);
    const card=page.locator('.student-programme-card').first();
    // A completed response for the search avoids reading the previous unfiltered page.
    await card.waitFor();
    const detail=card.locator('[data-programme-field=requirements]');await detail.locator(':scope > summary').click();
    for(const summary of await detail.locator('details > summary').all())if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();
    for(const text of expected)assert.ok((await detail.innerText()).includes(text),provider+': '+text);
    assert.equal(await card.locator('[data-programme-field]').count(),4);
    assert.equal(await page.locator('.education-disclaimer').count(),1);
    assert.doesNotMatch(await card.innerText(),/PENDING_REVIEW|PENDING_VERIFICATION|APPROVED|All conditions \(AND\)|Any one \(OR\)/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    if(width===360&&search==='IC130') {
      await mkdir('docs/catalogue-cleanup/ui',{recursive:true});
      await card.screenshot({path:'docs/catalogue-cleanup/ui/live-IC130-360.png'});
    }
    checks.push({provider,search,width});
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,checks,databaseWrites:0,source:'Live Nginx + Express + MySQL, not API fixtures'}));
} finally {await browser?.close();await db.$disconnect();}
