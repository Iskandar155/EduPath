// Read-only live browser verification. Never submits forms that save data.
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Prisma} from '@prisma/client';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {predictAcademicDirection} from '../server/academicTree.js';
import {programmeRequirements} from '../src/studentProgramme.js';
const {db, fixtureKey} = await fixtureDatabase();
const dir='docs/ui-redesign-2026-11-22',base='http://127.0.0.1:5275';
const checks=[],errors=[];let browser;
async function fingerprint(){const h=createHash('sha256');for(const m of Prisma.dmmf.datamodel.models)h.update(JSON.stringify(await db[m.name[0].toLowerCase()+m.name.slice(1)].findMany({orderBy:{[m.fields.find(field => field.isId).name]:'asc'}})));return h.digest('hex');}
async function sourceHash(){const h=createHash('sha256');for(const p of ['server/academicTree.js','server/decisionTree.js','server/roadmapEngine.js','prisma/schema.prisma'])h.update(await fs.readFile(p));return h.digest('hex');}
const check=(name,detail={})=>{checks.push({name,...detail,passed:true});console.log('PASS',name,JSON.stringify(detail));};
try{
 await fs.mkdir(dir+'/ui',{recursive:true});const before=await fingerprint(),codeBefore=await sourceHash();
 const identity=await db.$queryRaw`SELECT @@version AS version, @@datadir AS dataDirectory`;
 assert.match(identity[0].dataDirectory,/laragon/i,'Must use original Laragon database');
 const users=await db.user.findMany({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true,_count:{select:{academicResults:true}}}});
 const user=users.sort((a,b)=>b._count.academicResults-a._count.academicResults)[0];assert.ok(user);
 const token=await fixtureSession(db,user.id,fixtureKey);
 async function get(path){const r=await fetch(base+'/api'+path,{headers:{Authorization:'Bearer '+token}});assert.equal(r.status,200,path);return r.json();}
 const initial=(await get('/student/roadmaps/current')).roadmaps;assert.deepEqual(initial.prediction,predictAcademicDirection(initial.academics));
 const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});
 const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await page.route('**/api/**',route=>{const r=route.request();assert.ok(r.method()==='GET'||(r.method()==='POST'&&new URL(r.url()).pathname==='/api/student/roadmaps/explore'),'No saving in live tests');return route.continue();});
 async function noOverflow(label){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow: '+label);}
 for(const width of [1440,768,360]){
  await page.setViewportSize({width,height:1000});
  for(const provider of ['UiTM','UTM','UTHM','UPSI']){
   await page.goto(base+'/student/universities?code='+provider);await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();
   const cards=page.locator('.student-programme-card');await cards.first().waitFor();await page.waitForLoadState('networkidle');
   assert.equal(await page.locator('.programme-disclosure[aria-expanded=true]').count(),0);
   const card=cards.first(),course=(await get('/courses/'+await card.getAttribute('data-offering-id'))).course;
   await card.locator('.programme-disclosure').click();assert.equal(await card.locator('[data-requirements-viewer]').count()>=1,true);
   const viewer=card.locator('[data-requirements-viewer]').first(),tabs=viewer.locator(':scope > [role=tablist] [role=tab]');
   const groups=programmeRequirements(course);assert.equal(await tabs.count(),groups.length);
   for(let i=0;i<groups.length;i++){
    await tabs.nth(i).click();assert.equal(await viewer.locator(':scope > [role=tabpanel]').count(),1);
    const panel=viewer.locator(':scope > [role=tabpanel]');assert.equal(await panel.getAttribute('data-qualification-route'),groups[i].route);
    const full=panel.locator('.requirements-full');assert.equal(await full.getAttribute('open'),null);await full.locator(':scope > summary').click();
    for(const r of groups[i].requirements){const record=panel.locator(`[data-requirement-id="${r.id}"]`);assert.equal(await record.count(),1);if(r.conditions?.officialText?.trim())assert.ok((await record.textContent()).includes(r.conditions.officialText.trim()));}
    assert.equal(await full.getAttribute('open'),'');await full.locator(':scope > summary').click();
   }
   if(groups.length>1){await tabs.first().focus();await page.keyboard.press('ArrowRight');assert.equal(await tabs.nth(1).getAttribute('aria-selected'),'true');assert.equal(await tabs.nth(1).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Home');assert.equal(await tabs.first().getAttribute('aria-selected'),'true');}
   if(await cards.count()>1){await cards.nth(1).locator('.programme-disclosure').click();assert.equal(await card.locator('.programme-disclosure').getAttribute('aria-expanded'),'false');assert.equal(await page.locator('.programme-disclosure[aria-expanded=true]').count(),1);await cards.nth(1).locator('.programme-disclosure').click();}
   await noOverflow(provider+' '+width);await page.evaluate(()=>window.scrollTo(0,0));
   if(provider==='UiTM')await page.screenshot({path:`${dir}/ui/universities-${width}.png`});
   check('Compact cards, routes, full conditions, keyboard, one-card group',{provider,width,routes:groups.length});
  }
  for(const lang of ['en','bm']){
   await page.goto(base+'/student/roadmap');await page.locator('[data-roadmap-mode=RECOMMENDED]').waitFor();await page.getByRole('button',{name:lang==='en'?'EN':'BM',exact:true}).click();
   const explore=page.getByRole('button',{name:lang==='en'?'Explore My Interest':'Teroka Bidang Minat Saya',exact:true});await explore.click();
   assert.equal(await page.locator('dialog[open]').count(),1);
   const dialog=page.locator('dialog[open]');const controls=dialog.locator('button,select');await controls.last().focus();await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(e=>e.contains(document.activeElement)));
   await page.keyboard.press('Escape');assert.equal(await page.locator('dialog[open]').count(),0);assert.ok(await explore.evaluate(e=>e===document.activeElement));
   await explore.click();await page.getByLabel(lang==='en'?'Select one field':'Pilih satu bidang').selectOption('ENGINEERING');
   await page.getByRole('button',{name:lang==='en'?'Generate Interest Roadmap':'Jana Roadmap Minat',exact:true}).click();await page.locator('[data-roadmap-mode=INTEREST]').waitFor();
   await page.getByRole('button',{name:lang==='en'?'Compare Roadmaps':'Bandingkan Roadmap',exact:true}).click();assert.equal(await page.locator('[data-roadmap-mode]').count(),2);
   for(const plan of await page.locator('[data-roadmap-mode]').all())for(const layer of ['packages','postSpm','degrees','careers'])assert.ok(await plan.locator(`[data-layer=${layer}] [data-option]`).count()<=3);
   const cards=page.locator('.student-programme-card');if(await cards.count()){
    const card=cards.first();assert.equal(await card.locator('.programme-disclosure').getAttribute('aria-expanded'),'false');await card.locator('.programme-disclosure').click();
    await card.locator('.requirements-full > summary').first().click();await noOverflow('Expanded roadmap '+width+' '+lang);
    if(width===360&&lang==='en'){await card.scrollIntoViewIfNeeded();await page.screenshot({path:`${dir}/ui/requirements-mobile.png`});}
   }
   for(const group of await page.locator('[data-programme-group]').all()){
    const buttons=group.locator('.programme-disclosure');if(await buttons.count()>1){await buttons.nth(1).click();assert.equal(await group.locator('.programme-disclosure[aria-expanded=true]').count(),1);await buttons.nth(1).click();}
   }
   await noOverflow('Compare '+width+' '+lang);await page.locator('.journey-layout').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:`${dir}/ui/compare-${width}-${lang}.png`});
   check('Roadmap comparison, shared viewer, max-three, modal focus/Escape, bilingual',{width,lang});
  }
 }
 for(const width of [1440,360]){await page.setViewportSize({width,height:1000});for(const path of ['dashboard','profile','academic-results','career-assessment','history','favorites']){
  await page.goto(base+'/student/'+path);await page.locator('.content').waitFor();await page.waitForLoadState('networkidle');await noOverflow(path+' '+width);assert.ok((await page.locator('.content').innerText()).trim().length>0);
  if(path==='dashboard')await page.screenshot({path:`${dir}/ui/dashboard-${width}.png`});check('Existing student page smoke test',{path,width});
 }}
 const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}});assert.ok(admin);
 const adminPage=await browser.newPage();adminPage.on('pageerror',e=>errors.push(e.message));await adminPage.addInitScript(token=>sessionStorage.setItem('edupath-token',token),await fixtureSession(db,admin.id,fixtureKey));
 for(const path of ['dashboard','students','catalogue','reports']){await adminPage.goto(base+'/admin/'+path);await adminPage.locator('.content').waitFor();await adminPage.waitForLoadState('networkidle');assert.ok((await adminPage.locator('.content').innerText()).trim());check('Existing admin page smoke test',{path});}
 assert.deepEqual((await get('/student/roadmaps/current')).roadmaps.prediction,initial.prediction);assert.equal(await sourceHash(),codeBefore);assert.deepEqual(errors,[]);
 await db.$disconnect();await db.$connect();const after=await fingerprint();assert.equal(after,before,'All database records must remain byte-for-byte unchanged');
 const report={passed:true,checks,errors,databaseBefore:before,databaseAfter:after,databaseUnchanged:true,decisionTreeAndSchemaHash:codeBefore,decisionOutputUnchanged:true,databaseWrites:0};await fs.writeFile(dir+'/browser-tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,checks:checks.length,databaseUnchanged:true,errors}));
}catch(e){console.error(e.stack);process.exitCode=1;}finally{await browser?.close();await db.$disconnect();}
