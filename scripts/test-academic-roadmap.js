// Actual MySQL + Express + browser tests. All test-account writes roll back.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {Prisma} from '@prisma/client';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import bcrypt from 'bcryptjs';
import {createApp} from '../server/index.js';
import {ROADMAP_FIELDS} from '../shared/roadmap.js';
import {predictAcademicDirection} from '../server/academicTree.js';
const {db} = await fixtureDatabase();
const dir='docs/roadmap-2026-11-22',secret=randomUUID()+randomUUID(),rollback=new Error('ROLLBACK_TESTS');
let server,browser,checks=0;const browserChecks=[];
async function fingerprint(){const h=createHash('sha256');for(const m of Prisma.dmmf.datamodel.models)h.update(JSON.stringify(await db[m.name[0].toLowerCase()+m.name.slice(1)].findMany({orderBy:{[m.fields.find(field => field.isId).name]:'asc'}})));return h.digest('hex');}
function checkPlan(plan){for(const key of ['packages','postSpm','degrees','careers'])assert.ok(plan[key].length<=3,key);for(const key of ['postSpm','degrees']){assert.equal(new Set(plan[key].map(o=>o.programmeId)).size,plan[key].length);for(const o of plan[key]){assert.ok(o.course.facts.duration);assert.ok(o.national||o.course.facts.campus);assert.ok(o.course.requirements.length);}}}
try{
 await fs.mkdir(dir+'/ui',{recursive:true});await fs.mkdir('tmp/pdfs',{recursive:true});const before=await fingerprint();
 try{await db.$transaction(async tx=>{
  const client=new Proxy(tx,{get(target,key){if(key==='$transaction')return fn=>typeof fn==='function'?fn(client):Promise.all(fn);const v=target[key];return typeof v==='function'?v.bind(target):v;}});
  const password='Roadmap-Test-Only-123!',user=await tx.user.create({data:{name:'Roadmap Test Student',email:'roadmap-'+randomUUID()+'@example.invalid',password:await bcrypt.hash(password,12)}});
  const other=await tx.user.create({data:{name:'Other Roadmap Test',email:'other-'+randomUUID()+'@example.invalid',password:'unused'}});
  const admin=await tx.user.create({data:{name:'Roadmap Test Admin',email:'admin-'+randomUUID()+'@example.invalid',password:'unused',role:'ADMIN'}});
  const tokenFor=id=>fixtureSession(tx,id,secret),token=await tokenFor(user.id);
  const subjects=await tx.subject.findMany({where:{code:{in:['MATH','SCI','CS','BM']}}});assert.equal(subjects.length,4);
  await tx.academicResult.createMany({data:subjects.map(s=>({userId:user.id,subjectId:s.id,grade:'A'}))});
  server=createApp(client,{jwtSecret:secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
  async function request(path,{method='GET',body,auth=token,status=200}={}){const r=await fetch(base+path,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});assert.equal(r.status,status,method+' '+path);checks++;return r.headers.get('content-type')?.includes('json')?r.json():Buffer.from(await r.arrayBuffer());}
  await request('/student/roadmaps/current',{auth:null,status:401});await request('/student/roadmaps/current',{auth:await tokenFor(admin.id),status:403});
  const login=await request('/auth/login',{auth:null,method:'POST',body:{email:user.email,password}});assert.equal(login.user.id,user.id);
  const initial=(await request('/student/roadmaps/current')).roadmaps;checkPlan(initial.recommended);assert.equal(initial.prediction.field,'TECHNOLOGY');assert.equal(await tx.assessmentAttempt.count({where:{userId:user.id}}),0);
  assert.equal(await tx.recommendation.count({where:{userId:user.id}}),0,'Automatic preview is not a database write');
  assert.deepEqual(initial.prediction,predictAcademicDirection(initial.academics));
  let explored;
  const coverage=[];
  for(const field of ROADMAP_FIELDS){explored=(await request('/student/roadmaps/explore',{method:'POST',body:{field}})).roadmaps;assert.deepEqual(explored.prediction,initial.prediction);assert.equal(explored.interest.field,field);checkPlan(explored.interest);checkPlan(explored.recommended);coverage.push({field,packages:explored.interest.packages.length,postSpm:explored.interest.postSpm.map(o=>o.level),degrees:explored.interest.degrees.length,careers:explored.interest.careers.length});}
  await request('/student/roadmaps/explore',{method:'POST',body:{field:'INVALID'},status:422});await request('/student/roadmaps/explore',{method:'POST',body:{field:'TECHNOLOGY',userId:other.id},status:422});
  const saved=await request('/student/roadmaps',{method:'POST',body:{field:explored.interest.field,revision:explored.revision},status:201});
  await request('/student/roadmaps/'+saved.id,{auth:await tokenFor(other.id),status:404});
  const persisted=(await request('/student/roadmaps/'+saved.id)).roadmaps;
  assert.deepEqual({...persisted,generatedAt:null},{...JSON.parse(JSON.stringify(explored)),generatedAt:null},'saved content equals preview; generation timestamp may advance');
  assert.equal((await request('/student/roadmaps')).snapshots.length,1);
  const relogin=await request('/auth/login',{auth:null,method:'POST',body:{email:user.email,password}});
  assert.equal((await request('/student/roadmaps/current',{auth:relogin.token})).roadmaps.interest.field,explored.interest.field);
  const pdf=await request('/student/recommendations/'+saved.id+'/download');assert.equal(pdf.subarray(0,4).toString(),'%PDF');await fs.writeFile('tmp/pdfs/roadmap-test.pdf',pdf);
  const math=subjects.find(s=>s.code==='MATH');await tx.academicResult.update({where:{userId_subjectId:{userId:user.id,subjectId:math.id}},data:{grade:'C'}});
  assert.equal((await request('/student/roadmaps/'+saved.id)).recommendationNeedsRegeneration,true);
  await request('/student/roadmaps',{method:'POST',body:{field:explored.interest.field,revision:explored.revision},status:409});
  assert.equal((await request('/student/roadmaps/'+saved.id)).roadmaps.prediction.field,'TECHNOLOGY','Snapshot prediction stays immutable');
  await tx.academicResult.update({where:{userId_subjectId:{userId:user.id,subjectId:math.id}},data:{grade:'A'}});
  const empty=(await request('/student/roadmaps/current',{auth:await tokenFor(other.id)})).roadmaps;assert.equal(empty.prediction.status,'INSUFFICIENT_RESULTS');
  await request('/student/roadmaps',{auth:await tokenFor(other.id),method:'POST',body:{field:null,revision:empty.revision},status:422});
  // Catalogue ingestion/progression supports certificate and pre-diploma
  // without claiming any real offering exists. These records never commit.
  const university=await tx.university.findUniqueOrThrow({where:{universityCode:'UTM'}});
  const provider=await tx.educationProvider.findUniqueOrThrow({where:{code:'UTM'}});
  const source=await tx.programmeSource.create({data:{identityKey:randomUUID(),url:'https://utm.my/rollback-test-only',title:'Rollback-only test fixture, not official evidence',retrievedAt:new Date(),scope:'TEST_ONLY'}});
  const fixture=async level=>{const code='TEST-'+randomUUID().slice(0,8);return tx.programmeOffering.create({data:{identityKey:randomUUID(),academicSession:'TEST-ONLY',verificationStatus:'VERIFIED',contentHash:'a'.repeat(64),source:{connect:{id:source.id}},
   programme:{create:{programmeCode:code,officialCode:code,name:'Rollback-only '+level,fieldOfStudy:'Test only',level,duration:'1 year',careers:[],providerId:provider.id,universityId:university.id}},
   ...(level==='DIPLOMA'?{requirements:{create:{qualificationRoute:'OTHER',scope:'PROGRAMME_SPECIFIC',verificationStatus:'VERIFIED',sourceUrl:source.url,conditions:{officialText:'Rollback-only evidence fixture; not a real programme condition.'}}}}:{})},include:{programme:true}});};
  const target=await fixture('DIPLOMA');
  for(const level of ['CERTIFICATE','PRE_DIPLOMA']){const from=await fixture(level),body={fromOfferingId:from.id,toOfferingId:target.id,sourceUrl:source.url,academicSession:'TEST-ONLY',conditions:{officialText:'Rollback-only exact source programme '+from.programme.officialCode+' accepted subject to specified conditions.'},confirm:true};
   await request('/admin/catalogue/progression',{auth:await tokenFor(admin.id),method:'POST',body:{...body,conditions:{officialText:'Generic unsupported pathway description'}},status:422});
   await request('/admin/catalogue/progression',{auth:await tokenFor(admin.id),method:'POST',body,status:201});
   await request('/admin/catalogue/progression',{method:'POST',body,status:403});
  }
  if(process.env.EDUPATH_PLAYWRIGHT_MODULE){
   const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
   // Frontend served by the running Vite. All API requests execute the actual
   // Express app bound to this rollback transaction, not mocked JSON fixtures.
   await page.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:base+u.pathname.slice(4)+u.search});await route.fulfill({response});});
   for(const width of [1440,768,360]){
    await page.setViewportSize({width,height:1000});await page.goto('http://127.0.0.1:5275/student/roadmap');await page.locator('[data-roadmap-mode=RECOMMENDED]').waitFor();
    for(const lang of ['en','bm']){
     await page.getByRole('button',{name:lang==='en'?'EN':'BM',exact:true}).click();
     await page.getByRole('button',{name:lang==='en'?'Explore My Interest':'Teroka Bidang Minat Saya',exact:true}).click();
     await page.getByLabel(lang==='en'?'Select one field':'Pilih satu bidang').selectOption('ENGINEERING');
     await page.getByRole('button',{name:lang==='en'?'Generate Interest Roadmap':'Jana Roadmap Minat',exact:true}).click();
     await page.locator('[data-roadmap-mode=INTEREST]').waitFor();await page.getByRole('button',{name:lang==='en'?'Compare Roadmaps':'Bandingkan Roadmap',exact:true}).click();
     assert.equal(await page.locator('[data-roadmap-mode]').count(),2);
     assert.equal(await page.locator('.compare-stage[open]').count(),0);
     for(const mode of ['RECOMMENDED','INTEREST']){if(width<=800)await page.locator('.compare-mobile-switch button').nth(mode==='RECOMMENDED'?0:1).click();const plan=page.locator(`[data-roadmap-mode=${mode}]`);for(const layer of ['packages','postSpm','degrees','careers']){const stage=plan.locator(`[data-layer=${layer}]`);await stage.locator(':scope > summary').click();assert.ok(await stage.locator('[data-option]').count()<=3);await stage.locator(':scope > summary').click();}}
     if(width<=800)await page.locator('.compare-mobile-switch button').first().click();await page.locator('[data-roadmap-mode=RECOMMENDED] [data-layer=packages]>summary').click();await page.locator('[data-roadmap-mode=RECOMMENDED] [data-layer=postSpm]>summary').click();
     const first=page.locator('[data-option=package] .journey-select').first();await first.click();assert.equal(await first.getAttribute('aria-pressed'),'true');
     const requirements=page.locator('[data-programme-field=requirements] > button').first();await requirements.click();assert.equal(await requirements.getAttribute('aria-expanded'),'true');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow '+width+' '+lang);
     await page.locator('.compare-roadmaps-grid').scrollIntoViewIfNeeded();await page.screenshot({path:`${dir}/ui/compare-${width}-${lang}.png`});browserChecks.push({width,lang,comparison:true,selection:true,requirements:true,overflow:false});
     await page.getByRole('button',{name:lang==='en'?'Recommended Roadmap':'Roadmap Cadangan',exact:true}).click();assert.equal(await page.locator('[data-roadmap-mode]').count(),1);
    }
   }
   await page.getByRole('button',{name:'EN',exact:true}).click();await page.getByRole('button',{name:'Save Roadmaps',exact:true}).click();await page.waitForURL(/plan=\d+/);await page.getByText(/Saved snapshot/).waitFor();
   await page.reload();await page.locator('[data-roadmap-mode=RECOMMENDED]').waitFor();assert.ok(new URL(page.url()).searchParams.get('plan'));
   await page.goto('http://127.0.0.1:5275/student/roadmap/'+saved.id);await page.waitForURL(/plan=/);await page.locator('[data-roadmap-mode=RECOMMENDED]').waitFor();
   assert.deepEqual(errors,[]);await browser.close();browser=null;
  }
  await fs.writeFile(dir+'/test-coverage.json',JSON.stringify({fields:coverage,browserChecks},null,2));
  await new Promise(r=>server.close(r));server=null;throw rollback;
 },{maxWait:10000,timeout:300000});}catch(e){if(e!==rollback)throw e;}
 await db.$disconnect();await db.$connect();assert.equal(await fingerprint(),before,'Database records unchanged after rollback/reconnect');
 const report={passed:true,httpAssertions:checks,browserChecks,protectedDatabaseUnchanged:true};await fs.writeFile(dir+'/tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(error){console.error('Roadmap verification failed:',String(error.message).slice(0,1200));console.error(error.stack?.split('\n').filter(l=>l.trim().startsWith('at ')).join('\n'));process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();}
