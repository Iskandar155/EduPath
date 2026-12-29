// Live browser checks: use actual API + MySQL; never mutate student records.
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE?pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href:'playwright');
const {db, fixtureKey} = await fixtureDatabase();let browser;
try{
 const student=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(student);
 const token=await fixtureSession(db,student.id,fixtureKey),base='http://127.0.0.1:5275';
 browser=await chromium.launch({headless:true,channel:'msedge'});const page=await browser.newPage(),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('requestfailed',r=>console.error('Request failed:',new URL(r.url()).pathname,r.failure()?.errorText));
 await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await page.route('**/api/**',async route=>{assert.equal(route.request().method(),'GET');await route.continue();});
 const cases=[
  ['UiTM','PI007',['Dengkil','2 semesters'],['SPM']],
  ['UiTM','AC110',['Dungun','Machang','5 semesters'],['SPM','Other qualifications','Bahasa Inggeris']],
  ['UiTM','CS264',['Kuala Terengganu','7 semesters'],[]],
  ['UPSI','UA4481001',[],['SPM']],
  ['UPSI','UA6311001',['7 semesters'],['STPM','Matriculation','Foundation','DIPLOMA','3']],
  ['UPSI','UA6145002',['8 semesters'],['STPM','STAM','Jayyid Jiddan','ujian khas']],
  ['UTHM','Diploma Kejuruteraan Awam',['Pagoh'],['SPM']],
  ['UTHM','UB6345004',['Parit Raja'],['STPM','DIPLOMA','STAM']],
  ['UTHM','UB6521001',['Parit Raja'],['STPM']],
  ['UTHM','UB6481004',['Parit Raja'],['STPM']],
  ['UTM','Foundation',[],['SPM']],
  ['UTM','Diploma in Civil Engineering',['2.5 Years'],['SPM']],
  ['UTM','UT6526003',['8 semesters'],['STPM','Matriculation','Foundation','DIPLOMA']]
 ];
 await fs.mkdir('docs/coordinated-catalogue/ui',{recursive:true});
 for(const width of [360,768,1440])for(const [provider,search,facts,requirements] of cases){
  console.log('Checking',width,provider,search);
  await page.setViewportSize({width,height:1100});await page.goto(base+'/student/universities?code='+provider);
  await page.getByRole('button',{name:'Programmes and Entry Requirements',exact:true}).click();
  const [response]=await Promise.all([page.waitForResponse(r=>r.url().includes('/api/courses?')&&new URL(r.url()).searchParams.get('search')===search&&r.status()===200),page.getByLabel('Search course name or code',{exact:true}).fill(search)]);
  const data=await response.json(),expected=data.courses[0];assert.ok(expected);
  const card=page.locator('[data-offering-id="'+expected.id+'"]').first();await card.waitFor();
  for(const value of facts)assert.ok((await card.innerText()).includes(value),provider+'/'+search+' missing '+value);
  const details=card.locator('[data-programme-field=requirements]');await details.locator(':scope > summary').click();
  for(const summary of await details.locator('details > summary').all())if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();
  for(const value of requirements)assert.ok((await details.innerText()).includes(value),provider+'/'+search+' missing '+value);
  assert.equal(await card.locator('[data-programme-field]').count(),4);
  const referenceGroups=expected.requirements.length?[expected.requirements]:(expected.relatedOfferings||[]).filter(r=>r.requirements.length).map(r=>r.requirements);
  assert.deepEqual(await card.locator('[data-qualification-route]').evaluateAll(es=>es.map(e=>e.dataset.qualificationRoute)),referenceGroups.flatMap(rs=>[...new Set(rs.map(r=>r.qualificationRoute))]));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.doesNotMatch(await card.innerText(),/PENDING_REVIEW|PENDING_VERIFICATION|All conditions \(AND\)|Any one \(OR\)|Continuation SHA256/);
  if(width===360&&['AC110','UA6311001','UB6521001','UT6526003'].includes(search)){
   await card.screenshot({path:'docs/coordinated-catalogue/ui/'+search+'-360.png'});
   for(const summary of await details.locator('details > summary').all())if(await summary.evaluate(e=>e.parentElement.open))await summary.evaluate(e=>{e.parentElement.open=false;});
   await card.scrollIntoViewIfNeeded();await page.screenshot({path:'docs/coordinated-catalogue/ui/'+search+'-360-viewport.png'});
  }
  checks.push({provider,search,width,offeringId:expected.id,routes:requirements.length?'visible':'none expected; unavailable shown',campusAvailable:Boolean(expected.facts.campus||expected.campuses.length),durationAvailable:Boolean(expected.facts.duration),requirementRows:expected.requirements.length});
 }
 // The real saved roadmap is also checked; no synthetic recommendation is saved.
 await page.goto(base+'/student/roadmap');await page.getByRole('heading').first().waitFor();await page.waitForLoadState('networkidle');
 const cards=page.locator('.student-programme-card');const roadmap=[];
 for(const card of await cards.all()){
  const id=await card.getAttribute('data-offering-id');if(!id)continue;
  const response=await page.request.get(base+'/api/courses/'+id+'?view=planning',{headers:{Authorization:'Bearer '+token}});assert.equal(response.status(),200);const {course}=await response.json();
  assert.equal(await card.locator('h3').textContent(),course.programme.name);assert.equal(await card.locator('[data-programme-field]').count(),4);roadmap.push({offeringId:id,nameMatchesLiveApi:true});
 }
 assert.deepEqual(errors,[]);
 const report={passed:true,databaseWrites:0,checks,liveRoadmapCards:roadmap,roadmapNote:roadmap.length?'Existing saved roadmap read without changing recommendation history.':'Current saved roadmap has no programme cards; shared component fixture tests cover this state separately.',errors};
 await fs.writeFile('docs/coordinated-catalogue/browser-verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,checks:checks.length,liveRoadmapCards:roadmap.length,errors}));
}finally{await browser?.close();await db.$disconnect();}
