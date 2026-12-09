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
import {ASSESSMENT_VERSION,QUESTIONS} from '../shared/assessment.js';
import {scoreAssessment} from '../server/assessmentScoring.js';
const db=new PrismaClient(),dir='docs/student-dashboard',secret=randomUUID()+randomUUID(),rollback=new Error('ROLLBACK_DASHBOARD_TEST'),checks=[];
let server,browser;
async function fingerprint(){const h=createHash('sha256');for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite'])h.update(JSON.stringify(await db[model].findMany({orderBy:{id:'asc'}})));h.update(await readFile('public/images/edupath-logo.jpg'));return h.digest('hex');}
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint();
 try{await db.$transaction(async tx=>{
  const makeUser=(name,role='STUDENT')=>tx.user.create({data:{name,email:randomUUID()+'@example.invalid',password:'UNUSABLE-TEST-HASH',role,phone:'0123456789',studentProfile:role==='STUDENT'?{create:{studentId:'TEST-'+randomUUID().slice(0,18)}}:undefined}});
  const student=await makeUser('Dashboard Test Student'),other=await makeUser('Empty Test Student'),admin=await makeUser('Dashboard Test Admin','ADMIN');
  const token=jwt.sign({sub:student.id},secret,{expiresIn:'15m'}),otherToken=jwt.sign({sub:other.id},secret,{expiresIn:'15m'}),adminToken=jwt.sign({sub:admin.id},secret,{expiresIn:'15m'});
  const facade=new Proxy(tx,{get:(obj,key)=>key==='$transaction'?async fn=>fn(tx):obj[key]});server=createApp(facade,{jwtSecret:secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  async function get(path,auth=token,status=200){const r=await fetch(base+'/api'+path,{headers:auth?{authorization:'Bearer '+auth}:{}});assert.equal(r.status,status,path);return r.json();}
  await get('/student/dashboard',null,401);await get('/student/dashboard',adminToken,403);
  const empty=await get('/student/dashboard');assert.equal(empty.statistics.assessmentCompleted,0);assert.equal(empty.statistics.results,0);assert.equal(empty.latestRecommendations.length,0);assert.deepEqual(empty.tasks.map(t=>t.id),['assessment','academics','profile','favorites']);
  const answers=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options[0].id]]));
  for(let i=0;i<2;i++)await tx.assessmentAttempt.create({data:{userId:student.id,questionnaireVersion:ASSESSMENT_VERSION,answers,analysis:scoreAssessment(answers),completedAt:new Date()}});
  const draft=await tx.assessmentAttempt.create({data:{userId:student.id,activeUserId:student.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{}}});
  const subjects=await tx.subject.findMany({take:3,orderBy:{id:'asc'}});assert.equal(subjects.length,3,'Existing subject catalogue needed');
  for(const subject of subjects)await tx.academicResult.create({data:{userId:student.id,subjectId:subject.id,grade:'A'}});
  const university=await tx.university.findFirst();assert.ok(university);await tx.favorite.create({data:{userId:student.id,universityId:university.id}});
  const saved=[];
  for(let i=0;i<5;i++)saved.push(await tx.recommendation.create({data:{userId:student.id,matchPercentage:97,academicPerformance:'Test only',interestAreas:[],careers:[],createdAt:new Date(1700000000000+i*1000),decisionTrace:{catalogueSnapshot:{programme:{name:`BACHELOR OF SCIENCE IN IT ${i}`,university:{name:'Test University',universityCode:'UTM'}}}}}}));
  const data=await get('/student/dashboard');assert.equal(data.statistics.assessmentCompleted,2);assert.equal(data.statistics.assessmentAttempts,3);assert.equal(data.statistics.assessmentProgress,100);assert.equal(data.statistics.draftProgress,0);assert.equal(data.statistics.results,3);assert.equal(data.statistics.favorites,1);assert.equal(data.statistics.recommendations,5);assert.equal(data.statistics.universities,undefined);
  assert.deepEqual(data.latestRecommendations.map(r=>r.id),saved.slice(-3).reverse().map(r=>r.id));assert.equal((await get('/student/dashboard',otherToken)).statistics.recommendations,0);assert.equal((await get('/student/dashboard',otherToken)).statistics.assessmentCompleted,0);
  await tx.assessmentAttempt.update({where:{id:draft.id},data:{answers:{Q1:['Q1_A'],Q2:['Q2_B']}}});const partial=await get('/student/dashboard');assert.equal(partial.statistics.draftProgress,20);assert.equal(partial.statistics.assessmentProgress,100);
  checks.push({realMysqlCounts:true,completedWithNewDraft:true,latestThreeOrdered:true,studentIsolation:true,authenticationAndRoleGuards:true,nextStepsFromRecords:true});
  const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext();
  await context.addInitScript(token=>{if(!sessionStorage.getItem('edupath-token'))sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  const blocked=[],errors=[];let failDashboard=false,delayDashboard=false;
  await context.route('**/api/**',async route=>{const req=route.request(),url=new URL(req.url());if(req.method()!=='GET'){blocked.push(req.method()+' '+url.pathname);return route.abort();}
   if(url.pathname==='/api/student/dashboard'&&failDashboard)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Temporary dashboard test failure'})});
   if(url.pathname==='/api/student/dashboard'&&delayDashboard)await new Promise(r=>setTimeout(r,500));
   const auth=req.headers().authorization;const r=await fetch(base+url.pathname+url.search,{headers:auth?{authorization:auth}:{}});await route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const url='http://edupath.test:8080/student/dashboard';
  await page.goto(url);await page.locator('.sd-stats').waitFor();
  for(const language of ['en','bm'])for(const width of [360,768,1024,1440]){
   await page.setViewportSize({width,height:1000});await page.locator('.student-dashboard .career-language').getByRole('button',{name:language.toUpperCase(),exact:true}).click();
   await page.getByRole('heading',{name:language==='en'?'Next Steps':'Langkah Seterusnya',exact:true}).waitFor();assert.equal(await page.locator('.sd-metric').count(),3);assert.equal(await page.locator('.sd-recommendation').count(),3);
   assert.deepEqual(await page.locator('.sd-metric strong').allTextContents(),['2','5','1']);assert.deepEqual(await page.locator('.sd-bar').evaluateAll(ns=>ns.map(n=>n.getAttribute('aria-valuenow'))),['100','43']);
   assert.match(await page.locator('.sd-draft').innerText(),/20%/);assert.equal(await page.locator('.sd-recommendations').getByText(/%/).count(),0);assert.ok((await page.locator('.sd-recommendation h3').first().innerText()).startsWith('Bachelor Of Science In IT'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.ok(await page.locator('.student-dashboard').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   const boxes=await page.locator('.sd-top').evaluate(n=>[...n.children].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));if(width>=768)assert.ok(boxes[1].x>boxes[0].x);else assert.ok(boxes[1].y>=boxes[0].y+boxes[0].h);
   await page.locator('.student-dashboard').screenshot({path:`${dir}/${language}-${width}.png`});checks.push({language,width,responsive:true,threeMetrics:true,latestThree:true});
  }
  await page.locator('.student-dashboard .career-language').getByRole('button',{name:'EN',exact:true}).click();await page.setViewportSize({width:1440,height:1000});
  const destinations=await page.locator('.student-dashboard a').evaluateAll(ns=>[...new Set(ns.map(n=>n.getAttribute('href')))]);
  for(const href of destinations){await page.locator(`.student-dashboard a[href="${href}"]`).first().click();await page.waitForURL('http://edupath.test:8080'+href);await page.locator('.content h1').waitFor();await page.goto(url);await page.locator('.sd-stats').waitFor();}
  // Real empty state, no fictional totals; then API failure + retry + loading.
  await page.evaluate(otherToken=>sessionStorage.setItem('edupath-token',otherToken),otherToken);await page.reload();await page.locator('.sd-empty').waitFor();assert.deepEqual(await page.locator('.sd-metric strong').allTextContents(),['0','0','0']);
  failDashboard=true;await page.reload();await page.getByRole('alert').filter({hasText:'Temporary dashboard test failure'}).waitFor();assert.equal(await page.locator('.sd-stats').count(),0);
  failDashboard=false;delayDashboard=true;await page.getByRole('button',{name:'Retry',exact:true}).click();await page.getByRole('status').filter({hasText:'Loading progress'}).waitFor();await page.locator('.sd-stats').waitFor();
  assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);checks.push({allDashboardLinksNavigated:destinations.length,emptyState:true,errorAndRetry:true,loadingState:true,noBrowserErrors:true,noBrowserWrites:true});
  await browser.close();browser=null;await new Promise(r=>server.close(r));server=null;throw rollback;
 },{timeout:240000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await fingerprint(),before);await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,allTestWritesRolledBack:true,databaseAndLogoUnchanged:true},null,2));console.log(JSON.stringify({passed:true,checks,databaseAndLogoUnchanged:true}));
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();}
