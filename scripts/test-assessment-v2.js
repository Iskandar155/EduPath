// Real Express/Prisma/MySQL and optional browser checks; every fixture is rolled back.
// Run with the development frontend running and EDUPATH_PLAYWRIGHT_MODULE set for UI checks.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import bcrypt from 'bcryptjs';
import {Prisma,PrismaClient} from '@prisma/client';
import {createApp} from '../server/index.js';
import {V2_VERSION,V2_QUESTIONS,V2_FIELDS} from '../shared/assessmentV2.js';
import {ASSESSMENT_VERSION,QUESTIONS} from '../shared/assessment.js';
import {questionnaire,scoreVersion} from '../server/assessmentVersions.js';
const prisma=new PrismaClient(),rollback=new Error('ROLLBACK_V2_FIXTURES'),secret=randomUUID()+randomUUID();
const password='V2-Rollback-Only-123!',basePath='/student/assessments';
const report={apiChecks:0,browserChecks:[],dataUnchanged:false,errors:[]};
let server,browser;
async function fingerprint(){
 const hash=createHash('sha256');
 for(const model of Prisma.dmmf.datamodel.models){const key=model.name[0].toLowerCase()+model.name.slice(1);hash.update(JSON.stringify(await prisma[key].findMany({orderBy:{[model.fields.find(field => field.isId).name]:'asc'}})));}
 return hash.digest('hex');
}
const allAnswers=values=>Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,values[V2_FIELDS.indexOf(q.field)]]));
const before=await fingerprint();
try{
 try{await prisma.$transaction(async tx=>{
  const db=new Proxy(tx,{get(target,key){if(key==='$transaction')return op=>typeof op==='function'?op(db):Promise.all(op);const value=target[key];return typeof value==='function'?value.bind(target):value;}});
  server=createApp(db,{jwtSecret:secret}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  async function request(route,{token,method='GET',body,expected=200}={}){
   const res=await fetch(base+route,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)});
   const data=await res.json();assert.equal(res.status,expected,`${method} ${route}: ${res.status} ${data.code||data.message||''}`);report.apiChecks++;return data;
  }
  const users=[];
  for(const role of ['STUDENT','STUDENT','ADMIN']){
   const user=await db.user.create({data:{name:'Assessment Rollback Test',email:`v2-${randomUUID()}@example.invalid`,password:await bcrypt.hash(password,4),role,...(role==='STUDENT'?{studentProfile:{create:{studentId:'V2'+randomUUID().replaceAll('-','').slice(0,24)}}}:{})}});
   const login=await request('/auth/login',{method:'POST',body:{email:user.email,password}});users.push({...login,user});
  }
  const [student,other,admin]=users,token=student.token;
  // Existing V1 completed history and active draft, only on temporary accounts.
  const oldAnswers=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options.find(o=>o.category==='TECHNOLOGY').id]]));
  const oldAnalysis={...scoreVersion(ASSESSMENT_VERSION,oldAnswers),questionnaireSnapshot:questionnaire(ASSESSMENT_VERSION)};
  const old=await db.assessmentAttempt.create({data:{userId:student.user.id,questionnaireVersion:ASSESSMENT_VERSION,answers:oldAnswers,analysis:oldAnalysis,completedAt:new Date(Date.now()-60000)}});
  const oldDraft=await db.assessmentAttempt.create({data:{userId:other.user.id,activeUserId:other.user.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{Q1:oldAnswers.Q1},position:1}});
  const retiredCopy={...oldDraft};
  const currentStarts=await Promise.all([1,2].map(()=>request(basePath,{token:other.token,method:'POST',body:{},expected:201})));
  assert.notEqual(currentStarts[0].attempt.id,oldDraft.id);assert.equal(currentStarts[0].attempt.id,currentStarts[1].attempt.id);
  assert.equal(currentStarts[0].attempt.questionnaireVersion,V2_VERSION);
  const retained=await db.assessmentAttempt.findUnique({where:{id:oldDraft.id}});
  assert.equal(retained.activeUserId,null);assert.deepEqual(retained.answers,retiredCopy.answers);assert.equal(retained.questionnaireVersion,retiredCopy.questionnaireVersion);assert.equal(retained.userId,retiredCopy.userId);
  assert.equal((await request(basePath,{token:other.token})).attempts.some(a=>a.id===oldDraft.id),false);
  for(const method of ['GET','PUT'])await request(basePath+'/'+oldDraft.id,{token:other.token,method,...(method==='PUT'?{body:{answers:oldAnswers,position:10,revision:0}}:{}),expected:410});
  await request(basePath+'/'+oldDraft.id+'/submit',{token:other.token,method:'POST',body:{revision:0},expected:410});
  await request('/student/career-assessment',{token,expected:410});
  await request('/student/career-assessment/1',{token,method:'PUT',body:{selections:['anything']},expected:410});
  await request('/student/recommendations/generate',{token,method:'POST',body:{},expected:409});
  const withoutCurrent=await request('/student/dashboard',{token});assert.equal(withoutCurrent.careerAssessment.status,'NOT_COMPLETED');assert.equal(withoutCurrent.statistics.assessmentComplete,false);
  await request(basePath,{expected:401});await request(basePath,{token:admin.token,expected:403});
  let data=await request(basePath,{token,method:'POST',body:{},expected:201}),url=basePath+'/'+data.attempt.id;
  assert.equal(data.attempt.questionnaireVersion,V2_VERSION);
  assert.equal((await request(basePath,{token,method:'POST',body:{},expected:201})).attempt.id,data.attempt.id);
  await request(url,{token:other.token,expected:404});await request(url+'/submit',{token:other.token,method:'POST',body:{revision:0},expected:404});
  await request(url+'/submit',{token,method:'POST',body:{revision:0},expected:422});
  for(const answers of [{V2_Q1:'5'},{V2_Q1:0},{V2_Q1:6},{V2_Q1:1.5},{V2_Q1:null},{Q1:['Q1_A']}])await request(url,{token,method:'PUT',body:{answers,position:0,revision:0},expected:422});
  await request(url,{token,method:'PUT',body:{answers:{},position:0,revision:0,userId:other.user.id},expected:422});
  data=await request(url,{token,method:'PUT',body:{answers:{V2_Q1:4},position:1,revision:0}});
  assert.equal((await request(url,{token})).attempt.answers.V2_Q1,4);
  await request(url,{token,method:'PUT',body:{answers:{},position:0,revision:0},expected:409});
  const answers=allAnswers([5,1,4,2,5]);
  for(const [i,q] of V2_QUESTIONS.entries())data=await request(url,{token,method:'PUT',body:{answers:{...data.attempt.answers,[q.id]:answers[q.id]},position:i+1,revision:data.attempt.revision}});
  const revision=data.attempt.revision;
  await request(url+'/submit',{token,method:'POST',body:{revision,scores:{COMPUTING:999}},expected:422});
  data=await request(url+'/submit',{token,method:'POST',body:{revision}});
  const {questionnaireSnapshot,...analysis}=data.attempt.analysis;
  assert.deepEqual(analysis,scoreVersion(V2_VERSION,answers));assert.deepEqual(questionnaireSnapshot,questionnaire(V2_VERSION));
  assert.equal(data.recommendations.length,0);assert.equal(analysis.primary,null);assert.deepEqual(analysis.primaryTies,['COMPUTING','ENGINEERING']);
  assert.deepEqual((await request(url+'/submit',{token,method:'POST',body:{revision}})).attempt.analysis,data.attempt.analysis);
  await request(url,{token,method:'PUT',body:{answers,position:0,revision:data.attempt.revision},expected:409});
  await request(url+'/recommendations',{token,method:'POST',body:{},expected:409});
  const newLogin=await request('/auth/login',{method:'POST',body:{email:student.user.email,password}});
  assert.deepEqual((await request(url,{token:newLogin.token})).attempt.answers,answers);
  const history=(await request(url+'/history',{token:newLogin.token})).historyResult;
  assert.equal(history.questions.length,15);assert.deepEqual(history.analysis,data.attempt.analysis);
  await request(url+'/history',{token:other.token,expected:404});
  const v1=(await request(basePath+'/'+old.id+'/history',{token})).historyResult;
  assert.equal(v1.questions.length,10);assert.equal(v1.questionnaireVersion,ASSESSMENT_VERSION);
  assert.deepEqual(await db.assessmentAttempt.findUnique({where:{id:old.id}}),old);
  assert.deepEqual((await db.assessmentAttempt.findUnique({where:{id:oldDraft.id}})).answers,oldDraft.answers);
  const academics=await db.subject.findMany({where:{code:{in:['MATH','SCI','BM']}}});assert.equal(academics.length,3);
  for(const s of academics)await db.academicResult.create({data:{userId:student.user.id,subjectId:s.id,grade:'A'}});
  const academicBefore=await db.academicResult.findMany({where:{userId:student.user.id}});
  const dashboard=await request('/student/dashboard',{token});assert.deepEqual(dashboard.careerAssessment.ranking,analysis.ranking);
  const roadmap=(await request('/student/roadmaps/explore',{token,method:'POST',body:{field:'COMPUTING'}})).roadmaps;
  assert.equal(roadmap.prediction.field,'ENGINEERING');assert.equal(roadmap.interest.field,'COMPUTING');assert.deepEqual(roadmap.careerAssessment.ranking,analysis.ranking);
  const retake=await request(basePath,{token,method:'POST',body:{},expected:201});assert.notEqual(retake.attempt.id,data.attempt.id);
  assert.deepEqual((await request(url+'/history',{token})).historyResult,history);
  assert.equal(v1.attemptNumber,1);assert.equal(history.attemptNumber,2);
  const list=await request(basePath,{token});assert.equal(list.attempts.filter(a=>a.completedAt).length,2);assert.equal(list.attempts.find(a=>a.id===retake.attempt.id).attemptNumber,null);
  const testReport=await db.report.create({data:{category:'Assessment',name:'Assessment Assessment Rollback Test',description:'Temporary V2 compatibility check',generatedBy:admin.user.id}});
  const preview=await request('/admin/reports/'+testReport.id+'/preview?language=en',{token:admin.token});
  assert.ok(preview.preview.sections.find(s=>s.id==='v2-interests').rows.some(r=>r[1]==='Computing'&&r[2]==='15'));
  if(process.env.EDUPATH_PLAYWRIGHT_MODULE){
   const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);
   browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000}});
   // The real frontend talks only to the rollback-only Express instance.
   await context.route('**/api/**',async route=>{
    const parsed=new URL(route.request().url()),response=await route.fetch({url:base+parsed.pathname.replace(/^\/api/,'')+parsed.search});await route.fulfill({response});
   });
   await context.addInitScript(({token})=>{sessionStorage.setItem('edupath-token',token);if(!localStorage.getItem('edupath-assessment-language'))localStorage.setItem('edupath-assessment-language','en');},{token});
   const page=await context.newPage(),runtime=[];page.on('pageerror',e=>runtime.push(e.message));
   const origin=process.env.EDUPATH_FRONTEND_URL||'http://localhost:5173';
   await mkdir('docs/single-assessment',{recursive:true});
   const noVersion=async()=>assert.doesNotMatch(await page.locator('body').innerText(),/\bV[12]\b|career-interest-(skills|five-fields)-v[12]|Complete V1|Continue Draft V1/i);
   await page.goto(origin+'/student/career-assessment');await page.getByRole('button',{name:'Continue Assessment',exact:true}).waitFor();await noVersion();
   assert.equal(await page.locator('.career-history-row').count(),2);assert.match((await page.locator('.career-history-row').allInnerTexts()).join(' '),/Assessment 1/);
   await page.getByRole('button',{name:'Continue Assessment',exact:true}).click();
   await page.locator('[data-v2-question="V2_Q1"]').waitFor();
   assert.equal(await page.getByRole('radio').count(),5);
   await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('alert').waitFor();assert.ok((await page.getByRole('alert').innerText()).includes('Answer this question'));
   const choose=async(value)=>{
    const radio=page.getByRole('radio').nth(value-1);if(await radio.isChecked())return;
    const [response]=await Promise.all([page.waitForResponse(r=>r.url().includes('/assessments/')&&r.request().method()==='PUT'),radio.click()]);
    assert.equal(response.status(),200);
    await page.waitForFunction(value=>{const radio=document.querySelector('input[type="radio"][value="'+value+'"]');return radio?.checked&&!radio.disabled;},value);
   };
   const next=async(i)=>{await page.getByRole('button',{name:i===14?'Review Answers':'Next',exact:true}).click();await page.locator(i===14?'.career-review':'[data-v2-question="V2_Q'+(i+2)+'"]').first().waitFor();};
   await choose(5);await next(0);await page.getByRole('button',{name:'Previous',exact:true}).click();await page.locator('[data-v2-question="V2_Q1"]').waitFor();assert.equal(await page.getByRole('radio').nth(4).isChecked(),true);
   await page.getByRole('button',{name:'Bahasa Melayu',exact:true}).click();await page.getByRole('heading',{name:V2_QUESTIONS[0].text.bm}).waitFor();await noVersion();
   await page.getByRole('button',{name:'English',exact:true}).click();
   for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`docs/single-assessment/question-${width}.png`,fullPage:true});
   }
   for(let i=0;i<15;i++){await page.locator('[data-v2-question="V2_Q'+(i+1)+'"]').waitFor();assert.equal(await page.locator('[data-v2-question]').count(),1);await choose([5,1,4,2,3][Math.floor(i/3)]);await next(i);}
   assert.equal(await page.locator('.career-review').count(),15);
   await page.getByRole('button',{name:'Submit Assessment',exact:true}).click();await page.getByRole('heading',{name:'Career Interest Results'}).waitFor();
   assert.equal(await page.locator('[data-interest-field]').count(),5);await noVersion();
   for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`docs/single-assessment/results-${width}.png`,fullPage:true});
   }
   await page.reload();await page.getByRole('heading',{name:'Career Interest Results'}).waitFor();assert.equal(await page.locator('[data-interest-field="COMPUTING"]').getByText('100% · 15/15').count(),1);
   await page.getByRole('link',{name:'Computing',exact:true}).click();await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'My Interest Roadmap',exact:true}).getAttribute('aria-pressed'),'true');
   await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).click();await page.locator('[data-comparison-summary]').waitFor();
   await noVersion();const summary=await page.locator('[data-comparison-summary]').innerText();assert.ok(summary.includes('100% (15/15)'));assert.ok(summary.includes('60% (9/15)'));
   for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`docs/single-assessment/compare-${width}.png`,fullPage:true});
   }
   await page.getByRole('button',{name:'BM',exact:true}).click();assert.ok((await page.locator('[data-comparison-summary]').innerText()).includes('Skor minat'));
   await page.getByRole('button',{name:'EN',exact:true}).click();
   await page.getByRole('button',{name:'Explore My Interest',exact:true}).click();await page.locator('[data-interest-v2-guidance]').waitFor();
   await page.locator('#roadmap-interest').selectOption('ACCOUNTING');await page.getByRole('button',{name:'Generate Interest Roadmap',exact:true}).click();
   await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).click();assert.ok((await page.locator('[data-comparison-summary]').innerText()).includes('40% (6/15)'));
   await page.goto(origin+'/student/dashboard');await page.locator('[data-dashboard-interest-v2]').waitFor();await noVersion();
   await page.goto(origin+'/student/career-assessment?attempt='+old.id+'&view=history');await page.getByText('Previous results — original answers and scores preserved.',{exact:true}).waitFor();await noVersion();
   assert.equal(await page.locator('[data-interest-field]').count(),0);
   // An obsolete active slot must not block the real Start button.
   const hidden=await db.assessmentAttempt.create({data:{userId:student.user.id,activeUserId:student.user.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{Q1:oldAnswers.Q1}}});
   await page.goto(origin+'/student/career-assessment?attempt='+hidden.id);
   await page.getByRole('button',{name:'Start Career Assessment',exact:true}).waitFor();await noVersion();assert.equal(await page.getByRole('checkbox').count(),0);
   for(const width of [360,1440]){await page.setViewportSize({width,height:900});await page.screenshot({path:`docs/single-assessment/start-${width}.png`,fullPage:true});}
   await page.getByRole('button',{name:'Bahasa Melayu',exact:true}).click();await page.getByRole('button',{name:'Mula Penilaian Kerjaya',exact:true}).waitFor();await noVersion();
   await page.getByRole('button',{name:'English',exact:true}).click();
   await page.getByRole('button',{name:'Start Career Assessment',exact:true}).click();await page.locator('[data-v2-question="V2_Q1"]').waitFor();await noVersion();
   const afterStart=await db.assessmentAttempt.findUnique({where:{id:hidden.id}});assert.equal(afterStart.activeUserId,null);assert.deepEqual(afterStart.answers,hidden.answers);
   assert.deepEqual(runtime,[]);
   report.browserChecks=['15 questions / five radio options','missing-answer validation','previous / next / review / submit','BM / English','database-backed refresh','five scores and ties (API)','original historical results preserved; no old question navigation','dashboard current result link','Explore Interest / Compare exact-field scores','360px / 768px / 1440px question, result and comparison layouts','no version labels in student UI','retired draft deep link safely returns to start','no JavaScript runtime errors'];
   await browser.close();browser=null;
  }
  assert.deepEqual(await db.academicResult.findMany({where:{userId:student.user.id}}),academicBefore);
  assert.equal(await db.recommendation.count({where:{userId:student.user.id}}),0);
  throw rollback;
 },{timeout:300000,maxWait:10000});}catch(e){if(e!==rollback)throw e;}
}catch(e){report.errors.push(e.message);process.exitCode=1;console.error(e.stack);}
finally{
 if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
 report.dataUnchanged=(await fingerprint())===before;
 if(!report.dataUnchanged){report.errors.push('Database fingerprint changed; investigate concurrent writes.');process.exitCode=1;}
 await prisma.$disconnect();await mkdir('docs/single-assessment',{recursive:true});
 await writeFile('docs/single-assessment/test-results.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}
