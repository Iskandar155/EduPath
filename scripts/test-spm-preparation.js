// Read-only MySQL/API/browser checks. Only the read-only interest-preview POST is allowed.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {PrismaClient} from '@prisma/client';
import jwt from 'jsonwebtoken';
import {spmPreparation,compareSpmTargets} from '../src/spmPreparation.js';
import {ROADMAP_FIELDS} from '../shared/roadmap.js';
import {roadmapAssessment} from '../server/roadmapAssessment.js';
const db=new PrismaClient(),base=process.env.EDUPATH_TEST_URL||'http://edupath.test:8080',dir='docs/spm-academic-targets',checks=[],errors=[],blocked=[];
let browser;
async function fingerprint(){const h=createHash('sha256');for(const model of ['user','studentProfile','academicResult','assessmentAttempt','university','degreeProgramme','programmeOffering','programmeEntryRequirement','recommendation'])h.update(JSON.stringify(await db[model].findMany({orderBy:{id:'asc'}})));return h.digest('hex');}
try{
 await mkdir(dir,{recursive:true});const before=await fingerprint(),user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);
 const token=jwt.sign({sub:user.id},process.env.JWT_SECRET,{expiresIn:'20m'});
 async function get(path,body){const r=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});assert.equal(r.status,200,path);return r.json();}
 const data=(await get('/student/roadmaps/current')).roadmaps,plan=data.recommended;assert.ok(plan.postSpm.length,'Live student needs Post-SPM recommendations');
 const storedAssessment=JSON.parse(JSON.stringify(await roadmapAssessment(db,user.id)));assert.deepEqual(data.careerAssessment,storedAssessment);checks.push({completedAssessmentMatchesOwnedDatabaseRecord:true,assessmentStatus:storedAssessment.status});
 let explored,interestField;const audit=[];
 for(const field of ROADMAP_FIELDS){const result=(await get('/student/roadmaps/explore',{field})).roadmaps;assert.deepEqual(result.prediction,data.prediction);assert.deepEqual(result.recommended,data.recommended);
  if(!explored&&field!==plan.field&&result.interest.postSpm.length){explored=result;interestField=field;}
  for(const option of result.interest.postSpm){const model=spmPreparation(result.interest,option.id,result.academics);assert.ok(result.interest.postSpm.length<=3);
   for(const r of model.requirements){const stored=await db.programmeEntryRequirement.findUniqueOrThrow({where:{id:r.id}});assert.equal(stored.offeringId,option.id);assert.equal(stored.qualificationRoute,'SPM');assert.deepEqual(r.conditions,stored.conditions);}
   audit.push({field,offeringId:option.id,programmeId:option.programmeId,requirements:model.requirements.map(r=>r.id),cards:model.allCards.length,subjects:model.totalSubjects});
  }
 }
 assert.ok(explored);checks.push({actualMySqlRequirementsMatched:true,interestFields:ROADMAP_FIELDS.length,readOnlyPreviewPreservesPrediction:true});
 const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext();
 await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await context.route('**/api/**',route=>{const req=route.request();if(req.method()==='GET'||req.method()==='POST'&&new URL(req.url()).pathname==='/api/student/roadmaps/explore')return route.continue();blocked.push(req.method());return route.abort();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/student/roadmap');
 const journey=mode=>page.locator(`[data-roadmap-mode="${mode}"]`),stage=mode=>journey(mode).locator('[data-layer=spm]');
 await stage('RECOMMENDED').waitFor();assert.equal(await stage('RECOMMENDED').locator('select').inputValue(),String(plan.postSpm[0].id));
 async function verifyCourse(mode,p,option,academics){const spm=stage(mode),m=spmPreparation(p,option.id,academics);await spm.locator('select').selectOption(String(option.id));
  assert.equal(await spm.locator('.spm-preparation').getAttribute('data-spm-selected'),String(option.id));assert.equal(await spm.locator('.spm-target-grid>.spm-target-card').count(),m.cards.length);
  assert.equal(await spm.locator('select option').count(),Math.min(3,p.postSpm.length));
  const actual=await spm.locator('.spm-future-grade strong').allTextContents(),expected=m.cards.flatMap(c=>c.kind==='subject'?[c.grade??'Not stated']:c.kind==='group'?c.subjects.slice(0,5).map(s=>s.grade??'Not stated'):[]);assert.deepEqual(actual,expected);
  if(await spm.locator('.spm-details-toggle').getAttribute('aria-expanded')==='false')await spm.locator('.spm-details-toggle').click();
  assert.equal(await spm.locator('[data-requirement-id]').count(),m.requirements.length);for(const r of m.requirements)await spm.locator(`[data-requirement-id="${r.id}"]`).waitFor();
  assert.equal(await spm.locator('[data-spm-route]').getAttribute('data-spm-route'),'SPM');await spm.locator('.spm-details-toggle').click();
 }
 for(const option of plan.postSpm)await verifyCourse('RECOMMENDED',plan,option,data.academics);
 for(const kind of ['package','degree'])if(await journey('RECOMMENDED').locator(`[data-option=${kind}] .journey-select`).count()){const selected=await stage('RECOMMENDED').locator('select').inputValue();await journey('RECOMMENDED').locator(`[data-option=${kind}] .journey-select`).first().click();assert.equal(await stage('RECOMMENDED').locator('select').inputValue(),selected);}
 checks.push({liveCourseSelector:true,exactSubjectGradeCards:true,fullSelectedSpmRequirementsAccessible:true});
 for(const language of ['en','bm'])for(const width of [360,768,1440]){
  await page.locator('.career-language button').getByText(language.toUpperCase(),{exact:true}).click();await page.setViewportSize({width,height:1000});const spm=stage('RECOMMENDED');
  await spm.getByRole('heading',{name:language==='en'?'SPM Academic Targets':'Sasaran Akademik SPM',exact:true}).waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await spm.screenshot({path:`${dir}/spm-${language}-${width}.png`});
  await spm.locator('.spm-details-toggle').click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await spm.locator('.spm-details-toggle').click();checks.push({language,width,noOverflow:true,spmStageRetained:true});
 }
 await page.locator('.career-language button').getByText('EN',{exact:true}).click();await page.getByRole('button',{name:'Explore My Interest',exact:true}).click();await page.getByRole('dialog').locator('select').selectOption(interestField);await page.getByRole('button',{name:'Generate Interest Roadmap',exact:true}).click();await stage('INTEREST').waitFor();
 for(const option of explored.interest.postSpm)await verifyCourse('INTEREST',explored.interest,option,explored.academics);
 const interestId=explored.interest.postSpm.at(-1).id;await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).click();await page.locator('.spm-comparison').waitFor();
 const recommendedId=plan.postSpm[0].id;
 const comparison=page.locator('.spm-comparison'),selectors=comparison.locator('.spm-comparison-selectors').first().locator('select');
 assert.equal(await selectors.nth(1).inputValue(),String(interestId));assert.equal(await page.locator('.roadmap-comparison select').count(),2);
 await selectors.nth(0).selectOption(String(recommendedId));await selectors.nth(1).selectOption(String(interestId));
 const rows=compareSpmTargets(spmPreparation(plan,recommendedId),spmPreparation(explored.interest,interestId));assert.equal(await comparison.locator('tbody tr').count(),Math.min(5,rows.length));
 assert.equal(await selectors.nth(0).inputValue(),String(recommendedId));assert.equal(await selectors.nth(1).inputValue(),String(interestId));
 await page.getByRole('button',{name:'Recommended Roadmap',exact:true}).click();assert.equal(await stage('RECOMMENDED').locator('select').inputValue(),String(recommendedId));
 await page.getByRole('button',{name:'My Interest Roadmap',exact:true}).click();assert.equal(await stage('INTEREST').locator('select').inputValue(),String(interestId));
 await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).click();assert.equal(await page.locator('.compare-stage[open]').count(),0);
 for(const [index,row] of rows.slice(0,5).entries())assert.ok((await comparison.locator('tbody tr').nth(index).getByRole('rowheader').textContent()).startsWith(row.subject));
 for(const language of ['en','bm'])for(const width of [360,768,1440]){await page.locator('.career-language button').getByText(language.toUpperCase(),{exact:true}).click();await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await comparison.screenshot({path:`${dir}/comparison-${language}-${width}.png`});}
 checks.push({interestOwnTargets:true,comparisonPerCourse:true,selectionsSynchronized:true,comparisonResponsiveBilingual:true});
 const saved=(await get('/student/roadmaps')).snapshots[0];
 if(saved){const snapshot=(await get('/student/roadmaps/'+saved.id)).roadmaps,record=await db.recommendation.findUniqueOrThrow({where:{id:saved.id}});assert.deepEqual(snapshot,record.decisionTrace.roadmapSnapshot);await page.locator('.career-language button').getByText('EN',{exact:true}).click();await page.goto(base+'/student/roadmap?plan='+saved.id);await stage('RECOMMENDED').waitFor();assert.match(await stage('RECOMMENDED').innerText(),/Saved snapshot reference/);if(snapshot.recommended.postSpm.length)await verifyCourse('RECOMMENDED',snapshot.recommended,snapshot.recommended.postSpm[0],snapshot.academics);checks.push({savedSnapshotPreservedAndRendered:true});}
 else{await page.route('**/api/student/roadmaps/99999999',route=>route.fulfill({json:{roadmaps:data,recommendationNeedsRegeneration:false}}));await page.locator('.career-language button').getByText('EN',{exact:true}).click();await page.goto(base+'/student/roadmap?plan=99999999');await stage('RECOMMENDED').waitFor();assert.match(await stage('RECOMMENDED').innerText(),/Saved snapshot reference/);await verifyCourse('RECOMMENDED',plan,plan.postSpm[0],data.academics);checks.push({savedSnapshotUiFixturePassed:true,realSavedSnapshotTest:'Not available for this student; no snapshot was created'});}
 // UI-only synthetic fixtures cover rare combinations without inserting database records.
 const fixture=structuredClone(explored),g=(subject,minimum='C')=>({type:'GRADE',qualification:'SPM',subject,minimum});
 const synthetic=(id,rules)=>({id,programmeId:id,name:'UI test programme '+id,provider:'UTM',level:'DIPLOMA',course:{id,programme:{name:'UI test programme '+id},facts:{},requirements:[{id,offeringId:id,qualificationRoute:'SPM',scope:'PROGRAMME_SPECIFIC',conditions:{rules}}]}});
 fixture.recommended.postSpm=[synthetic(99001,{type:'ALL',children:[...Array.from({length:7},(_,i)=>g('Test subject '+i,i===0?'Credit':i===1?'Pass':'C')),{type:'ANY',children:Array.from({length:7},(_,i)=>g('Alternative '+i))},{type:'AT_LEAST',count:3,children:[g('One'),g('Two'),g('Three'),g('Four')]}]}),synthetic(99002,g('Different course','B'))];fixture.revision='ui-test-only';
 await page.route('**/api/student/roadmaps/current',route=>route.fulfill({json:{roadmaps:fixture}}));await page.goto(base+'/student/roadmap');const spm=stage('RECOMMENDED');await spm.waitFor();
 assert.equal(await spm.locator('.spm-target-card').count(),5);await spm.locator('.spm-preparation>.spm-show-all').click();assert.equal(await spm.locator('.spm-target-card').count(),9);const group=spm.locator('.spm-group').first();assert.equal(await group.locator('li').count(),5);await group.locator('button').click();assert.equal(await group.locator('li').count(),7);assert.match(await spm.innerText(),/at least 3/);assert.match(await spm.innerText(),/Credit/);assert.match(await spm.innerText(),/Pass/);
 await spm.locator('select').selectOption('99002');assert.equal(await spm.locator('.spm-target-card').count(),1);assert.equal(await spm.locator('.spm-future-grade strong').textContent(),'B');checks.push({syntheticUiOnly:true,showAllTargetsAndGroupMembers:true,exactCreditPass:true,atLeastCountPreserved:true});
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);assert.equal(await fingerprint(),before);
 await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,audit,errors,databaseWrites:0,databaseUnchanged:true},null,2));console.log(JSON.stringify({passed:true,checks,offeringAudits:audit.length,databaseUnchanged:true}));
}finally{await browser?.close();await db.$disconnect();}
