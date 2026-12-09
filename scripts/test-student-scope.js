// Read-only production integration. No account/assessment/recommendation writes.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {PrismaClient} from '@prisma/client';
import jwt from 'jsonwebtoken';
import {ACTIVE_STUDENT_FIELDS,REVIEWED_PROGRAMME_SCOPE,programmeSubfield} from '../shared/studentScope.js';
import {generateRoadmaps} from '../server/roadmapEngine.js';
import {predictAcademicDirection} from '../server/academicTree.js';
import {roadmapAssessment} from '../server/roadmapAssessment.js';
const db=new PrismaClient(),base=process.env.EDUPATH_TEST_URL||'http://edupath.test:8080',dir='docs/engineering-scope/live',checks=[],errors=[];
let browser;
async function fingerprint(){const h=createHash('sha256');for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','university','degreeProgramme','programmeOffering','programmeEntryRequirement','recommendation','favorite','subjectPackage','educationPathway'])h.update(JSON.stringify(await db[model].findMany({orderBy:{id:'asc'}})));return h.digest('hex');}
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint();
 const student=await db.user.findFirstOrThrow({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}}),admin=await db.user.findFirstOrThrow({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}});
 const token=jwt.sign({sub:student.id},process.env.JWT_SECRET,{expiresIn:'30m'}),adminToken=jwt.sign({sub:admin.id},process.env.JWT_SECRET,{expiresIn:'30m'});
 async function api(path,body,auth=token,status=200){const r=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});assert.equal(r.status,status,path);return r.json();}
 const programmes=await db.degreeProgramme.findMany({include:{provider:true,university:true},orderBy:{id:'asc'}});
 const mapped=programmes.filter(p=>programmeSubfield(p));assert.equal(mapped.length,REVIEWED_PROGRAMME_SCOPE.length,'Reviewed mappings drifted: review identities before extending scope.');
 const excluded=programmes.filter(p=>!programmeSubfield(p)&&((p.categories||[]).some(c=>['TECHNOLOGY','BUSINESS'].includes(c))||/comput|account|perakaun|maklumat|komputer|perniagaan|sistem maklumat/i.test(p.name)));
 const current=(await api('/student/roadmaps/current')).roadmaps,grades=await db.academicResult.findMany({where:{userId:student.id},include:{subject:true},orderBy:{id:'asc'}});
 assert.deepEqual(current.prediction,predictAcademicDirection(grades));assert.equal(current.recommended.field,current.prediction.field==='ENGINEERING'?'ENGINEERING':null);if(!current.recommended.field)assert.equal(current.recommended.degrees.length,0);
 assert.deepEqual(current.careerAssessment,JSON.parse(JSON.stringify(await roadmapAssessment(db,student.id))));
 const audit=[],fourFieldBaseline=JSON.parse(await readFile('docs/student-scope/audit.json','utf8'));
 for(const field of ACTIVE_STUDENT_FIELDS){
  const data=(await api('/student/roadmaps/explore',{field})).roadmaps;
  assert.deepEqual(data.prediction,current.prediction);assert.equal(data.interest.field,field);assert.deepEqual(data.recommended,current.recommended);
  for(const layer of ['packages','postSpm','degrees','careers'])assert.ok(data.interest[layer].length<=3);
  for(const career of data.interest.careers)assert.ok(data.interest.degrees.some(o=>o.careers.includes(career.name)));
  for(const layer of ['postSpm','degrees']){assert.ok(data.interest[layer].length<=3);for(const o of data.interest[layer]){assert.equal(programmeSubfield(programmes.find(p=>p.id===o.programmeId)),field);for(const requirement of o.course.requirements){const stored=await db.programmeEntryRequirement.findUniqueOrThrow({where:{id:requirement.id}});assert.deepEqual(requirement.conditions,stored.conditions);}}}
  const all=[];let response;for(let page=1;!response||page<=response.pages;page++){response=await api('/courses?field='+field+'&page='+page);assert.deepEqual(response.facets.fields,ACTIVE_STUDENT_FIELDS);all.push(...response.courses);}
  assert.ok(all.every(c=>c.scopeField===field));assert.ok(all.every(c=>programmeSubfield(c.programme)===field));
  const previous=fourFieldBaseline.fields.find(f=>f.field===field);if(previous){assert.equal(new Set(all.map(c=>c.programmeId)).size,previous.visibleProgrammes);assert.deepEqual(data.interest.postSpm.map(o=>o.programmeId),previous.postSpm);assert.deepEqual(data.interest.degrees.map(o=>o.programmeId),previous.degrees);}
  if(field==='ENGINEERING'){assert.ok(data.interest.postSpm.length);assert.ok(data.interest.degrees.length);}
  const catalogue=await api('/catalogue?category='+field);assert.ok(catalogue.offerings.every(o=>programmeSubfield(o.programme)===field));
  audit.push({field,mappedProgrammes:mapped.filter(p=>programmeSubfield(p)===field).map(p=>({id:p.id,officialCode:p.officialCode,name:p.name,fieldOfStudy:p.fieldOfStudy,provider:p.provider?.code||p.university?.universityCode})),visibleProgrammes:new Set(all.map(c=>c.programmeId)).size,visibleOfferings:all.length,postSpm:data.interest.postSpm.map(o=>o.programmeId),degrees:data.interest.degrees.map(o=>o.programmeId)});
 }
 await api('/student/roadmaps/explore',{field:'HEALTH_SCIENCE'},token,422);
 const adminCourses=await api('/courses',null,adminToken),studentCourses=await api('/courses');assert.ok(adminCourses.total>studentCourses.total);
 const unsupported=adminCourses.courses.find(c=>!programmeSubfield(c.programme));assert.ok(unsupported);await api('/courses/'+unsupported.id,null,token,404);await api('/courses/'+unsupported.id,null,adminToken);
 const universities=(await api('/universities')).universities;assert.deepEqual(universities.map(u=>u.universityCode).sort(),['UPSI','UTHM','UTM','UiTM'].sort());for(const u of universities)assert.ok(u.programmes.every(p=>programmeSubfield(p)));
 const history=await db.recommendation.findMany({where:{userId:student.id}});for(const r of history){const result=await api('/student/recommendations/'+r.id);assert.deepEqual(result.recommendation.decisionTrace,r.decisionTrace);}
 const snapshotList=await api('/student/roadmaps');for(const s of snapshotList.snapshots){const response=await api('/student/roadmaps/'+s.id);assert.deepEqual(response.roadmaps,history.find(r=>r.id===s.id).decisionTrace.roadmapSnapshot);}
 checks.push({fiveFieldsApi:true,originalPredictionAndAssessmentUnchanged:true,previousFourFieldResultsUnchanged:true,careerNamesMatchSelectedProgrammes:true,requirementsExact:true,adminUnrestricted:true,historyUnchanged:true,historyRecords:history.length});
 const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({reducedMotion:'reduce'});
 await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await context.route('**/api/**',route=>{const req=route.request();if(req.method()==='GET'||req.method()==='POST'&&new URL(req.url()).pathname==='/api/student/roadmaps/explore')return route.continue();throw Error('Write blocked: '+req.method()+' '+new URL(req.url()).pathname);});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 for(const language of ['en','bm'])for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:1000});await page.goto(base+'/student/roadmap');await page.locator('[data-roadmap-mode=RECOMMENDED]').waitFor();await page.locator('.career-header .career-language').getByRole('button',{name:language.toUpperCase(),exact:true}).click();
  for(const field of ACTIVE_STUDENT_FIELDS){await page.getByRole('button',{name:language==='en'?'Explore My Interest':'Teroka Bidang Minat Saya',exact:true}).click();const dialog=page.getByRole('dialog');assert.deepEqual(await dialog.locator('select option').evaluateAll(options=>options.map(o=>o.value)),ACTIVE_STUDENT_FIELDS);await dialog.locator('select').selectOption(field);await dialog.getByRole('button',{name:language==='en'?'Generate Interest Roadmap':'Jana Roadmap Minat',exact:true}).click();await dialog.waitFor({state:'detached'});await page.locator('[data-roadmap-mode=INTEREST]').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.getByRole('button',{name:language==='en'?'Compare Roadmaps':'Bandingkan Roadmap',exact:true}).click();await page.locator('.roadmap-comparison').waitFor();assert.equal(await page.locator('[data-guidance-mode]').count(),2);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(field==='ACCOUNTING')await page.locator('.roadmap-comparison').screenshot({path:dir+`/engineering-v-accounting-${language}-${width}.png`});}
  await page.getByRole('button',{name:language==='en'?'Compare Roadmaps':'Bandingkan Roadmap',exact:true}).click();const compare=page.locator('.roadmap-comparison');await compare.waitFor();assert.equal(await compare.locator('[data-guidance-mode]').count(),2);assert.equal(await compare.locator('.compare-stage[open]').count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await compare.screenshot({path:dir+`/compare-${language}-${width}.png`});
  checks.push({language,width,fiveFieldSelector:true,interestNavigation:true,engineeringComparedWithAllFour:true,comparisonNoOverflow:true});
 }
 await page.goto(base+'/student/dashboard');await page.locator('.student-dashboard').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 for(const width of [360,1440]){
  await page.setViewportSize({width,height:1000});await page.goto(base+'/student/universities?code=UTM');await page.locator('.university-tabs').waitFor();
  // A new document starts in English via the test init script.
  await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();const catalogue=page.locator('.catalogue-module');await catalogue.waitFor();await catalogue.locator('.catalogue-extra-filters summary').click();
  const fieldSelect=catalogue.locator('.catalogue-extra-filters select').last();await page.waitForFunction(()=>Array.from(document.querySelectorAll('.catalogue-extra-filters select')).at(-1)?.options.length===6);
  assert.deepEqual(await fieldSelect.locator('option').evaluateAll(xs=>xs.map(o=>o.value)),['',...ACTIVE_STUDENT_FIELDS]);
  await fieldSelect.selectOption('ICT');await catalogue.getByText('No courses match these filters.',{exact:true}).waitFor();assert.equal(await catalogue.locator('[data-offering-id]').count(),0);
  await fieldSelect.selectOption('ENGINEERING');await catalogue.locator('[data-offering-id]').first().waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await catalogue.screenshot({path:dir+`/university-${width}.png`});
 }
 await page.goto(base+'/student/universities?code=UPSI');await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();const upsi=page.locator('.catalogue-module');await upsi.locator('.catalogue-extra-filters summary').click();await upsi.locator('.catalogue-extra-filters select').last().selectOption('ENGINEERING');await upsi.getByText('No courses match these filters.',{exact:true}).waitFor();
 checks.push({upsiEngineeringEmptyState:true,universityFieldFilters:true,unmappedDirectCourseRejected:true,adminDirectCoursePreserved:true,universityEmptyState:true,universityMobileDesktop:true});
 // Explicit choice for a broad Technology result: synthetic grades only, never stored.
 const syntheticGrades=['MATH','SCI','CS'].map((code,i)=>({id:i+1,grade:'A',subject:{id:i+1,code,name:code}}));
 const previewDb={academicResult:{findMany:async()=>syntheticGrades},subjectPackage:db.subjectPackage,programmeOffering:db.programmeOffering};
 await context.route('**/api/student/roadmaps/current',async route=>route.fulfill({json:{roadmaps:await generateRoadmaps(previewDb,student.id)}}));
 await context.route('**/api/student/roadmaps/explore',async route=>{const body=route.request().postDataJSON();await route.fulfill({json:{roadmaps:await generateRoadmaps(previewDb,student.id,body.field,body.academicField)}});});
 await page.goto(base+'/student/roadmap');await page.locator('.career-header .career-language').getByRole('button',{name:'EN',exact:true}).click();const academic=page.locator('[data-academic-subfield]');await academic.waitFor();assert.deepEqual(await academic.locator('option').evaluateAll(xs=>xs.map(o=>o.value)),['','COMPUTING','ICT']);await academic.selectOption('ICT');await page.waitForFunction(()=>document.querySelector('[data-roadmap-mode=RECOMMENDED] h2')?.textContent==='ICT');assert.match(await page.locator('[data-roadmap-mode=RECOMMENDED]').innerText(),/not a specific subfield prediction/);
 checks.push({broadAcademicChoiceWorks:true,syntheticGradesNeverWritten:true});
 assert.deepEqual(errors,[]);const after=await fingerprint();assert.equal(after,before,'Database changed during read-only verification');
 await writeFile(dir+'/audit.json',JSON.stringify({scopeVersion:current.scopeVersion,fields:audit,excluded:excluded.map(p=>({id:p.id,officialCode:p.officialCode,name:p.name,fieldOfStudy:p.fieldOfStudy,reason:'No reviewed unambiguous subfield mapping; preserved in database, excluded from new student lists.'})),checks,databaseUnchanged:true,passed:true},null,2));
 console.log(JSON.stringify({passed:true,fields:audit.map(({field,mappedProgrammes,visibleProgrammes,visibleOfferings,postSpm,degrees})=>({field,mapped:mappedProgrammes.length,visibleProgrammes,visibleOfferings,postSpm,degrees})),checks,databaseUnchanged:true}));
}finally{await browser?.close();await db.$disconnect();}
