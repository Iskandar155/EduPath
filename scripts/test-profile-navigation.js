// Personal Profile regression. Real writes use temporary records inside rollback only.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {PrismaClient} from '@prisma/client';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {createApp} from '../server/index.js';
const db=new PrismaClient(),dir='tmp/personal-profile',checks=[],rollback=new Error('ROLLBACK_PROFILE_TEST'),secret=randomUUID()+randomUUID();
const uploadsDir=await mkdtemp(path.join(os.tmpdir(),'edupath-profile-test-'));let server,browser;
async function fingerprint(){const h=createHash('sha256');for(const model of ['user','studentProfile','academicResult','assessmentAttempt','recommendation','programmeEntryRequirement'])h.update(JSON.stringify(await db[model].findMany({orderBy:{id:'asc'}})));return h.digest('hex');}
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint();
 try{await db.$transaction(async tx=>{
  const password='T1!'+randomUUID(),nextPassword='T1!'+randomUUID(),email='profile-'+randomUUID()+'@example.invalid';
  const student=await tx.user.create({data:{name:'Profile Test Student',email,phone:'+12025550110',password:await bcrypt.hash(password,12),studentProfile:{create:{studentId:'TEST-'+randomUUID().slice(0,18),formClass:'Preserved Form 3 Class',icNumber:'TEST-ID',dateOfBirth:new Date('2011-04-05'),gender:'Existing gender',nationality:'Existing nationality',race:'Existing race',bio:'Existing interests and aspirations'}}},include:{studentProfile:true}});
  const token=jwt.sign({sub:student.id},secret,{expiresIn:'15m'}),facade=new Proxy(tx,{get:(obj,key)=>key==='$transaction'?async fn=>typeof fn==='function'?fn(tx):Promise.all(fn):obj[key]});
  server=createApp(facade,{jwtSecret:secret,uploadsDir}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href : 'playwright');browser=await chromium.launch({...(process.env.EDUPATH_BROWSER_PATH?{executablePath:process.env.EDUPATH_BROWSER_PATH}:{channel:'msedge'}),headless:true});const context=await browser.newContext();
  await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  const writes=[];
  await context.route('**/api/**',async route=>{const req=route.request(),url=new URL(req.url());if(req.method()!=='GET'){assert.ok(['/api/student/profile','/api/student/profile/photo','/api/auth/password'].includes(url.pathname),'Unexpected mutation');if(url.pathname==='/api/student/profile'){const body=req.postDataJSON();assert.ok(!('formClass' in body)&&!('studentId' in body)&&!('password' in body));writes.push(body);}}
   const headers={...req.headers(),authorization:'Bearer '+token};delete headers.host;delete headers['content-length'];const r=await fetch(base+url.pathname+url.search,{method:req.method(),headers,...(req.postDataBuffer()?{body:req.postDataBuffer()}:{})});await route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  });
  await context.route('**/uploads/**',async route=>{const r=await fetch(base+new URL(route.request().url()).pathname);await route.fulfill({status:r.status,contentType:r.headers.get('content-type'),body:Buffer.from(await r.arrayBuffer())});});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://edupath.test:8080/student/profile');await page.locator('.personal-profile form').waitFor();
  for(const language of ['en','bm'])for(const width of [360,768,1024,1440]){
   await page.locator('.language-switch').getByRole('button',{name:language.toUpperCase(),exact:true}).click();await page.setViewportSize({width,height:1000});
   await page.getByRole('heading',{name:language==='en'?'My Profile':'Profil Saya',exact:true}).waitFor();assert.equal(await page.locator('.profile-navigation,.profile-tabs,[role=tablist]').count(),0);assert.equal(await page.locator('.personal-profile input[type=password]').count(),0);
   for(const key of ['name','icNumber','email','phone','dateOfBirth','gender','nationality','race','bio'])assert.equal(await page.locator(`.profile-form [name=${key}]`).count(),1);
   assert.equal(await page.locator('.profile-form [name=nationality]').inputValue(),'Existing nationality');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const rects=await page.locator('.personal-profile-layout').evaluate(n=>[...n.children].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));if(width>=1024)assert.ok(rects[1].x>rects[0].x+rects[0].w);else assert.ok(rects[1].y>=rects[0].y+rects[0].h);
   await page.locator('.personal-profile').screenshot({path:`${dir}/${language}-${width}.png`});checks.push({language,width,noTabs:true,fieldsPreserved:true,responsive:true});
  }
  await page.locator('.language-switch').getByRole('button',{name:'EN',exact:true}).click();const form=page.locator('.profile-form');
  const edit=form.getByRole('button',{name:'Edit Profile',exact:true});
  await edit.click();
  await form.locator('[name=name]').fill('Unsaved name');await form.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await form.locator('[name=name]').inputValue(),student.name);
  await edit.click();
  await form.locator('[name=email]').fill('invalid');await form.getByRole('button',{name:'Save Changes',exact:true}).click();assert.equal(writes.length,0);assert.equal(await form.locator('[name=email]').evaluate(n=>n.validity.typeMismatch),true);
  await form.locator('[name=email]').fill(email);await form.locator('[name=name]').fill('Updated Profile Student');await form.locator('[name=phone]').fill('+12025550111');await form.getByRole('button',{name:'Save Changes',exact:true}).click();await page.getByText('Personal information saved.',{exact:true}).waitFor();
  const saved=await tx.user.findUniqueOrThrow({where:{id:student.id},include:{studentProfile:true}});assert.equal(saved.name,'Updated Profile Student');assert.equal(saved.phone,'+12025550111');assert.equal(saved.studentProfile.formClass,student.studentProfile.formClass);assert.equal(saved.studentProfile.studentId,student.studentProfile.studentId);assert.equal(saved.studentProfile.bio,student.studentProfile.bio);assert.equal(saved.password,student.password);
  assert.ok((await page.locator('.profile-card').innerText()).includes(saved.phone));await page.reload();await page.locator('.profile-form').waitFor();assert.equal(await form.locator('[name=name]').inputValue(),saved.name);assert.equal(await form.locator('[name=phone]').inputValue(),saved.phone);
  // File upload uses only an isolated temporary upload directory.
  await page.locator('.profile-card input[type=file]').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('not an image')});await page.getByRole('alert').filter({hasText:'Choose a JPG'}).waitFor();
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6xGkAAAAASUVORK5CYII=','base64');
  await page.locator('.profile-card input[type=file]').setInputFiles({name:'profile-test.png',mimeType:'image/png',buffer:png});await page.getByRole('button',{name:'Upload Image',exact:true}).click();await page.getByText('Profile picture updated.',{exact:true}).waitFor();assert.ok((await tx.user.findUniqueOrThrow({where:{id:student.id}})).avatar.startsWith('/uploads/'));
  await page.waitForFunction(()=>document.querySelector('.profile-card .avatar')?.naturalWidth>0);
  checks.push({realProfileSave:true,refreshPersistence:true,classAndIdAndBioPreserved:true,passwordUnchangedByProfile:true,cancelAndValidation:true,photoUploadAndValidation:true});
  await page.goto('http://edupath.test:8080/student/settings');await page.locator('.settings-card').waitFor();
  for(const language of ['en','bm']){await page.evaluate(language=>{localStorage.setItem('edupath-assessment-language',language);window.dispatchEvent(new Event('edupath-language'));},language);await page.getByRole('heading',{name:language==='en'?'Change Password':'Tukar Kata Laluan',exact:true}).waitFor();}
  await page.evaluate(()=>{localStorage.setItem('edupath-assessment-language','en');window.dispatchEvent(new Event('edupath-language'));});
  await page.locator('[name=currentPassword]').fill('wrong password');await page.locator('[name=password]').fill(nextPassword);await page.locator('[name=confirmPassword]').fill(nextPassword);await page.getByRole('button',{name:'Save Password',exact:true}).click();await page.getByText('Current password is incorrect.',{exact:true}).waitFor();assert.ok(page.url().endsWith('/student/settings'));
  await page.locator('[name=currentPassword]').fill(password);await page.getByRole('button',{name:'Save Password',exact:true}).click();await page.getByText('Password changed successfully.',{exact:true}).waitFor();const updated=await tx.user.findUniqueOrThrow({where:{id:student.id}});assert.ok(await bcrypt.compare(nextPassword,updated.password));
  const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:nextPassword})});assert.equal(login.status,200);const logged=await login.json();assert.equal(logged.user.phone,'+12025550111');assert.equal(logged.user.studentProfile.formClass,student.studentProfile.formClass);assert.ok(!('password' in logged.user));
  await page.goto('http://edupath.test:8080/student/academic-results');await page.getByRole('heading',{name:'Academic Results',exact:true}).waitFor();assert.deepEqual(errors,[]);checks.push({settingsSecurityBilingual:true,wrongPasswordRejected:true,passwordChangeRealApi:true,reloginSavedData:true,academicResultsRouteUnchanged:true,noBrowserErrors:true});
  await browser.close();browser=null;await new Promise(r=>server.close(r));server=null;throw rollback;
 },{timeout:240000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await fingerprint(),before);await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,allTestWritesRolledBack:true,databaseUnchanged:true},null,2));console.log(JSON.stringify({passed:true,checks,databaseUnchanged:true}));
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();assert.equal(path.dirname(path.resolve(uploadsDir)),path.resolve(os.tmpdir()));assert.ok(path.basename(uploadsDir).startsWith('edupath-profile-test-'));await rm(uploadsDir,{recursive:true,force:true});}
