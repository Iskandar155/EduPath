// Live GET-only browser tests. No fabricated API responses or persistent fixtures.
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE?pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href:'playwright');
const {db, fixtureKey} = await fixtureDatabase();let browser;
try{
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);
 const token=await fixtureSession(db,user.id,fixtureKey);
 browser=await chromium.launch({headless:true,channel:'msedge'});const page=await browser.newPage(),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(t=>{sessionStorage.setItem('edupath-token',t);localStorage.setItem('edupath-assessment-language','en');},token);
 await page.route('**/api/**',async route=>{assert.equal(route.request().method(),'GET');await route.continue();});
 const cases=[
  ['UiTM','CS110',['2.5 Years'],['SPM','Matematik','Other qualifications']],
  ['UiTM','AC110',['5 semesters (full-time)'],[]],
  ['UTM','Diploma in Civil Engineering',['2.5 Years'],['SPM','Matematik Pengukuhan']],
  ['UTM','Diploma in Accounting',['2 Years'],['SPM','Matematik']],
  ['UPSI','Pendidikan (Multimedia)',['8 semesters'],['STPM','STAM','Jayyid','bridging']],
  ['UPSI','Pendidikan (Muzik)',['8 semesters'],['STAM','MEdSI','2.5','dikecualikan']],
  ['UPSI','Persembahan (Tarian)',['6 semesters'],['STPM','Jayyid','MUET']],
  ['UTHM','UB6441001',['3 Years','Pagoh'],[]]
 ];
 await fs.mkdir('docs/course-completion/ui',{recursive:true});
 for(const width of [360,768,1440])for(const [provider,search,facts,requirements] of cases){
  await page.setViewportSize({width,height:1100});await page.goto('http://127.0.0.1:5275/student/universities?code='+provider);
  await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();
  await Promise.all([page.waitForResponse(r=>r.url().includes('/api/courses?')&&new URL(r.url()).searchParams.get('search')===search&&r.status()===200),page.getByLabel('Search course name or code',{exact:true}).fill(search)]);
  const card=page.locator('.student-programme-card').first();await card.waitFor();for(const text of facts)assert.ok((await card.innerText()).includes(text),provider+'/'+search+': '+text);
  if(requirements.length){const detail=card.locator('[data-programme-field=requirements]');await detail.locator(':scope > summary').click();for(const summary of await detail.locator('details > summary').all())if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();for(const text of requirements)assert.ok((await detail.innerText()).includes(text),provider+'/'+search+': '+text);}
  assert.equal(await card.locator('[data-programme-field]').count(),4);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.doesNotMatch(await card.innerText(),/PENDING_REVIEW|PENDING_VERIFICATION|All conditions \(AND\)|Any one \(OR\)/);
  if(width===360&&['CS110','Pendidikan (Muzik)'].includes(search))await card.screenshot({path:'docs/course-completion/ui/'+provider+'-'+width+'.png'});
  checks.push({provider,search,width});
 }
 assert.deepEqual(errors,[]);const report={passed:true,databaseWrites:0,checks,errors};await fs.writeFile('docs/course-completion/browser-verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();await db.$disconnect();}
