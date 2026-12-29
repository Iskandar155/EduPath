// Real Prisma + Express + browser CRUD inside one rolled-back transaction.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {Prisma} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {createApp} from '../server/index.js';
const {db} = await fixtureDatabase();
const secret=randomUUID(),rollback=new Error('ROLLBACK'),dir='docs/admin-requirements-2026-11-22';
let browser,server,checks=0;const browserChecks=[];
async function fingerprint(){const h=createHash('sha256');for(const m of Prisma.dmmf.datamodel.models)h.update(JSON.stringify(await db[m.name[0].toLowerCase()+m.name.slice(1)].findMany({orderBy:{[m.fields.find(field => field.isId).name]:'asc'}})));return h.digest('hex');}
try{
 const identity=await db.$queryRaw`SELECT @@datadir AS directory`;assert.match(identity[0].directory,/laragon/i);
 const before=await fingerprint();await fs.mkdir(dir+'/ui',{recursive:true});
 try{await db.$transaction(async tx=>{
  const client=new Proxy(tx,{get(target,key){if(key==='$transaction')return fn=>typeof fn==='function'?fn(client):Promise.all(fn);const v=target[key];return typeof v==='function'?v.bind(target):v;}});
  const admin=await tx.user.create({data:{name:'Requirement Test Admin',email:randomUUID()+'@example.invalid',password:'unused',role:'ADMIN'}}),student=await tx.user.create({data:{name:'Requirement Test Student',email:randomUUID()+'@example.invalid',password:'unused'}});
  const subjects=await tx.subject.findMany({where:{code:{in:['MATH','SCI','CS','BM']}}});await tx.academicResult.createMany({data:subjects.map(s=>({userId:student.id,subjectId:s.id,grade:'A'}))});
  const adminToken=await fixtureSession(tx,admin.id,secret),studentToken=await fixtureSession(tx,student.id,secret);
  server=createApp(client,{jwtSecret:secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
  async function req(path,{auth=adminToken,method='GET',body,status=200}={}){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},body:body?JSON.stringify(body):undefined});assert.equal(r.status,status,path+' '+method+' '+await r.clone().text().then(t=>r.status===status?'':t.slice(0,300)));checks++;return r.json();}
  await req('/admin/requirement-options',{auth:null,status:401});await req('/admin/requirement-options',{auth:studentToken,status:403});
  const initial=(await req('/student/roadmaps/current',{auth:studentToken})).roadmaps;
  const chosen=initial.recommended.postSpm.find(p=>!p.national)||initial.recommended.degrees[0];assert.ok(chosen);
  const offering=await tx.programmeOffering.findUniqueOrThrow({where:{id:chosen.id},include:{requirements:true,programme:{include:{provider:true}}}});
  const p=offering.programme,options=await req('/admin/requirement-options?provider='+p.provider.code+'&programmeId='+p.id);assert.ok(options.programmes.some(x=>x.id===p.id));assert.ok(options.offerings.some(x=>x.id===offering.id));
  await req('/admin/requirement-options?provider=INVALID&programmeId='+p.id,{status:422});
  const listing=await req('/admin/requirement-programmes?search='+encodeURIComponent(p.officialCode||p.name));assert.ok(listing.programmes.some(x=>x.id===p.id));
  const route=['OTHER','STAM','DIPLOMA','FOUNDATION','MATRICULATION','STPM','SPM'].find(route=>!offering.requirements.some(r=>r.qualificationRoute===route&&r.scope==='PROGRAMME_SPECIFIC'));assert.ok(route);
  const source=chosen.course.requirements[0].sourceUrl;
  const rules={type:'ALL',label:'Rollback test only',children:[{type:'GRADE',qualification:'SPM',subject:'Mathematics',minimum:'C'},{type:'ANY',label:'Alternative science subjects',children:[{type:'GRADE',qualification:'SPM',subject:'Physics',minimum:'B'},{type:'GRADE',qualification:'SPM',subject:'Chemistry',minimum:'C'}]},{type:'CGPA',qualification:'DIPLOMA',minimum:2.5},{type:'MUET',scale:'CEFR',minimum:3}]};
  const body={offeringId:offering.id,qualificationRoute:route,scope:'PROGRAMME_SPECIFIC',sourceUrl:source,officialText:'Rollback-only fixture. SPM Mathematics minimum grade C with programme-specific conditions.',rules,subjectGroups:[],minimumCGPA:null,muet:'',interview:'Interview if invited.',additional:['Original additional note.'],expectedVersion:null};
  await req('/admin/requirement-records',{method:'POST',body,auth:studentToken,status:403});
  await req('/admin/requirement-records',{method:'POST',body:{...body,sourceUrl:'https://example.com/fake'},status:422});
  await req('/admin/requirement-records',{method:'POST',body:{...body,rules:{type:'GRADE',qualification:'SPM',subject:'Math',minimum:'FAKE'}},status:422});
  await req('/admin/requirement-records',{method:'POST',body:{...body,officialText:''},status:422});
  let saved=(await req('/admin/requirement-records',{method:'POST',body,status:201})).requirement;assert.deepEqual(saved.conditions.rules,rules);assert.equal(saved.verificationStatus,'PENDING_VERIFICATION');
  await req('/admin/requirement-records',{method:'POST',body,status:409});
  const anotherScope=['GENERAL','SUBJECT_SELECTION'].find(scope=>!offering.requirements.some(r=>r.qualificationRoute===route&&r.scope===scope));
  if(anotherScope){await req('/admin/requirement-records',{method:'POST',body:{...body,scope:anotherScope},status:409});const distinct=(await req('/admin/requirement-records',{method:'POST',body:{...body,scope:anotherScope,additional:['Distinct legitimate additional condition.']},status:201})).requirement;await req('/admin/requirement-records/'+distinct.id,{method:'DELETE',body:{confirm:true,expectedVersion:distinct.version}});}assert.equal((await req('/admin/requirement-records/'+saved.id)).requirement.version,saved.version);
  const current=(await req('/courses/'+offering.id,{auth:studentToken})).course;assert.deepEqual(current.requirements.find(r=>r.id===saved.id).conditions.rules,rules);
  const roadmap=(await req('/student/roadmaps/current',{auth:studentToken})).roadmaps;assert.deepEqual(roadmap.prediction,initial.prediction);
  assert.ok([...roadmap.recommended.postSpm,...roadmap.recommended.degrees].find(c=>c.id===offering.id)?.course.requirements.some(r=>r.id===saved.id),'Roadmap reads newly saved reference');
  const editedRules=structuredClone(rules);editedRules.children[1].children[0].minimum='A-';const version=saved.version;
  saved=(await req('/admin/requirement-records/'+saved.id,{method:'PUT',body:{...body,rules:editedRules,expectedVersion:version}})).requirement;assert.deepEqual(saved.conditions.rules,editedRules);
  assert.deepEqual((await req('/courses/'+offering.id,{auth:studentToken})).course.requirements.find(r=>r.id===saved.id).conditions.rules,editedRules);
  const afterEdit=(await req('/student/roadmaps/current',{auth:studentToken})).roadmaps;assert.deepEqual([...afterEdit.recommended.postSpm,...afterEdit.recommended.degrees].find(c=>c.id===offering.id).course.requirements.find(r=>r.id===saved.id).conditions.rules,editedRules);
  await req('/admin/requirement-records/'+saved.id,{method:'PUT',body:{...body,expectedVersion:version},status:409});
  await req('/admin/requirement-records/'+saved.id,{method:'DELETE',body:{confirm:false,expectedVersion:saved.version},status:422});
  await req('/admin/requirement-records/'+saved.id,{method:'DELETE',body:{confirm:true,expectedVersion:version},status:409});
  await req('/admin/requirement-records/'+saved.id,{method:'DELETE',auth:studentToken,body:{confirm:true,expectedVersion:saved.version},status:403});
  const preserved=await tx.programmeEntryRequirement.findMany({where:{offeringId:offering.id,id:{not:saved.id}},orderBy:{id:'asc'}});assert.deepEqual(preserved,offering.requirements.sort((a,b)=>a.id-b.id));
  const imported=offering.requirements[0],ic=imported.conditions,original=(await req('/admin/requirement-records/'+imported.id)).requirement;
  const importedBody={offeringId:imported.offeringId,qualificationRoute:imported.qualificationRoute,scope:imported.scope,sourceUrl:imported.sourceUrl,officialText:ic.officialText,rules:ic.rules??null,subjectGroups:ic.subjectGroups||[],minimumCGPA:ic.minimumCGPA??null,muet:ic.muet||'',interview:'Rollback-only edited interview note.',additional:ic.additional||[],expectedVersion:original.version};
  const importedEdit=(await req('/admin/requirement-records/'+imported.id,{method:'PUT',body:importedBody})).requirement;
  assert.deepEqual(importedEdit.conditions.rules,ic.rules??null);assert.deepEqual(importedEdit.conditions.subjectGroups,ic.subjectGroups||[]);assert.deepEqual(importedEdit.conditions.additional,ic.additional||[]);assert.equal(importedEdit.conditions.officialText,ic.officialText);for(const key of ['sourceHash','sourceTitle','sourcePages'])assert.equal(importedEdit.conditions[key],ic[key]);
  await req('/admin/requirement-records/'+saved.id,{auth:studentToken,status:403});await req('/admin/requirement-programmes',{auth:studentToken,status:403});await req('/admin/requirement-records/'+saved.id,{auth:studentToken,method:'PUT',body:{...body,expectedVersion:saved.version},status:403});
  // Browser uses real HTTP routes bound to this transaction, not response mocks.
  if(process.env.EDUPATH_PLAYWRIGHT_MODULE){
   const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser runtime:',e.message);});
   await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},adminToken);
   await page.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:base+u.pathname.slice(4)+u.search});await route.fulfill({response});});
   await page.goto('http://127.0.0.1:5275/admin/entry-requirements');await page.getByRole('heading',{name:'Manage Entry Requirements',exact:true}).waitFor();
   await page.getByLabel('Search programme or code',{exact:true}).fill(p.officialCode||p.name);await page.locator('.requirement-programme').first().waitFor();
   await page.locator('.requirement-programme').filter({hasText:p.name}).first().locator(':scope > summary').click();
   const row=page.locator(`[data-requirement-row="${saved.id}"]`);await row.getByRole('button',{name:'View',exact:true}).click();await page.locator('dialog .requirements-full > summary').click();assert.ok((await page.locator('dialog').innerText()).includes('A-'));await page.getByRole('button',{name:'Close requirements',exact:true}).click();
   await row.getByRole('button',{name:'Edit',exact:true}).click();await page.getByLabel('Interview conditions',{exact:true}).fill('Updated interview note from browser.');
   await page.setViewportSize({width:360,height:1000});await page.locator('[data-editor-rule=ANY]').scrollIntoViewIfNeeded();assert.ok(await page.locator('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Nested form horizontal overflow');await page.screenshot({path:dir+'/ui/nested-form-mobile.png'});await page.setViewportSize({width:1440,height:1000});await page.getByRole('button',{name:'Save Requirement',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
   saved=(await req('/admin/requirement-records/'+saved.id)).requirement;assert.equal(saved.conditions.interview,'Updated interview note from browser.');assert.deepEqual(saved.conditions.rules,editedRules);
   await page.locator('.requirement-programme').filter({hasText:p.name}).first().locator(':scope > summary').click();await row.getByRole('button',{name:'Delete',exact:true}).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal((await req('/admin/requirement-records/'+saved.id)).requirement.id,saved.id);
   await row.getByRole('button',{name:'Delete',exact:true}).click();await page.getByRole('button',{name:'Yes, Delete Requirement',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});await req('/admin/requirement-records/'+saved.id,{status:404});assert.ok(!(await req('/courses/'+offering.id,{auth:studentToken})).course.requirements.some(r=>r.id===saved.id));
   await page.getByRole('button',{name:'Add Requirement',exact:true}).first().click();await page.locator('dialog').getByLabel('University / provider',{exact:true}).selectOption(p.provider.code);await page.getByLabel('Existing programme',{exact:true}).selectOption(String(p.id));await page.getByLabel('Offering (campus / mode / session)',{exact:true}).selectOption(String(offering.id));await page.getByLabel('Qualification route',{exact:true}).selectOption(route);
   await page.getByLabel('Official source URL',{exact:true}).fill(source);await page.getByLabel('Source requirement wording',{exact:true}).fill(body.officialText);
   await page.getByRole('button',{name:'+ Add condition group',exact:true}).click();await page.getByRole('button',{name:'+ Add condition',exact:true}).click();await page.getByLabel('Subject name',{exact:true}).fill('Mathematics');
   await page.getByRole('button',{name:'Save Requirement',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});const created=await tx.programmeEntryRequirement.findUniqueOrThrow({where:{offeringId_qualificationRoute_scope:{offeringId:offering.id,qualificationRoute:route,scope:'PROGRAMME_SPECIFIC'}}});assert.equal(created.conditions.rules.children[0].subject,'Mathematics');
   await page.reload();await page.getByRole('heading',{name:'Manage Entry Requirements',exact:true}).waitFor();await page.getByLabel('Search programme or code',{exact:true}).fill(p.officialCode||p.name);await page.locator('.requirement-programme').filter({hasText:p.name}).first().locator(':scope > summary').click();await page.locator(`[data-requirement-row="${created.id}"]`).waitFor();
   for(const width of [1440,768,360])for(const lang of ['en','bm']){await page.setViewportSize({width,height:1000});await page.getByRole('button',{name:lang==='en'?'EN':'BM',exact:true}).click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.equal(await page.locator('.requirement-advanced').getAttribute('open'),null);await page.screenshot({path:`${dir}/ui/list-${width}-${lang}.png`});
    await page.getByRole('button',{name:lang==='en'?'Add Requirement':'Tambah Syarat',exact:true}).first().click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:`${dir}/ui/form-${width}-${lang}.png`});await page.keyboard.press('Escape');browserChecks.push({width,lang,passed:true});}
   assert.deepEqual(errors,[]);await browser.close();browser=null;
  }else await req('/admin/requirement-records/'+saved.id,{method:'DELETE',body:{confirm:true,expectedVersion:saved.version}});
  const logs=await req('/admin/entry-requirements/'+offering.id+'/history');assert.ok(logs.history.some(l=>l.summary.action==='DELETE_REFERENCE'&&l.summary.before.id===saved.id));
  await new Promise(r=>server.close(r));server=null;throw rollback;
 },{timeout:300000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
 await db.$disconnect();await db.$connect();const after=await fingerprint();assert.equal(after,before);
 const report={passed:true,httpAssertions:checks,browserChecks,crud:'Create, read, edit, confirmed delete, cancel delete, reload persistence',studentCatalogueUpdated:true,roadmapUpdated:true,databaseBefore:before,databaseAfter:after,databaseUnchanged:true};await fs.writeFile(dir+'/tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(e){console.error(e.stack);process.exitCode=1;}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.$disconnect();}
