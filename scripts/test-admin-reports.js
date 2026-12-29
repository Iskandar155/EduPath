// End-to-end report checks. Temporary report records live ONLY in a rolled-back transaction.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {createApp} from '../server/index.js';
import {REPORT_TYPES} from '../shared/reports.js';
import {buildReportModel} from '../server/reportData.js';
import {reportPdf} from '../server/reportExport.js';
const {db, fixtureKey} = await fixtureDatabase();
const dir='docs/admin-reports',checks=[],rollback=new Error('ROLLBACK_REPORT_TESTS');let server,browser;
const models=['user','studentProfile','academicResult','assessmentAttempt','recommendation','report','degreeProgramme','programmeOffering','programmeEntryRequirement'];
const fingerprint=async()=>{const h=createHash('sha256');for(const m of models)h.update(JSON.stringify(await db[m].findMany({orderBy:{id:'asc'}})));return h.digest('hex');};
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint();
 const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}}),student=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(admin&&student);
 const token=await fixtureSession(db,admin.id,fixtureKey),studentToken=await fixtureSession(db,student.id,fixtureKey);
 try{await db.$transaction(async tx=>{
  const facade=new Proxy(tx,{get:(target,key)=>key==='$transaction'?async fn=>fn(tx):target[key]});
  server=createApp(facade,{jwtSecret:fixtureKey}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  const request=(url,{method='GET',body,auth=token}={})=>fetch(base+'/api'+url,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const json=async(url,opts)=>{const r=await request(url,opts);assert.ok(r.ok,`${url}: ${r.status} ${await (r.ok?Promise.resolve(''):r.text())}`);return r.json();};
  const ids={},modelsByType={};
  for(const type of REPORT_TYPES){
   const result=await json('/admin/reports/generate',{method:'POST',body:{category:type.category,name:type.title[1],description:type.description[1]}});ids[type.id]=result.report.id;
   const preview=await json(`/admin/reports/${result.report.id}/preview?language=en`),m=preview.preview;modelsByType[type.id]=m;
   assert.equal(m.type,type.id);assert.ok(m.sections.every(s=>s.rows.every(r=>r.every(c=>typeof c==='string'))));assert.ok(!/"(?:password|email|icNumber|decisionTrace|answers|JWT_SECRET)"/.test(JSON.stringify(m)));
   const query='language=en&previewKey='+preview.previewKey;
   const pdf=await request(`/admin/reports/${result.report.id}/download?${query}`);assert.equal(pdf.status,200);const bytes=Buffer.from(await pdf.arrayBuffer());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
   if(type.id==='programmes'){await writeFile(dir+'/programmes-live-en.pdf',bytes);await writeFile(dir+'/programme-pdf-expected.json',JSON.stringify({columns:m.sections.find(s=>s.id==='programmes').columns,rows:m.sections.find(s=>s.id==='programmes').rows}));}
   const csv=await request(`/admin/reports/${result.report.id}/csv?${query}`);assert.equal(csv.status,200);assert.ok((await csv.text()).includes('Section'));assert.equal((await request(`/admin/reports/${result.report.id}/download?language=bm&previewKey=${preview.previewKey}`)).status,409);
   assert.equal((await json(`/admin/reports/${result.report.id}/preview?language=bm`)).preview.language,'bm');checks.push({category:type.category,preview:true,pdf:true,csv:true,bm:true});
  }
  assert.equal(modelsByType.students.metrics[0].value,await tx.user.count({where:{role:'STUDENT'}}));
  assert.equal(modelsByType.academics.metrics[2].value,await tx.academicResult.count({where:{user:{role:'STUDENT'}}}));
  assert.equal(modelsByType.assessment.metrics[1].value,await tx.assessmentAttempt.count({where:{completedAt:{not:null},user:{role:'STUDENT'}}}));
  assert.equal(modelsByType.recommendations.metrics[1].value,await tx.recommendation.count({where:{user:{role:'STUDENT'}}}));
  assert.equal(modelsByType.programmes.metrics[1].value,await tx.degreeProgramme.count());
  const inactive=(await json(`/admin/reports/${ids.students}/preview?status=INACTIVE`)).preview;assert.equal(inactive.metrics[0].value,await tx.user.count({where:{role:'STUDENT',status:'INACTIVE'}}));
  const empty=(await json(`/admin/reports/${ids.recommendations}/preview?from=1900-01-01&to=1900-01-02`)).preview;assert.equal(empty.metrics[1].value,0);assert.equal(empty.sections.find(s=>s.id==='recommendations').rows.length,0);
  const uni=(await json(`/admin/reports/${ids.programmes}/preview?university=UiTM`)).preview;assert.equal(uni.metrics[1].value,await tx.degreeProgramme.count({where:{university:{universityCode:'UiTM'}}}));
  for(const suffix of ['preview','download','csv']){assert.equal((await request(`/admin/reports/${ids.students}/${suffix}`,{auth:null})).status,401);assert.equal((await request(`/admin/reports/${ids.students}/${suffix}`,{auth:studentToken})).status,403);}
  assert.equal((await request('/admin/reports',{auth:studentToken})).status,403);assert.equal((await request('/admin/reports/generate',{method:'POST',auth:studentToken,body:{}})).status,403);assert.equal((await request(`/admin/reports/${ids.students}`,{method:'DELETE',auth:studentToken})).status,403);
  assert.equal((await request(`/admin/reports/${ids.students}/preview?from=2026-02-30`)).status,422);assert.equal((await request(`/admin/reports/${ids.programmes}/preview?status=ACTIVE`)).status,422);
  checks.push({databaseCountsExact:true,dateStatusUniversityFilters:true,adminAuthorization:true,privateFieldsExcluded:true,exportFilterMismatchRejected:true});
  const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext();
  await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  await context.route('**/api/**',async route=>{const req=route.request(),url=new URL(req.url());if(url.pathname.startsWith('/api/admin/reports')){const response=await fetch(base+url.pathname+url.search,{method:req.method(),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(req.postData()?{body:req.postData()}:{})});return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});}if(req.method()!=='GET')throw new Error('Unexpected database write');return route.continue();});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:5275/admin/reports');await page.locator('.report-history tbody button[title=View]').first().waitFor();
  for(const type of REPORT_TYPES){await page.locator(`[data-report-id="${ids[type.id]}"] button[title=View]`).click();await page.locator('.report-document').waitFor();assert.equal(await page.locator('.report-document .report-section').count(),modelsByType[type.id].sections.length);assert.equal(await page.locator('.report-document pre').count(),0);await page.keyboard.press('Escape');}
  checks.push({allNineCategoriesRenderedInBrowser:true});
  for(const language of ['en','bm'])for(const width of [360,768,1440]){
   await page.setViewportSize({width,height:900});await page.locator('.admin-language').getByRole('button',{name:language.toUpperCase(),exact:true}).click();
   const viewLabel=language==='en'?'View':'Lihat';await page.locator(`.report-history tbody button[title="${viewLabel}"]`).first().click();const dialog=page.getByRole('dialog');await dialog.locator('.report-document').waitFor();
   assert.equal(await dialog.locator('pre').count(),0);assert.ok(await dialog.locator('.report-data-table th').count()>0);assert.ok(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   await dialog.locator('.report-preview-body').evaluate(n=>n.scrollTop=n.scrollHeight);const bounds=await dialog.locator('.dialog-close').boundingBox();assert.ok(bounds.y>=0&&bounds.y+bounds.height<900);
   await dialog.locator('.report-preview-body').evaluate(n=>n.scrollTop=0);await dialog.screenshot({path:`${dir}/preview-${language}-${width}.png`,mask:[dialog.locator('.report-heading dl')]});
   await page.keyboard.press('Escape');assert.equal(await dialog.count(),0);assert.ok(await page.locator(`.report-history tbody button[title="${viewLabel}"]`).first().evaluate(n=>n===document.activeElement));
   checks.push({language,width,structuredPreview:true,closeVisible:true,focusRestored:true,noOverflow:true});
  }
  await page.locator('.admin-language').getByRole('button',{name:'EN',exact:true}).click();
  await page.getByLabel('Report type',{exact:true}).selectOption('recommendations');await page.getByLabel('From date',{exact:true}).fill('2026-11-24');await page.getByLabel('To date',{exact:true}).fill('2026-11-01');assert.equal(await page.getByRole('button',{name:'Generate Report',exact:true}).isEnabled(),false);await page.getByRole('button',{name:'Reset Filters',exact:true}).click();
  const beforeReports=await tx.report.count();await page.getByRole('button',{name:'Generate Report',exact:true}).click();await page.locator('.report-document').waitFor();assert.equal(await tx.report.count(),beforeReports+1);
  const pending=page.waitForEvent('download');await page.getByRole('dialog').getByRole('button',{name:'Download PDF',exact:true}).click();assert.equal(await (await pending).failure(),null);
  const csvPending=page.waitForEvent('download');await page.getByRole('dialog').getByRole('button',{name:'Download CSV',exact:true}).click();assert.equal(await (await csvPending).failure(),null);
  await page.keyboard.press('Escape');page.once('dialog',d=>d.dismiss());await page.locator('.report-history button[title=Delete]').first().click();assert.equal(await tx.report.count(),beforeReports+1);
  page.once('dialog',d=>d.accept());await page.locator('.report-history button[title=Delete]').first().click();await page.getByText('Report record deleted.',{exact:true}).waitFor();assert.equal(await tx.report.count(),beforeReports);assert.deepEqual(errors,[]);
  checks.push({realReportGenerateViewDeleteInRollback:true,pdfAndCsvBrowserDownloads:true,deleteCancel:true,invalidDateUi:true,noBrowserErrors:true});
  await browser.close();browser=null;await new Promise(r=>server.close(r));server=null;throw rollback;
 },{timeout:240000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await fingerprint(),before);
 // Synthetic names only in the layout stress fixture; never inserted into MySQL.
 const model=buildReportModel({id:0,category:'Recommendations',name:'Student Recommendation Summary',createdAt:'2026-11-24T00:00:00Z',user:{name:'Layout Test'}},{language:'en'},{students:[],recommendations:[]});
 model.sections=[{id:'long',title:'Synthetic layout stress test (not student records)',columns:['Student','Field','Subject package','Pathway','Degree programme'],rows:Array.from({length:50},(_,i)=>['Layout fixture '+(i+1),'Technology','STEM package','Foundation pathway','Bachelor of Software Engineering - '+('Programme layout text '.repeat(i===3?180:3))])}];
 await writeFile(dir+'/layout-stress-en.pdf',await reportPdf(model));await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,databaseUnchanged:true,temporaryReportsRolledBack:true},null,2));console.log(JSON.stringify({passed:true,checks:checks.length,databaseUnchanged:true,temporaryReportsRolledBack:true}));
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();}
