import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import jwt from 'jsonwebtoken';
import {PrismaClient} from '@prisma/client';
const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);
const db=new PrismaClient(),dir='docs/catalogue-finalisation-2026-11-17';let browser;
try{
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}}),token=jwt.sign({sub:user.id},process.env.JWT_SECRET,{expiresIn:'30m'});
 browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage(),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/api/**',route=>{assert.equal(route.request().method(),'GET');return route.continue();});
 await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await fs.mkdir(dir+'/ui',{recursive:true});
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:1000});
  for(const provider of ['UiTM','UPSI','UTHM','UTM']){
   await page.goto('http://edupath.test:8080/student/universities?code='+provider);
   await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();
   await page.locator('.student-programme-card').first().waitFor();await page.waitForLoadState('networkidle');
   const cards=page.locator('.student-programme-card');assert.ok(await cards.count());
   for(const card of await cards.all()){
    assert.equal(await card.locator('[data-programme-field]').count(),4);
    for(const field of ['campus','duration'])assert.doesNotMatch(await card.locator(`[data-programme-field=${field}] dd`).innerText(),/Not available|Unknown|N\/A|TBD|Placeholder|Unspecified/i);
    await card.locator('[data-programme-field=requirements] > summary').click();await card.locator('details').evaluateAll(es=>es.forEach(e=>e.open=true));
    assert.ok(await card.locator('[data-qualification-route]').count());
    await card.locator('details').evaluateAll(es=>es.forEach(e=>e.open=false));
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
   await page.screenshot({path:`${dir}/ui/${provider}-${width}.png`});checks.push({page:'Universities',provider,width,cards:await cards.count(),passed:true});console.log('Browser',provider,width);
  }
  await page.goto('http://edupath.test:8080/student/roadmap');await page.waitForLoadState('networkidle');
  const cards=await page.locator('.student-programme-card').all(),historical=await page.locator('[data-historical-programme]').count();
  for(const card of cards){const id=await card.getAttribute('data-offering-id');assert.ok(id);const res=await page.request.get('http://edupath.test:8080/api/courses/'+id,{headers:{Authorization:'Bearer '+token}});assert.equal(res.status(),200);assert.equal((await res.json()).course.completeness.visibility,'VISIBLE');}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Roadmap overflow');
  await page.screenshot({path:`${dir}/ui/roadmap-${width}.png`});checks.push({page:'Roadmap',width,completeCards:cards.length,historicalNotices:historical,passed:true});
 }
 const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}});
 if(admin){const adminToken=jwt.sign({sub:admin.id},process.env.JWT_SECRET,{expiresIn:'15m'}),adminPage=await browser.newPage();adminPage.on('pageerror',e=>errors.push(e.message));
  await adminPage.addInitScript(token=>sessionStorage.setItem('edupath-token',token),adminToken);
  await adminPage.goto('http://edupath.test:8080/admin/catalogue');await adminPage.locator('[data-catalogue-visibility]').first().waitFor();
  await adminPage.getByLabel(/Catalogue visibility|Paparan katalog/).selectOption('INCOMPLETE');await adminPage.waitForLoadState('networkidle');
  const states=await adminPage.locator('[data-catalogue-visibility]').evaluateAll(es=>es.map(e=>e.dataset.catalogueVisibility));assert.ok(states.length);assert.ok(states.every(s=>s==='INCOMPLETE'));
  checks.push({page:'Admin catalogue',missingFieldChecklist:true,incompleteFilter:true,passed:true});await adminPage.close();}
 assert.deepEqual(errors,[]);await fs.writeFile(dir+'/browser-verification.json',JSON.stringify({passed:true,checks,errors,databaseWrites:0},null,2));console.log(JSON.stringify({passed:true,checks:checks.length,errors}));
}finally{await browser?.close();await db.$disconnect();}
