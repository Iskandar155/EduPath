// Browser uses real research forms with TEST-ONLY reviews in temporary storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startReviewServer} from './server.mjs';
test('local UI: explicit adoption/review, missing data, export, responsive and keyboard', {timeout:90000},async t=>{
 const storage=await mkdtemp(join(tmpdir(),'edupath-review-browser-TEST-')),app=await startReviewServer({storage,port:0});t.after(()=>app.close());
 const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');const browser=await chromium.launch({headless:true,channel:'msedge'});t.after(()=>browser.close());
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
 await page.goto(app.origin);await page.getByRole('button',{name:'Adopt Profile',exact:true}).waitFor();
 if(process.env.EDUPATH_REVIEW_SCREENSHOTS){await mkdir(process.env.EDUPATH_REVIEW_SCREENSHOTS,{recursive:true});await page.setViewportSize({width:1440,height:950});await page.screenshot({path:join(process.env.EDUPATH_REVIEW_SCREENSHOTS,'profiles-desktop.png'),fullPage:true});}
 assert.equal(app.service.state().adoptedProfiles,0);
 await page.locator('#researcher').fill('TEST-BROWSER');
 await page.getByLabel('Profile adoption rationale').fill('Automated test fixture only, not a genuine researcher adoption.');
 await page.getByLabel('I have reviewed these assumptions').check();await page.getByRole('button',{name:'Adopt Profile',exact:true}).click();
 await page.getByText('Adopted by TEST-BROWSER', {exact:false}).waitFor();
 await page.getByRole('button',{name:'2. Pair reviews',exact:true}).click();
 assert.equal(await page.getByLabel('Your label or deferral').inputValue(),'');
 await page.getByLabel('Your label or deferral').selectOption('DEVELOPING_FOUNDATION');
 await page.getByLabel('Academic strengths (one note per line)').fill('Test-only evidence note, not an educational judgement.');
 await page.getByLabel('Researcher rationale',{exact:true}).fill('Automated UI test, not a real review.');
 await page.getByLabel('I have reviewed this evidence').check();await page.getByRole('button',{name:'Submit Review',exact:true}).click();
 await page.getByText('Previously recorded: DEVELOPING_FOUNDATION', {exact:false}).waitFor();
 assert.equal(await page.getByLabel('Your label or deferral').inputValue(),'');
 await page.getByLabel('Student-course pair').selectOption('SYN-BUS-010__CP-167-1822');
 assert.match(await page.locator('main').innerText(),/Missing: MATH/);
 await page.getByLabel('Your label or deferral').selectOption('DEFERRED');await page.getByLabel('Researcher rationale',{exact:true}).fill('TEST ONLY: missing MATH prevents labelling.');
 await page.getByLabel('I have reviewed this evidence').check();await page.getByRole('button',{name:'Submit Review',exact:true}).click();
 await page.getByText('Previously recorded: DEFERRED', {exact:false}).waitFor();
 for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 if(process.env.EDUPATH_REVIEW_SCREENSHOTS){await page.setViewportSize({width:390,height:850});await page.screenshot({path:join(process.env.EDUPATH_REVIEW_SCREENSHOTS,'pair-mobile.png'),fullPage:true});}
 await page.getByRole('button',{name:'3. Validate & export',exact:true}).click();await page.getByLabel('New revision name').fill('review-browser-test');
 await page.getByRole('button',{name:'Export New Revision',exact:true}).click();await page.getByText('Last export (DRAFT)',{exact:false}).waitFor();assert.equal(app.service.state().lastExport.mode,'DRAFT');
 await page.getByRole('button',{name:'1. Course profiles',exact:true}).click();await page.locator('[name="MATH-emphasis"]').selectOption('SUPPORTING');
 await page.getByRole('button',{name:'Save profile changes',exact:true}).click();await page.locator('#adopt-profile fieldset:not([disabled])').waitFor();assert.equal(app.service.state().report.labelled,0);
 await page.locator('#researcher').focus();await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>document.activeElement.tagName==='BUTTON'));
 assert.deepEqual(errors,[]);assert.equal(app.service.state().bundle.pairs.find(p=>p.pairId==='SYN-BUS-010__CP-167-1822').decision.status,'NOT_REVIEWED');
});
