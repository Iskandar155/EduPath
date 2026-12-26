// Real API/MySQL regression: all fixtures live inside a rolled-back transaction.
// Browser navigation is read-only; never use an existing student's identity.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import jwt from 'jsonwebtoken';
import {PrismaClient} from '@prisma/client';
import {createApp} from '../server/index.js';
import {V2_VERSION as ASSESSMENT_VERSION,V2_QUESTIONS} from '../shared/assessmentV2.js';
import {scoreVersion} from '../server/assessmentVersions.js';
const db=new PrismaClient(),dir='tmp/student-dashboard',secret=randomUUID()+randomUUID(),rollback=new Error('ROLLBACK_DASHBOARD_TEST'),checks=[];
let server,browser;
async function fingerprint(){const h=createHash('sha256');for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite'])h.update(JSON.stringify(await db[model].findMany({orderBy:{id:'asc'}})));h.update(await readFile('public/images/edupath-logo.jpg'));return h.digest('hex');}
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint();
 try{await db.$transaction(async tx=>{
  const makeUser=(name,role='STUDENT')=>tx.user.create({data:{name,email:randomUUID()+'@example.invalid',password:crypto.randomUUID(),role,phone:'+12025550130',studentProfile:role==='STUDENT'?{create:{studentId:'TEST-'+randomUUID().slice(0,18)}}:undefined}});
  const student=await makeUser('Dashboard Test Student'),other=await makeUser('Empty Test Student'),admin=await makeUser('Dashboard Test Admin','ADMIN');
  const token=jwt.sign({sub:student.id},secret,{expiresIn:'15m'}),otherToken=jwt.sign({sub:other.id},secret,{expiresIn:'15m'}),adminToken=jwt.sign({sub:admin.id},secret,{expiresIn:'15m'});
  const facade=new Proxy(tx,{get:(obj,key)=>key==='$transaction'?async fn=>typeof fn==='function'?fn(tx):Promise.all(fn):obj[key]});server=createApp(facade,{jwtSecret:secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  async function get(path,auth=token,status=200){const r=await fetch(base+'/api'+path,{headers:auth?{authorization:'Bearer '+auth}:{}});assert.equal(r.status,status,path);return r.json();}
  await get('/student/dashboard',null,401);await get('/student/dashboard',adminToken,403);
  const empty=await get('/student/dashboard');assert.equal(empty.statistics.assessmentCompleted,0);assert.equal(empty.statistics.results,0);assert.equal(empty.latestRecommendations.length,0);assert.deepEqual(empty.tasks.map(t=>t.id),['assessment','academics','profile','favorites']);
  const answers=Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,q.field==='COMPUTING'?5:1]));
  for(let i=0;i<2;i++)await tx.assessmentAttempt.create({data:{userId:student.id,questionnaireVersion:ASSESSMENT_VERSION,answers,analysis:scoreVersion(ASSESSMENT_VERSION,answers),completedAt:new Date()}});
  const draft=await tx.assessmentAttempt.create({data:{userId:student.id,activeUserId:student.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{}}});
  const subjects=await tx.subject.findMany({take:3,orderBy:{id:'asc'}});assert.equal(subjects.length,3,'Existing subject catalogue needed');
  for(const subject of subjects)await tx.academicResult.create({data:{userId:student.id,subjectId:subject.id,grade:'A'}});
  const university=await tx.university.findFirst();assert.ok(university);await tx.favorite.create({data:{userId:student.id,universityId:university.id}});
  const saved=[];
  for(let i=0;i<5;i++)saved.push(await tx.recommendation.create({data:{userId:student.id,matchPercentage:97,academicPerformance:'Test only',interestAreas:[],careers:[],createdAt:new Date(1700000000000+i*1000),decisionTrace:{catalogueSnapshot:{programme:{name:`BACHELOR OF SCIENCE IN IT ${i}`,university:{name:'Test University',universityCode:'UTM'}}}}}}));
  const data=await get('/student/dashboard');assert.equal(data.statistics.assessmentCompleted,2);assert.equal(data.statistics.assessmentAttempts,3);assert.equal(data.statistics.assessmentProgress,100);assert.equal(data.statistics.draftProgress,0);assert.equal(data.statistics.results,3);assert.equal(data.statistics.favorites,1);assert.equal(data.statistics.recommendations,5);assert.equal(data.statistics.universities,undefined);
  assert.deepEqual(data.latestRecommendations.map(r=>r.id),saved.slice(-3).reverse().map(r=>r.id));assert.equal((await get('/student/dashboard',otherToken)).statistics.recommendations,0);assert.equal((await get('/student/dashboard',otherToken)).statistics.assessmentCompleted,0);
  await tx.assessmentAttempt.update({where:{id:draft.id},data:{answers:{V2_Q1:5,V2_Q2:4,V2_Q3:3}}});const partial=await get('/student/dashboard');assert.equal(partial.statistics.draftProgress,20);assert.equal(partial.statistics.assessmentProgress,100);
  checks.push({realMysqlCounts:true,completedWithNewDraft:true,latestThreeOrdered:true,studentIsolation:true,authenticationAndRoleGuards:true,nextStepsFromRecords:true});
  const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href : 'playwright');browser=await chromium.launch({...(process.env.EDUPATH_BROWSER_PATH?{executablePath:process.env.EDUPATH_BROWSER_PATH}:{channel:'msedge'}),headless:true});const context=await browser.newContext();
  await context.addInitScript(token=>{if(!sessionStorage.getItem('edupath-token'))sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  const blocked=[],errors=[];let failDashboard=false,delayDashboard=false;
  await context.route('**/api/**',async route=>{const req=route.request(),url=new URL(req.url());if(req.method()!=='GET'){blocked.push(req.method()+' '+url.pathname);return route.abort();}
   if(url.pathname==='/api/student/dashboard'&&failDashboard)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Temporary dashboard test failure'})});
   if(url.pathname==='/api/student/dashboard'&&delayDashboard)await new Promise(r=>setTimeout(r,500));
   const auth=req.headers().authorization;const r=await fetch(base+url.pathname+url.search,{headers:auth?{authorization:auth}:{}});assert.ok(r.status<500,url.pathname);await route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const url='http://edupath.test:8080/student/dashboard';
  const totals=async()=> (await page.locator('.hub-strip:has(a[href="/student/favorites"]) a').allTextContents()).map(t=>t.match(/\d+/)[0]);
  await page.goto(url);await page.locator('.hub-progress a').first().waitFor();
  for(const language of ['en','bm'])for(const width of [360,768,1024,1440]){
   await page.setViewportSize({width,height:1000});await page.locator('.language-switch').getByRole('button',{name:language.toUpperCase(),exact:true}).click();
   await page.getByRole('heading',{name:language==='en'?'Next Steps':'Langkah Seterusnya',exact:true}).waitFor();assert.deepEqual(await totals(),['2','5','1']);
   const progress=page.locator('.hub-progress a');
   assert.equal(await progress.count(),3);
   assert.equal(await progress.first().locator('.is-done').count(),1);
   assert.match(await progress.first().innerText(),/20%/);
   assert.match(await progress.nth(1).innerText(),/3 (subjects|subjek)/);
   assert.match(await progress.last().innerText(),/43%/);
   const expand=page.locator('.hub-activity button[aria-expanded=false]');
   if(await expand.count())await expand.click();
   const recent=page.locator('.hub-activity a[href^="/student/roadmap/"]');
   assert.deepEqual(await recent.evaluateAll(ns=>ns.map(n=>n.getAttribute('href'))),saved.slice(-3).reverse().map(r=>'/student/roadmap/'+r.id));
   assert.equal(await recent.getByText(/%/).count(),0);
   assert.match(await recent.first().innerText(),/Bachelor Of Science In IT/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.ok(await page.locator('.student-dashboard').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   const [welcome,progressBox]=await Promise.all(['.hub-welcome','.hub-progress'].map(selector=>page.locator(selector).boundingBox()));
   if(await page.locator('.student-dashboard').evaluate(n=>n.parentElement.clientWidth>940))assert.ok(progressBox.x>=welcome.x+welcome.width-1);
   else assert.ok(progressBox.y>=welcome.y+welcome.height-1);
   await page.locator('.student-dashboard').screenshot({path:`${dir}/${language}-${width}.png`});checks.push({language,width,responsive:true,threeMetrics:true,latestThree:true});
  }
  await page.locator('.language-switch').getByRole('button',{name:'EN',exact:true}).click();await page.setViewportSize({width:1440,height:1000});
  const destinations=await page.locator('.student-dashboard a').evaluateAll(ns=>[...new Set(ns.map(n=>n.getAttribute('href')))]);
  for(const href of destinations){
   const more=page.locator('.hub-activity button[aria-expanded=false]');
   if(href.startsWith('/student/roadmap/') && await more.count())await more.click();
   await page.locator(`.student-dashboard a[href="${href}"]`).first().click();await page.waitForURL('http://edupath.test:8080'+href);await page.locator('.content h1').waitFor();await page.goto(url);await page.locator('.hub-progress a').first().waitFor();}
  // Real empty state, no fictional totals; then API failure + retry + loading.
  await page.evaluate(otherToken=>sessionStorage.setItem('edupath-token',otherToken),otherToken);await page.reload();await page.locator('.hub-empty').waitFor();assert.deepEqual(await totals(),['0','0','0']);
  failDashboard=true;await page.reload();await page.getByRole('alert').filter({hasText:'Unable to load dashboard information'}).waitFor();assert.equal(await page.locator('.hub-progress a').count(),0);
  failDashboard=false;delayDashboard=true;await page.getByRole('button',{name:'Retry',exact:true}).click();await page.getByRole('status').filter({hasText:'Loading progress'}).waitFor();await page.locator('.hub-progress a').first().waitFor();
  assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);checks.push({allDashboardLinksNavigated:destinations.length,emptyState:true,errorAndRetry:true,loadingState:true,noBrowserErrors:true,noBrowserWrites:true});
  await browser.close();browser=null;await new Promise(r=>server.close(r));server=null;throw rollback;
 },{timeout:240000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await fingerprint(),before);await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,allTestWritesRolledBack:true,databaseAndLogoUnchanged:true},null,2));console.log(JSON.stringify({passed:true,checks,databaseAndLogoUnchanged:true}));
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();}
