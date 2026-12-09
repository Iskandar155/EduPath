// Real React UI with synthetic API fixtures. No database access or write requests.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {comparisonFixture} from '../tests/fixtures/compareRoadmaps.js';
const data=comparisonFixture(),original=JSON.stringify(data),dir='docs/compare-roadmaps',checks=[],errors=[],requests=[];
let browser,empty=false,updated=false;
try{
 await mkdir(dir,{recursive:true});const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({reducedMotion:'reduce'});
 await context.addInitScript(()=>{sessionStorage.setItem('edupath-token','comparison-fixture');if(!localStorage.getItem('edupath-assessment-language'))localStorage.setItem('edupath-assessment-language','en');});
 await context.route('**/api/**',route=>{const r=route.request(),p=new URL(r.url()).pathname;requests.push(p);assert.ok(r.method()==='GET'||r.method()==='POST'&&p==='/api/student/roadmaps/explore');
  if(p==='/api/auth/me')return route.fulfill({json:{user:{id:999999,name:'Comparison Test Student',role:'STUDENT',status:'ACTIVE'}}});
  if(p==='/api/student/roadmaps')return route.fulfill({json:{snapshots:[]}});
  if(['/api/student/roadmaps/current','/api/student/roadmaps/explore'].includes(p)){const fixture=structuredClone(data);fixture.careerAssessment={status:'NOT_COMPLETED'};if(updated){fixture.revision='fixture-2';fixture.academics[0].grade='A+';fixture.careerAssessment={status:'COMPLETED',ranking:[{category:'CREATIVE',rank:1,score:10}],skills:[]};}if(empty){for(const plan of [fixture.recommended,fixture.interest])for(const key of ['packages','postSpm','degrees','careers'])plan[key]=[];fixture.comparison={};}return route.fulfill({json:{roadmaps:fixture}});}
  throw Error('Unexpected API '+p);
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const root=page.locator('.roadmap-comparison');
 for(const language of ['en','bm'])for(const width of [360,768,1024,1440]){
  await page.setViewportSize({width,height:1000});await page.goto('http://edupath.test:8080/student/roadmap');await page.locator('.field-summary').waitFor();await page.locator('.career-header .career-language').getByRole('button',{name:language.toUpperCase(),exact:true}).click();await page.getByRole('button',{name:language==='en'?'Compare Roadmaps':'Bandingkan Roadmap',exact:true}).click();await root.waitFor();
  assert.equal(await root.locator(':scope>section').count(),3);assert.equal(await root.locator('select').count(),2);assert.equal(await root.locator('.compare-stage').count(),12);assert.equal(await root.locator('.compare-stage[open]').count(),0);assert.equal(await page.locator('.field-summary').count(),0);assert.equal(await root.locator('.compare-full-requirements[open]').count(),0);
  const lanes=root.locator('[data-compare-lane]');if(width>800){const a=await lanes.nth(0).boundingBox(),b=await lanes.nth(1).boundingBox();assert.ok(b.x>=a.x+a.width);assert.ok(Math.abs(a.y-b.y)<2);}else{assert.equal(await lanes.nth(0).isVisible(),true);assert.equal(await lanes.nth(1).isVisible(),false);await root.locator('.compare-mobile-switch button').nth(1).click();assert.equal(await lanes.nth(0).isVisible(),false);assert.equal(await lanes.nth(1).isVisible(),true);await root.locator('.compare-mobile-switch button').first().click();}
  assert.equal(await root.locator('[data-guidance-mode]').count(),2);assert.equal(await root.locator('.pathway-guidance-list').count(),14);assert.equal(await root.locator('.compare-personal-guidance').count(),1);assert.equal(await root.locator('.guidance-explore[open]').count(),0);
  assert.doesNotMatch(await root.locator('[data-comparison-summary]').textContent(),/Decision Tree|algorithm|classification|recommendation engine|pokok keputusan/i);
  for(const more of await root.locator('.guidance-explore').all()){await more.locator(':scope>summary').focus();await more.locator(':scope>summary').press('Enter');assert.equal(await more.locator('.pathway-guidance-list').count(),3);assert.ok(await more.locator('.pathway-guidance-list').last().isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await more.locator(':scope>summary').press('Space');}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await root.screenshot({path:`${dir}/${language}-${width}.png`});
  for(const [i,mode] of ['RECOMMENDED','INTEREST'].entries()){
   if(width<=800)await root.locator('.compare-mobile-switch button').nth(i).click();const lane=root.locator(`[data-compare-lane=${mode}]`);
   for(const layer of ['start','packages','spm','postSpm','degrees','careers']){const stage=lane.locator(`[data-layer=${layer}]`);await stage.locator(':scope>summary').focus();await stage.locator(':scope>summary').press('Enter');await stage.locator('.compare-stage-content').waitFor();if(['packages','postSpm','degrees','careers'].includes(layer))assert.equal(await stage.locator('[data-option]').count(),3);await stage.locator(':scope>summary').press('Space');await stage.locator('.compare-stage-content').waitFor({state:'detached'});}
  }
  checks.push({language,width,threeSections:true,twoSelectors:true,stagesCollapsed:true,desktopColumnsOrMobileSwitch:true,keyboardDisclosure:true,allThreeOptionsPreserved:true,noOverflow:true});
 }
 await page.locator('.career-header .career-language').getByRole('button',{name:'EN',exact:true}).click();await page.setViewportSize({width:1440,height:1000});
 const selects=root.locator('.spm-comparison-selectors select');assert.equal(await selects.nth(0).inputValue(),'110');
 const row=()=>root.locator('tbody tr').filter({has:page.getByRole('rowheader',{name:'Mathematics',exact:true})});assert.match(await row().locator('td').first().innerText(),/^B/);
 await selects.nth(0).selectOption('111');assert.match(await row().locator('td').first().innerText(),/^C/);assert.match(await root.locator('[data-guidance-mode=RECOMMENDED] .guidance-programme').innerText(),/ENGINEERING 2/);await selects.nth(0).selectOption('110');
 await root.locator('.spm-show-all').click();assert.equal(await root.locator('tbody tr').count(),7);assert.match(await root.locator('tbody').innerText(),/OR \(choose one\)/);assert.match(await root.locator('tbody').innerText(),/choose at least 2/);
 const full=root.locator('.compare-full-requirements').first();await full.locator('summary').first().click();assert.ok(await full.locator('[data-rule-type=ANY]').isVisible());assert.ok(await full.locator('[data-rule-type=AT_LEAST]').isVisible());assert.match(await full.innerText(),/excluding: History/);await full.getByText('Additional notes and conditions',{exact:true}).click();assert.match(await full.innerText(),/Interview required/);
 await selects.nth(0).selectOption('112');const textOnly=root.locator('.compare-full-requirements').first();assert.equal(await textOnly.getAttribute('open'),null);await textOnly.locator('summary').first().click();assert.match(await textOnly.innerText(),/Recorded text-only alternative condition/);
 // Selection in a roadmap layer updates the same two programme selectors.
 const post=root.locator('[data-roadmap-mode=RECOMMENDED] [data-layer=postSpm]');await post.locator(':scope>summary').click();await post.locator('.journey-select').nth(1).click();assert.equal(await selects.nth(0).inputValue(),'111');
 await page.getByRole('button',{name:'Recommended Roadmap',exact:true}).click();assert.equal(await page.locator('[data-layer=spm] select').inputValue(),'111');assert.equal(await page.locator('.compare-stage').count(),0);await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).click();assert.equal(await root.locator('.compare-stage[open]').count(),0);
 checks.push({programmeSwitchExactGrades:true,allRowsAvailable:true,orAndAtLeastPreserved:true,fullConditionsAndTextOnlyAvailable:true,postSpmSelectionSynced:true,standaloneRoadmapUnchanged:true});
 assert.match(await root.locator('.compare-personal-guidance').innerText(),/Complete your Career Assessment/);
 updated=true;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>document.querySelector('[data-guidance-mode=RECOMMENDED]')?.textContent.includes('Mathematics (A+)'));assert.match(await root.locator('[data-guidance-mode=INTEREST]').innerText(),/Creative is among your strongest/);assert.equal(await root.isVisible(),true);
 checks.push({personalisedCards:true,programmeGuidanceUpdates:true,focusRefreshesAcademicAndAssessmentData:true});
 empty=true;await page.reload();await page.getByRole('button',{name:'Compare Roadmaps',exact:true}).click();await root.waitFor();assert.equal(await root.locator('select:disabled').count(),2);assert.equal(await root.locator('tbody').count(),0);assert.equal(await root.locator('.compare-summary-cards>article').count(),2);assert.deepEqual(errors,[]);assert.equal(JSON.stringify(data),original);
 await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,emptyState:true,noBrowserErrors:true,noDatabaseAccess:true,fixtureUnchanged:true},null,2));console.log(JSON.stringify({passed:true,checks,emptyState:true,noBrowserErrors:true,noDatabaseAccess:true}));
}finally{await browser?.close();}
