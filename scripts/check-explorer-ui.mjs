// Opt-in visual regression against the isolated dev pair only. Keep PNGs private.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {readIsolation,connectIsolation} from './phase4g-isolation.mjs';

const base='http://127.0.0.1:5275';
const config=readIsolation(process.env.EDUPATH_5C_ISOLATION);
assert.ok(config.ready && config.accounts.every(a=>a.email.endsWith('@example.invalid')));
const db=await connectIsolation(config);
await db.$disconnect();

const routes={
  student:'dashboard roadmap plan career-assessment academic-results universities favorites profile history reminders settings',
  admin:'dashboard students academic-information subject-packages pathways entry-requirements programmes universities catalogue reports settings',
  guest:'login register'
};
const issues=[];
const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,channel:'msedge'});

async function session(index){
  const {id,email,password}=config.accounts[index];
  const login=await fetch(base+'/api/auth/login',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
  assert.equal(login.status,200);
  const {token}=await login.json();
  assert.equal(Number(jwt.verify(token,config.jwtSecret).sub),id);
  return token;
}

async function inspect(page,key,width){
  const mobile=width<=390;
  await page.setViewportSize({width,height:mobile?840:960});
  await page.evaluate(bm=>{
    localStorage.setItem('edupath-assessment-language',bm?'bm':'en');
    window.dispatchEvent(new Event('edupath-language'));
    window.scrollTo(0,0);
  },width===360||width===768);
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(220); // settle responsive charts and drawer transitions
  const path='tmp/phase5n/after/'+key+'-'+width;
  await page.screenshot({path:path+'.png'});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  if(overflow>1)issues.push([key,width,overflow]);
  if(key.endsWith('-dashboard')){
    if(width>960){
      const toggle=page.locator('.rail-toggle');
      await toggle.click();
      assert.equal(await page.locator('.sidebar').isVisible(),false);
      await toggle.click();
    }else{
      await page.locator('.mobile-menu').click();
      await page.locator('.sidebar.open').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('.sidebar.open').waitFor({state:'detached'});
    }
  }
  if(key==='student-dashboard'){
    await page.locator('.rm-bell').click();
    await page.locator('.nt-panel').waitFor();
    await page.screenshot({path:path+'-bell.png'});
    await page.keyboard.press('Escape');
  }
  const editor={
    'admin-students':['.page-header .button','.record-editor'],
    'admin-programmes':['.page-header .button','.record-editor'],
    'student-academic-results':['.page-header .button','.modal'],
    'student-reminders':['.rm-tools .rm-primary','.rm-dialog']
  }[key];
  if(editor){
    await page.locator(editor[0]).click();
    const form=page.locator(editor[1]);
    await form.waitFor();
    assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1),key+' form overflow');
    await page.screenshot({path:path+'-form.png'});
    await page.keyboard.press('Escape');
    await form.waitFor({state:'hidden'});
  }
  if(key==='student-universities'){
    const tabs=page.locator('.university-details-tabs button');
    await tabs.nth(1).click();
    const course=page.locator('.programme-sheet .programme-disclosure').first();
    await course.click();
    await page.locator('.programme-expanded').first().waitFor();
    await page.waitForLoadState('networkidle');
    await course.evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.screenshot({path:path+'-course.png'});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await tabs.first().click();
  }
  if(key==='student-plan'){
    const stages=page.locator('.unified-plan .journey-stage');
    const jump=page.locator('.trail button');
    assert.equal(await jump.count(),5);
    await jump.nth(2).focus();
    await page.keyboard.press('Enter');
    assert.ok(await stages.nth(2).evaluate(el=>el===document.activeElement));
    if(width===1440){
      for(const index of [2,3]){
        const cards=await stages.nth(index).locator('.cp-card').evaluateAll(nodes=>
          nodes.map(el=>{const {top,height}=el.getBoundingClientRect();return [top,height];}));
        assert.equal(cards.length,3);
        assert.deepEqual(cards[0],cards[1]);
        assert.deepEqual(cards[0],cards[2]);
      }
    }
    await page.screenshot({path:path+'-options.png'});
    await stages.nth(2).locator('.ur-view').first().click();
    const dialog=page.locator('.ur-dialog');
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.screenshot({path:path+'-dialog.png'});
    await page.keyboard.press('Escape');
  }
}

try{
  for(const [role,pages] of Object.entries(routes)){
    const token=role==='guest'?null:await session(role==='admin'?2:0);
    const page=await browser.newPage({deviceScaleFactor:.5,reducedMotion:'reduce'});
    page.setDefaultTimeout(90000);
    page.on('pageerror',err=>issues.push([role,'page error',err.name]));
    page.on('console',e=>{if(e.type()==='error')issues.push([role,'console error']);});
    page.on('response',r=>{if(r.status()>=400)issues.push([role,r.status(),r.request().resourceType()]);});
    await page.addInitScript(value=>{
      if(value)sessionStorage.setItem('edupath-token',value);
      localStorage.setItem('edupath-assessment-language','en');
    },token);
    for(const route of pages.split(' ')){
      const key=role+'-'+route;
      console.log(key);
      const url=base+(role==='guest'?'':'/'+role)+'/'+(route==='plan'?'roadmap':route);
      await page.goto(url);
      await page.waitForSelector('main,.auth-page');
      await page.waitForLoadState('networkidle');
      assert.ok(page.url().startsWith(url));
      if(route==='plan'){
        await page.getByRole('link',{name:'Create Custom Roadmap'}).click();
        await page.getByLabel('Chosen field').selectOption('COMPUTING');
        await page.locator('.unified-plan .journey-stage').nth(4).waitFor();
      }
      for(const width of [1440,1024,768,390,360])await inspect(page,key,width);
    }
    await page.close();
  }
  assert.deepEqual(issues,[]);
  console.log('24 screens × 5 widths; no page overflow or browser errors.');
}finally{await browser.close();}
