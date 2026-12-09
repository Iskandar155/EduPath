// Live reads and auth only. Any management mutation is intercepted, never sent to MySQL.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {PrismaClient} from '@prisma/client';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
const db=new PrismaClient(),base=process.env.EDUPATH_TEST_URL||'http://edupath.test:8080',dir='docs/admin-workspace',checks=[],errors=[],blocked=[];
let browser;
try{
  const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'}});assert.ok(admin);
  const models=['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','subjectPackage','educationPathway','degreeProgramme','programmeOffering','programmeEntryRequirement','university','recommendation','report'];
  const fingerprint=async()=>{const hash=createHash('sha256');for(const model of models)hash.update(JSON.stringify(await db[model].findMany({orderBy:{id:'asc'}})));return hash.digest('hex');};
  const before=await fingerprint(),token=jwt.sign({sub:admin.id},process.env.JWT_SECRET,{expiresIn:'20m'});
  const get=async path=>{const r=await fetch(base+'/api'+path,{headers:{Authorization:'Bearer '+token}});assert.equal(r.status,200,path);return r.json();};
  const dashboard=await get('/admin/dashboard');
  const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});await mkdir(dir,{recursive:true});
  const context=await browser.newContext();await context.addInitScript(()=>localStorage.setItem('edupath-assessment-language','en'));
  await context.route('**/api/**',route=>{if(route.request().method()==='GET'||new URL(route.request().url()).pathname==='/api/auth/login')return route.continue();blocked.push(route.request().method());return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const password=process.env.EDUPATH_TEST_ADMIN_PASSWORD;
  if(password && await bcrypt.compare(password,admin.password)){
    await page.goto(base+'/login');await page.locator('input[name=email]').fill(admin.email);await page.locator('input[name=password]').fill(password);await page.getByRole('button',{name:'Login',exact:true}).click();await page.waitForURL('**/admin/dashboard');checks.push({realAdminLogin:true});
  }else{await page.goto(base+'/login');await page.evaluate(token=>sessionStorage.setItem('edupath-token',token),token);checks.push({realAdminLogin:'not tested: existing password not supplied',signedSession:true});}
  const routes=['dashboard','students','subject-packages','pathways','programmes','universities','entry-requirements','reports','settings'];
  async function ready(route){if(['students','subject-packages','pathways','programmes','universities'].includes(route))await page.locator('.table-scroll[aria-busy=false]').waitFor();else if(route==='entry-requirements')await page.locator('.requirement-count').waitFor();else await page.locator('.admin-shell .page-header').waitFor();}
  async function drawer(){if(await page.locator('.mobile-menu').isVisible()){await page.locator('.mobile-menu').click();await page.waitForFunction(()=>Math.abs(document.querySelector('.sidebar').getBoundingClientRect().x)<1);}}
  for(const language of ['en','bm'])for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:1000});await page.goto(base+'/admin/academic-information');await page.locator('.academic-management-card').first().waitFor();
    await page.locator('.admin-language').getByRole('button',{name:language.toUpperCase(),exact:true}).click();
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-count]')].every(n=>n.textContent!=='—'));
    for(const [key,v] of Object.entries(dashboard.referenceCounts))assert.equal(await page.locator(`[data-count="${key}"]`).textContent(),String(v.total));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`${dir}/academic-${language}-${width}.png`,mask:[page.locator('.profile-menu')]});
    await drawer();const hrefs=await page.locator('.admin-navigation a').evaluateAll(ns=>ns.map(n=>n.getAttribute('href')));assert.equal(new Set(hrefs).size,10);assert.ok(!hrefs.includes('/admin/catalogue'));
    if(width<961){await page.screenshot({path:`${dir}/navigation-${language}-${width}.png`,mask:[page.locator('.profile-menu')]});await page.keyboard.press('Escape');assert.equal(await page.locator('.mobile-menu').getAttribute('aria-expanded'),'false');assert.ok(await page.locator('.mobile-menu').evaluate(n=>n===document.activeElement));}
    for(const route of routes){await drawer();await page.locator(`.admin-navigation a[href="/admin/${route}"]`).click();await page.waitForURL('**/admin/'+route);await ready(route);
      await page.locator(`.admin-navigation .side-link.active[href="/admin/${route}"]`).waitFor({state:'attached'});assert.equal(await page.locator('.admin-navigation .side-link.active').count(),1,`${language} ${width} ${route}`);assert.equal(await page.locator('.admin-navigation .side-link.active').getAttribute('href'),'/admin/'+route);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Overflow ${language} ${width} ${route}`);
      assert.equal(await page.locator('.admin-shell .form-error').count(),0,`API error ${route}`);
    }
    checks.push({language,width,sidebarRoutes:9,liveCounts:true,noOverflow:true});
  }
  await page.locator('.admin-language').getByRole('button',{name:'EN',exact:true}).click();
  for(const resource of ['students','subject-packages','pathways','programmes','universities']){
    await page.goto(base+'/admin/'+resource);await ready(resource);
    const records=await get('/admin/'+resource+'?page=1&limit=10');
    assert.ok(records.data.length,'Existing rows required');
    await page.locator('.row-actions button[title=View]').first().click();await page.getByRole('dialog').waitFor();await page.getByRole('dialog').getByRole('button',{name:resource==='universities'?'Close':'Cancel',exact:true}).last().click();
    await page.locator('.page-header button').click();await page.getByRole('dialog').waitFor();
    if(resource==='programmes'){const options=await page.locator('select[name=level] option').evaluateAll(ns=>ns.map(n=>n.value));for(const level of ['CERTIFICATE','PRE_DIPLOMA','FOUNDATION','DIPLOMA','BACHELOR_DEGREE'])assert.ok(options.includes(level));assert.ok(!options.includes('STPM'));}
    await page.getByRole('dialog').getByRole('button',{name:'Save Changes',exact:true}).click();assert.ok(await page.getByRole('dialog').locator(':invalid').count()>0);await page.getByRole('dialog').getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('searchbox',{name:'Search',exact:true}).fill('NO-MATCH-EDUPATH-UI-TEST');await page.getByText('No matching records',{exact:true}).waitFor();await page.getByRole('button',{name:'Reset',exact:true}).click();await ready(resource);
    if(resource==='programmes'){
      const code=records.data.find(r=>r.displayOfficialCode)?.displayOfficialCode;if(code){await page.getByRole('searchbox',{name:'Search',exact:true}).fill(code);await ready(resource);assert.ok((await page.locator('tbody').textContent()).includes(code));}
      await page.locator('.admin-programme-tools summary').click();await page.getByRole('link',{name:'Catalogue & data completeness',exact:true}).click();await page.locator('.catalogue-card').first().waitFor();assert.equal(await page.locator('.admin-navigation .side-link.active').getAttribute('href'),'/admin/programmes');await page.getByRole('link',{name:'Back to Programmes',exact:false}).click();
    }
    checks.push({resource,view:true,addForm:true,requiredValidation:true,searchEmptyReset:true});
  }
  // Exercise the preserved management form requests without committing any changes.
  for(const resource of ['students','subject-packages','pathways','programmes','universities']){
    await page.goto(base+'/admin/'+resource);await ready(resource);
    const writes=[];
    await page.route(`**/api/admin/${resource}**`,async route=>{
      const req=route.request();if(req.method()==='GET')return route.fallback();
      writes.push({method:req.method(),body:req.postDataJSON()});
      return route.fulfill({status:req.method()==='DELETE'?204:200,contentType:'application/json',body:req.method()==='DELETE'?'':JSON.stringify({data:{id:999999}})});
    });
    // Existing catalogue-backed rows intentionally use the source-aware catalogue editor.
    if(resource==='programmes'){
      const all=await get('/admin/programmes?limit=100');const legacy=all.data.find(r=>!r.catalogueKey);
      if(legacy){await page.getByRole('searchbox',{name:'Search',exact:true}).fill(legacy.programmeCode);await ready(resource);}
    }
    if(await page.locator('.row-actions button[title=Edit]').count()){
      await page.locator('.row-actions button[title=Edit]').first().click();await page.getByRole('dialog').waitFor();
      await page.getByRole('dialog').getByRole('button',{name:'Save Changes',exact:true}).click();await page.getByText(resource==='universities'?'University information saved.':'Record updated.',{exact:true}).waitFor();
      assert.equal(writes.at(-1).method,'PUT');if(resource==='programmes')assert.ok(!('programmeCode' in writes.at(-1).body));
      await ready(resource);page.once('dialog',d=>d.dismiss());await page.locator('.row-actions button[title=Delete]').first().click();assert.equal(writes.filter(w=>w.method==='DELETE').length,0);
      page.once('dialog',d=>d.accept());await page.locator('.row-actions button[title=Delete]').first().click();await page.getByText('Record deleted.',{exact:true}).waitFor();assert.equal(writes.at(-1).method,'DELETE');
    }
    await page.locator('.page-header button').click();await page.getByRole('dialog').waitFor();
    const modal=page.getByRole('dialog');
    for(const input of await modal.locator('input:not([readonly])').all()){
      const name=await input.getAttribute('name');if(!name)continue;
      await input.fill(name==='email'?'admin-ui-test@example.test':name==='password'?'UiTest-Only123!':name==='website'?'https://example.test':name==='established'?'2000':name==='duration'?'3 years':'UI_TEST');
    }
    if(resource==='programmes')await modal.locator('select[name=level]').selectOption('CERTIFICATE');
    if(resource==='universities')await modal.locator('select[name=universityCode]').selectOption('UiTM');
    await modal.getByRole('button',{name:'Save Changes',exact:true}).click();await page.getByText(resource==='universities'?'University information saved.':'Record created.',{exact:true}).waitFor();assert.equal(writes.at(-1).method,'POST');
    checks.push({resource,frontendMutationRequests:writes.map(w=>w.method),allMutationResponsesMocked:true});
    await page.unroute(`**/api/admin/${resource}**`);
  }
  await page.goto(base+'/admin/catalogue');await page.locator('.catalogue-card').first().waitFor();
  await page.getByRole('button',{name:'Edit / hide programme',exact:true}).first().click();
  const editor=page.locator('.catalogue-editor');await editor.locator('form').waitFor();
  let programmeUpdate;
  await page.route('**/api/admin/reference-programmes/**',route=>{if(route.request().method()!=='PUT')return route.fallback();programmeUpdate=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({message:'UI test only'})});});
  const hidden=editor.locator('input[type=checkbox]');await hidden.setChecked(!(await hidden.isChecked()));
  page.once('dialog',d=>d.accept());await editor.getByRole('button',{name:'Save',exact:true}).click();await page.getByText('Programme saved.',{exact:true}).waitFor();assert.ok(programmeUpdate.version);assert.equal(typeof programmeUpdate.hidden,'boolean');
  await page.unroute('**/api/admin/reference-programmes/**');checks.push({catalogueProgrammeEditArchive:true,programmeUpdateResponseMocked:true});
  await page.goto(base+'/admin/entry-requirements');await ready('entry-requirements');
  await page.locator('.requirement-programme summary').first().click();
  const requirementRow=page.locator('[data-requirement-row]').first();
  if(await requirementRow.count()){
    await requirementRow.getByRole('button',{name:'View',exact:true}).click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
    await requirementRow.getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
    await requirementRow.getByRole('button',{name:'Delete',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
    checks.push({entryRequirementsViewEditDeleteConfirmation:true,noRequirementWrites:true});
  }
  await page.getByRole('button',{name:'Add Requirement',exact:true}).first().click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
  await page.goto(base+'/admin/reports');await ready('reports');
  const reportRows=await get('/admin/reports');
  if(reportRows.reports.length){await page.locator('.report-history button[title=View]').first().click();await page.getByRole('dialog').locator('.report-document').waitFor();await page.keyboard.press('Escape');const pending=page.waitForEvent('download');await page.locator('.report-history button[title="Download PDF"]').first().click();const download=await pending;assert.ok(download.suggestedFilename().endsWith('.pdf'));assert.equal(await download.failure(),null);checks.push({liveReportPreview:true,liveReportDownload:true});}
  await page.goto(base+'/admin/settings');await ready('settings');await page.getByRole('button',{name:'Save Password',exact:true}).click();assert.ok(await page.locator('.settings-card :invalid').count()>0);
  await page.setViewportSize({width:360,height:640});await drawer();await page.keyboard.press('Shift+Tab');assert.ok(await page.locator('.admin-navigation .logout').evaluate(n=>n===document.activeElement));await page.keyboard.press('Tab');assert.ok(await page.locator('.mobile-close button').evaluate(n=>n===document.activeElement));checks.push({mobileFocusTrap:true,shortViewportLogoutAccessible:true});await page.locator('.admin-navigation .logout').click();await page.waitForURL('**/login');assert.equal(await page.evaluate(()=>sessionStorage.getItem('edupath-token')||localStorage.getItem('edupath-token')),null);
  await page.goto(base+'/admin/dashboard');await page.waitForURL('**/login');checks.push({logout:true,unauthenticatedRedirect:true,settingsValidation:true});
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);assert.equal(await fingerprint(),before);
  const report={passed:true,checks,pageErrors:errors,databaseUnchanged:true,databaseWrites:0,mutationApisNotExecuted:true};await writeFile(dir+'/tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();await db.$disconnect();}
