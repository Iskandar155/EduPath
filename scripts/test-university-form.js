// Real API + browser tests. All writes, including freeing a test code, roll back.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {createApp} from '../server/index.js';
const {db, fixtureKey} = await fixtureDatabase();
const rollback=new Error('ROLLBACK_UNIVERSITY_FORM'),dir='docs/university-form',checks=[];
let server,browser;
const models=['user','studentProfile','academicResult','assessmentAttempt','recommendation','university','degreeProgramme','programmeOffering','programmeEntryRequirement'];
async function fingerprint(client=db,keys=models){const h=createHash('sha256');for(const key of keys)h.update(JSON.stringify(await client[key].findMany({orderBy:{id:'asc'}})));return h.digest('hex');}
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint();
 const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}}),student=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(admin&&student);
 const token=await fixtureSession(db,admin.id,fixtureKey),studentToken=await fixtureSession(db,student.id,fixtureKey);
 try{await db.$transaction(async tx=>{
  const facade=new Proxy(tx,{get:(obj,key)=>key==='$transaction'?async fn=>fn(tx):obj[key]});server=createApp(facade,{jwtSecret:fixtureKey}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  const request=(path,{method='GET',body,auth=token}={})=>fetch(base+'/api'+path,{method,headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const json=async(path,opts)=>{const r=await request(path,opts);assert.ok(r.ok,`${path} ${r.status}`);return r.json();};
  const existing=await tx.university.findUniqueOrThrow({where:{universityCode:'UTM'}}),related=await fingerprint(tx,['degreeProgramme','programmeOffering','programmeEntryRequirement']);
  const unchanged=await json('/admin/universities/'+existing.id,{method:'PUT',body:{name:existing.name}});
  assert.deepEqual(unchanged.data.entryRequirements,existing.entryRequirements);
  // Seed an explicit sentinel ONLY inside this transaction to exercise nonempty JSON preservation.
  await tx.university.update({where:{id:existing.id},data:{entryRequirements:['Rollback-only preserved requirement']}});
  const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext();
  await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  const writes=[];
  await context.route('**/api/**',async route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.startsWith('/api/admin/universities')){if(req.method()!=='GET'){assert.ok(['POST','PUT'].includes(req.method()));const body=req.postDataJSON();assert.ok(!('entryRequirements' in body));writes.push(body);}const r=await fetch(base+url.pathname+url.search,{method:req.method(),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(req.postData()?{body:req.postData()}:{})});return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});}assert.equal(req.method(),'GET');return route.continue();});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5275/admin/universities');await page.locator('.table-scroll[aria-busy=false]').waitFor();
  const row=()=>page.locator('.table-scroll tbody tr').filter({has:page.getByRole('cell',{name:'UTM',exact:true})});
  await row().locator('button[title=Edit]').click();let dialog=page.getByRole('dialog');await dialog.waitFor();
  assert.equal(await dialog.locator('[name=entryRequirements],pre').count(),0);assert.ok(!(await dialog.innerText()).includes('JSON'));
  const originalTags=Array.isArray(existing.careerOpportunities)?existing.careerOpportunities:[];
  assert.equal(await dialog.locator('.university-career-tags li').count(),originalTags.length);
  await dialog.getByLabel('Career Opportunities',{exact:true}).fill('Test Engineer, civil');await page.keyboard.press('Enter');assert.equal(writes.length,0);
  await dialog.getByLabel('Career Opportunities',{exact:true}).fill('test engineer, civil');await page.keyboard.press('Enter');await dialog.getByText('This career has already been added.').waitFor();
  await dialog.getByLabel('Career Opportunities',{exact:true}).fill('Temporary tag');await dialog.getByRole('button',{name:'Add',exact:true}).click();await dialog.getByRole('button',{name:'Remove Temporary tag',exact:true}).click();
  await dialog.getByRole('button',{name:'Save Changes',exact:true}).click();await page.getByText('University information saved.',{exact:true}).waitFor();
  const updated=await tx.university.findUniqueOrThrow({where:{id:existing.id}});assert.deepEqual(updated.entryRequirements,['Rollback-only preserved requirement']);assert.deepEqual(updated.careerOpportunities,[...originalTags,'Test Engineer, civil']);assert.equal(await fingerprint(tx,['degreeProgramme','programmeOffering','programmeEntryRequirement']),related);
  checks.push({editRealApi:true,tagEnterAddRemoveDuplicate:true,commaInTagPreserved:true,requirementsOmitted:true,requirementsAndProgrammeRelationshipsPreserved:true});
  await page.reload();await page.locator('.table-scroll[aria-busy=false]').waitFor();await row().locator('button[title=Edit]').click();await page.getByRole('button',{name:'Remove Test Engineer, civil',exact:true}).waitFor();await page.keyboard.press('Escape');
  for(const language of ['en','bm'])for(const width of [360,768,1440]){
   await page.setViewportSize({width,height:800});await page.locator('.admin-language').getByRole('button',{name:language.toUpperCase(),exact:true}).click();
   const label=language==='en'?'Edit':'Edit';await row().locator(`button[title="${label}"]`).click();dialog=page.getByRole('dialog');await dialog.waitFor();
   assert.ok(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1));const rect=await dialog.boundingBox();assert.ok(rect.y>=0&&rect.y+rect.height<=801);
   await dialog.locator('.university-form-body').evaluate(n=>n.scrollTop=n.scrollHeight);
   for(const locator of [dialog.locator('.dialog-close'),dialog.locator('button[type=submit]')]){const b=await locator.boundingBox();assert.ok(b.y>=0&&b.y+b.height<=800);}
   await dialog.locator('.university-form-body').evaluate(n=>n.scrollTop=0);await dialog.screenshot({path:`${dir}/edit-${language}-${width}.png`});await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);
   checks.push({language,width,noOverflow:true,fixedControls:true});
  }
  await page.locator('.admin-language').getByRole('button',{name:'EN',exact:true}).click();await row().locator('button[title=View]').click();assert.equal(await page.getByRole('dialog').locator('pre,input,textarea').count(),0);await page.getByRole('link',{name:'Manage Programme Entry Requirements'}).click();await page.locator('.requirement-count').waitFor();checks.push({viewReadable:true,requirementsNavigation:true,reloadTags:true});
  // All four permitted codes already exist. Free one only in this rollback transaction.
  const uitm=await tx.university.findUniqueOrThrow({where:{universityCode:'UiTM'}});await tx.university.update({where:{id:uitm.id},data:{universityCode:'ROLLBACK-ONLY'}});
  await page.goto('http://127.0.0.1:5275/admin/universities');await page.locator('.table-scroll[aria-busy=false]').waitFor();await page.locator('.page-header button').click();dialog=page.getByRole('dialog');
  await dialog.getByLabel('University Code',{exact:true}).selectOption('UiTM');await dialog.getByLabel('University Name',{exact:true}).fill('Rollback Test University');await dialog.getByLabel('State',{exact:true}).fill('Selangor');await dialog.getByLabel('Official Website',{exact:true}).fill('https://example.test');await dialog.getByLabel('Career Opportunities',{exact:true}).fill('Pending career saved');
  await dialog.getByRole('button',{name:'Save Changes',exact:true}).click();await page.getByText('University information saved.',{exact:true}).waitFor();const created=await tx.university.findUniqueOrThrow({where:{universityCode:'UiTM'}});assert.equal(created.entryRequirements,null);assert.deepEqual(created.careerOpportunities,['Pending career saved']);
  assert.equal((await request('/admin/universities/'+existing.id,{method:'PUT',body:{name:'Blocked'},auth:studentToken})).status,403);
  assert.equal((await request('/admin/universities/'+existing.id,{method:'PUT',body:{website:'invalid'}})).status,422);
  await json('/universities/UTM',{auth:studentToken});await json('/student/recommendations',{auth:studentToken});
  // Browser student views use untouched committed data; no mutation requests permitted.
  await context.addInitScript(token=>sessionStorage.setItem('edupath-token',token),studentToken);await page.goto('http://127.0.0.1:5275/student/universities');await page.locator('.university-tabs').waitFor();await page.goto('http://127.0.0.1:5275/student/roadmap');await page.locator('.academic-journey').waitFor();assert.deepEqual(errors,[]);
  checks.push({createRealApi:true,pendingCareerSaved:true,studentWriteDenied:true,invalidWebsiteRejected:true,studentUniversitiesAndRoadmapLoaded:true,noBrowserErrors:true});
  assert.equal(await fingerprint(tx,['degreeProgramme','programmeOffering','programmeEntryRequirement']),related);
  await browser.close();browser=null;await new Promise(r=>server.close(r));server=null;throw rollback;
 },{timeout:180000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await fingerprint(),before);await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,databaseUnchanged:true,allWritesRolledBack:true},null,2));console.log('PASS: university form API/browser checks, unchanged database after rollback.');
}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();}
