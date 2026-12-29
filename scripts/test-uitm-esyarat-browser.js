// Read-only browser integration: real current catalogue and existing roadmap.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);
const {db, fixtureKey} = await fixtureDatabase();
const dir='docs/uitm-esyarat-2026-11-08';let browser;
try{
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}}),token=await fixtureSession(db,user.id,fixtureKey);
 browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage(),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/api/**',route=>{assert.equal(route.request().method(),'GET');return route.continue();});
 await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await fs.mkdir(dir+'/ui',{recursive:true});
 const cases=[['AC110','Matematik'],['AC240','3.50'],['EE270','2.30'],['BE254','2.70'],['LG243','IELTS'],['CS250','TAPAH'],['MC262','ALOR GAJAH'],['PI005','SPM'],['AD292','Tekstil'],['FF125','not available']];
 for(const width of [360,768,1440])for(const [search,expected]of cases){
  await page.setViewportSize({width,height:1000});await page.goto('http://127.0.0.1:5275/student/universities?code=UiTM');
  await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();
  const [res]=await Promise.all([page.waitForResponse(r=>r.url().includes('/api/courses?')&&new URL(r.url()).searchParams.get('search')===search&&r.status()===200),page.getByLabel('Search course name or code',{exact:true}).fill(search)]);
  const data=await res.json();assert.ok(data.courses.length);const course=data.courses[0],card=page.locator('[data-offering-id="'+course.id+'"]').first();await card.waitFor();
  await card.locator('[data-programme-field=requirements] > summary').click();await card.locator('details').evaluateAll(es=>es.forEach(e=>e.open=true));
  const text=await card.innerText();assert.ok(text.toLowerCase().includes(expected.toLowerCase()),search+' missing '+expected);
  assert.equal(await card.locator('[data-programme-field]').count(),4);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+search+'/'+width);
  if(width===360&&['AC110','EE270','CS250'].includes(search)){
   await card.scrollIntoViewIfNeeded();await page.screenshot({path:dir+'/ui/'+search+'-expanded.png'});
   await card.locator('details').evaluateAll(es=>es.forEach(e=>e.open=false));await card.scrollIntoViewIfNeeded();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.screenshot({path:dir+'/ui/'+search+'-mobile.png'});
  }
  checks.push({search,width,offeringId:course.id,passed:true});console.log('UiTM browser',checks.length,'/30');
 }
 await page.goto('http://127.0.0.1:5275/student/roadmap');await page.waitForLoadState('networkidle');const roadmap=[];
 for(const card of await page.locator('.student-programme-card').all()){
  const id=await card.getAttribute('data-offering-id');if(!id)continue;
  const res=await page.request.get('http://127.0.0.1:5275/api/courses/'+id+'?view=planning',{headers:{Authorization:'Bearer '+token}});assert.equal(res.status(),200);const {course}=await res.json();
  assert.equal(await card.locator('h3').textContent(),course.programme.name);assert.equal(await card.locator('[data-programme-field]').count(),4);
  roadmap.push({id,code:course.programme.officialCode,provider:course.programme.provider?.code});
 }
 assert.ok(roadmap.length);assert.deepEqual(errors,[]);
 await fs.writeFile(dir+'/browser-verification.json',JSON.stringify({passed:true,databaseWrites:0,checks,roadmap,errors},null,2));console.log(JSON.stringify({passed:true,checks:checks.length,roadmapCards:roadmap.length}));
}finally{await browser?.close();await db.$disconnect();}
