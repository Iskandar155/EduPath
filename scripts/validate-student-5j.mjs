// Opt-in browser journey. Never use the application's default DATABASE_URL.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {isDeepStrictEqual} from 'node:util';
import jwt from 'jsonwebtoken';
import {readIsolation,connectIsolation} from './phase4g-isolation.mjs';
import {V2_QUESTIONS} from '../shared/assessmentV2.js';

const config=readIsolation(process.env.EDUPATH_5C_ISOLATION);
assert.ok(config.ready);
const base='http://127.0.0.1:5275';
const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
const db=await connectIsolation(config);
let browser;
try{
  const account=config.accounts[0];
  assert.ok(account.email.endsWith('@example.invalid'));
  const probe=await fetch(base+'/api/auth/login',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password})});
  assert.equal(probe.status,200);
  assert.equal(Number(jwt.verify((await probe.json()).token,config.jwtSecret).sub),account.id);
  browser=await chromium.launch({headless:true,channel:'msedge'});
  const page=await browser.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.name));
  page.on('console',m=>{if(m.type()==='error'||/unique.*key/i.test(m.text()))errors.push(m.type());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status());});
  await page.addInitScript(()=>localStorage.setItem('edupath-assessment-language','en'));
  const button=name=>page.getByRole('button',{name,exact:true});
  async function checkLayout(){
    for(const width of [390,768,1440]){
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
        'overflow at '+width+' on '+new URL(page.url()).pathname);
    }
  }
  const email='journey-'+randomUUID()+'@example.invalid';
  const password=randomBytes(18).toString('hex')+'Aa1!';
  for(const registering of [true,false]){
    await page.goto(base+(registering?'/register':'/login'));
    const values=registering?{name:'Synthetic Journey',email,password,confirmPassword:password,phone:'0000000000'}:{email,password};
    for(const [key,value] of Object.entries(values))await page.locator('input[name="'+key+'"]').fill(value);
    if(registering)await page.locator('[name=acceptedTerms]').check();
    await checkLayout();
    await page.locator('button.auth-submit').click();
    await page.waitForURL('**/student/dashboard');
    await checkLayout();
    if(registering)await page.evaluate(()=>sessionStorage.clear());
  }
  console.log('Registered and logged in');
  await page.goto(base+'/student/academic-results');
  for(const [subject,grade] of Object.entries({Mathematics:'A',Science:'A',English:'A','Bahasa Melayu':'B',History:'B'})){
    await button('Add Subject').first().click();
    const modal=page.locator('.academic-modal-body');
    await modal.locator('select').first().selectOption({label:subject});
    await modal.locator('select').last().selectOption(grade);
    await page.locator('.modal-actions button[type=submit]').click();
    await modal.waitFor({state:'hidden'});
  }
  await checkLayout();
  console.log('Saved five grades');
  await page.goto(base+'/student/career-assessment');
  await button('Start Career Assessment').click();
  for(const [index,q] of V2_QUESTIONS.entries()){
    const card=page.locator('[data-v2-question="'+q.id+'"]');
    const rating=q.field==='COMPUTING'?5:2;
    await card.locator('label').filter({has:page.locator('input[value="'+rating+'"]')}).click();
    await card.locator('.is-selected').waitFor();
    if(!index)await checkLayout();
    await button(index===14?'Review Answers':'Next').click();
  }
  await button('Submit Assessment').waitFor();
  assert.equal(await page.locator('.career-review').count(),15);
  await button('Submit Assessment').click();
  console.log('Submitted all questions');
  const initial=page.waitForResponse(r=>r.url().endsWith('/generate'));
  await page.getByRole('link',{name:'From Career Assessment'}).click();
  assert.equal((await (await initial).json()).snapshot.recommendationBasis,'DECISION_TREE');
  await page.locator('.unified-plan').waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0);
  const generation=page.waitForResponse(r=>r.url().endsWith('/generate'));
  await button('Generate Roadmap').click();
  const {snapshot:s}=await (await generation).json();
  assert.equal(s.selection.field,'COMPUTING');
  assert.equal(s.ranking.modelVersion,'catalogue-tree-v2');
  assert.equal(s.ranking.modelInvoked,true);
  assert.deepEqual(Object.fromEntries(s.academicEvidence.results.map(g=>[g.subjectCode,g.grade])),
    {MATH:'A',SCI:'A',BI:'A',BM:'B',HIST:'B'});
  await page.locator('[data-prediction]').first().waitFor();
  assert.equal(await page.locator('.unified-plan .journey-stage').count(),5);
  await checkLayout();
  await button('Save Roadmap').click();
  await page.getByRole('link',{name:/Saved · Open/}).click();
  await page.locator('.unified-plan').waitFor();
  const path=new URL(page.url()).pathname;
  await page.goto(base+'/student/history');
  await page.locator('.history-row a[href="'+path+'"]').click();
  await page.locator('.unified-plan').waitFor();
  await checkLayout();
  const saved=await db.recommendation.findUnique({where:{id:Number(path.split('/').pop())}});
  assert.ok(isDeepStrictEqual(saved.decisionTrace.unifiedRoadmap,s),'Stored plan differs from preview');
  for(const language of ['en','bm']){
    await page.locator('.cp-languages').getByText(language.toUpperCase(),{exact:true}).click();
    const ready=page.waitForEvent('download');
    const response=page.waitForResponse(r=>r.url().endsWith('/'+saved.id+'/download?lang='+language));
    await button('PDF').click();
    const [file,res]=await Promise.all([ready,response]);
    assert.equal(res.status(),200);
    assert.equal(file.suggestedFilename(),'EduPath-'+saved.id+'.pdf');
    const chunks=[];
    for await(const chunk of await file.createReadStream())chunks.push(chunk);
    const bytes=Buffer.concat(chunks);
    assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    assert.ok(bytes.equals(await res.body()));
  }
  assert.deepEqual(errors,[]);
  console.log('Computing, five stages, v2, Save, History and both PDF downloads OK');
}finally{
  await browser?.close();
  await db.$disconnect();
}
