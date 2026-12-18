// Requires a dedicated disposable database and a dev server using that marker.
// Refuse writes unless the random fixture login and marker-specific JWT match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname,join } from 'node:path';
import jwt from 'jsonwebtoken';
import { readIsolation,connectIsolation } from '../../scripts/phase4g-isolation.mjs';

const marker=process.env.EDUPATH_5C_ISOLATION;
test('unified: isolated local dev, authenticated save, retry, read, history, PDF and ownership',
  {skip:!marker,timeout:150000},async t=>{
  const config=readIsolation(marker);
  assert.ok(config.ready);
  const db=await connectIsolation(config);
  t.after(()=>db.$disconnect());
  const base=process.env.EDUPATH_ISOLATED_PORTS==='true'?'http://127.0.0.1:5275':'http://127.0.0.1:5173';
  const tokens=[];
  for(const {id,email,password} of config.accounts.slice(0,2)){
    assert.ok(email.endsWith('@example.invalid'));
    const response=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    assert.equal(response.status,200);
    const {token}=await response.json();
    assert.equal(Number(jwt.verify(token,config.jwtSecret).sub),id);
    tokens.push(token);
  }
  const call=(path,body,i=0)=>fetch(base+'/api/student/'+path,{
    headers:{Authorization:'Bearer '+tokens[i],'Content-Type':'application/json'},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})
  });
  const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({headless:true,channel:'msedge'});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(token=>{
    sessionStorage.setItem('edupath-token',token);
    localStorage.setItem('edupath-assessment-language','en');
  },tokens[0]);
  await page.goto(base+'/student/roadmap');
  await page.getByRole('link',{name:'Create Custom Roadmap'}).click();
  await page.getByText(/Recommendations use an experimental Decision Tree/).waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0);
  const generated=page.waitForResponse(r=>r.url().endsWith('/generate'));
  await page.getByLabel('Chosen field').selectOption('COMPUTING');
  const {snapshot}=await (await generated).json();
  assert.equal(snapshot.ranking.modelInvoked,true);
  assert.equal(snapshot.degrees.length,3);
  if(process.env.EDUPATH_TEST_CATALOGUE_TREE==='true'&&process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION!=='v1'){
    assert.equal(snapshot.postRanking.modelVersion,'catalogue-tree-v2');
    const cs=snapshot.postSpm.find(p=>p.programmeId===79);
    assert.deepEqual(cs.offerings.filter(o=>o.prediction).map(o=>o.offeringId),[1648]);
    await page.locator('.cp-card:has([data-offer="1648"]) [data-prediction]').waitFor();
  }
  await page.locator('[data-prediction]').nth(2).waitFor();
  const dialog=page.getByRole('dialog');
  if(snapshot.postRanking?.modelVersion==='catalogue-tree-v2'){
    const diploma=snapshot.postSpm.find(p=>p.programmeId===79);
    const predicted=diploma.offerings.find(o=>o.offeringId===1648);
    const unranked=diploma.offerings.find(o=>!o.prediction);
    assert.ok(unranked);
    await page.locator('.cp-card[data-course-id="79"] .ur-view').first().click();
    assert.equal(await dialog.locator('[data-offer="1648"] [data-prediction]').getAttribute('data-prediction'),predicted.prediction.label);
    await dialog.locator('select').selectOption(String(unranked.offeringId));
    await dialog.locator('[data-offer="'+unranked.offeringId+'"]').waitFor();
    assert.equal(await dialog.locator('[data-prediction]').count(),0);
    await dialog.getByText(/Unranked reference/).first().waitFor();
    await page.keyboard.press('Escape');
  }
  const route=snapshot.postSpm.find(p=>p.reference);
  await page.locator('.cp-card[data-route-id="'+route.routeId+'"] .ur-view').click();
  const conditions=dialog.locator('.ur-linked .cp-requirements');
  await dialog.locator('.ur-linked > summary').click();
  assert.match(await dialog.locator('.ur-linked > summary').innerText(),new RegExp('#'+route.reference.offeringId+'$'));
  await conditions.locator('[data-requirement-route]').first().waitFor();
  await page.keyboard.press('Escape');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  const saving=page.waitForResponse(r=>r.url().endsWith('/save'));
  await page.getByRole('button',{name:'Save Roadmap'}).click();
  const savedResponse=await saving;
  assert.ok(savedResponse.ok(),'save status '+savedResponse.status());
  const {id}=await savedResponse.json();
  const original=await db.recommendation.findUnique({where:{id}});
  assert.equal(original.programmeId,null);
  assert.equal(original.userId,config.accounts[0].id);
  assert.deepEqual(original.decisionTrace.unifiedRoadmap,snapshot);
  const body={format:snapshot.version,request:snapshot.request,revision:snapshot.revision,preference:null};
  const repeated=await (await call('course-recommendations/save',body)).json();
  assert.equal(repeated.reused,true);
  assert.equal(repeated.id,id);
  const path='recommendations/'+id;
  for(const suffix of ['','/download'])assert.equal((await call(path+suffix,null,1)).status,404);
  await page.getByRole('link',{name:/Saved · Open/}).click();
  await page.waitForURL('**/student/roadmap/'+id);
  // The outgoing preview also has five stages. Wait for the saved-only
  // header before measuring the newly loaded history snapshot.
  const savedHeader=page.locator('.cp-header').getByRole('button',{name:'PDF',exact:true});
  await savedHeader.waitFor();
  await page.locator('.unified-plan .journey-stage').nth(4).waitFor();
  assert.equal(await page.locator('.journey-stage').count(),5);
  await page.locator('.unified-plan .ur-view').first().click();
  await dialog.locator('.ur-offer .cp-requirements').first().waitFor();
  // Reading the overview remains interactive; a saved preference must be immutable.
  assert.equal(await dialog.locator('.ur-offer button:not(.ur-read)').count(),0);
  assert.equal(await dialog.locator('.ur-offer [aria-pressed]').count(),0);
  await page.keyboard.press('Escape');
  await page.goto(base+'/student/history');
  await page.locator('.history-row').first().waitFor();
  await page.locator('.history-row a[href="/student/roadmap/'+id+'"]').click();
  await page.locator('.unified-plan').waitFor();
  for(const lang of ['en','bm']){
    const pdf=await call(path+'/download?lang='+lang);
    assert.equal(pdf.status,200);
    const bytes=Buffer.from(await pdf.arrayBuffer());
    assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    writeFileSync(join(dirname(marker),'synthetic-roadmap-'+lang+'.pdf'),bytes);
  }
  assert.deepEqual(await db.recommendation.findUnique({where:{id}}),original);
  await page.goto(base+'/student/roadmap?workflow=course&mode=CUSTOM');
  const catalogue=page.waitForResponse(r=>r.url().endsWith('/generate'));
  await page.getByLabel('Chosen field').selectOption('COMPUTING');
  const {explore}=await (await catalogue).json();
  await page.locator('.cp-browse > summary').click();
  const search=page.getByRole('searchbox',{name:'Search programmes, codes, universities or campuses'});
  for(const key of [p=>p.name,p=>p.officialCode,p=>p.university?.code,p=>p.university?.name,
    p=>p.offerings.find(o=>o.facts.campus)?.facts.campus]){
    const candidate=explore.find(p=>key(p));
    assert.ok(candidate,'Computing fixture should include searchable programme evidence');
    await search.fill(key(candidate).toLowerCase());
    await page.locator('.cp-browse [data-course-id="'+candidate.programmeId+'"]').waitFor();
  }
  await search.fill('no-such-test-programme');
  await page.locator('.cp-browse').getByText('No matches').waitFor();
  await search.fill('');
  await page.locator('.cp-browse .ur-view').first().click();
  const option=dialog.locator('.ur-offer');
  const offeringId=Number(await option.getAttribute('data-offer'));
  await option.getByRole('button',{name:'Mark as preferred'}).click();
  await page.keyboard.press('Escape');
  const saveExtra=page.waitForResponse(r=>r.url().endsWith('/save'));
  await page.getByRole('button',{name:'Save Roadmap'}).click();
  const extra=await (await saveExtra).json();
  assert.equal(extra.snapshot.preferredExtra.offerings[0].offeringId,offeringId);
  assert.equal(extra.snapshot.preference.offeringId,offeringId);
  assert.notEqual(extra.id,id);
  await page.getByRole('link',{name:/Saved · Open/}).click();
  await page.waitForURL('**/student/roadmap/'+extra.id);
  await savedHeader.waitFor();
  await page.locator('[data-offer="'+offeringId+'"]').waitFor();
  assert.deepEqual(await db.recommendation.findUnique({where:{id}}),original);
  if(process.env.EDUPATH_TEST_CATALOGUE_TREE==='true'){
    await page.goto(base+'/student/roadmap?workflow=course&mode=CUSTOM');
    await page.getByLabel('Chosen field').waitFor();
    assert.equal(await page.getByRole('checkbox').count(),0);
    const action=async fn=>{
      const response=page.waitForResponse(r=>r.url().endsWith('/generate'));
      await fn();
      return (await (await response).json()).snapshot;
    };
    const plan=await action(()=>page.getByLabel('Chosen field').selectOption('ENGINEERING'));
    assert.equal(plan.ranking.modelVersion,process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION==='v1'?'catalogue-tree-v1':'catalogue-tree-v2');
    assert.equal(plan.postRanking.modelInvoked,true);
    const post=page.locator('[data-layer=postSpm]');
    await post.locator('[data-prediction]').nth(2).waitFor();
    assert.equal(plan.postSpm.every(p=>p.level==='DIPLOMA'&&p.experimental?.ranked),true);
    await page.locator('.cp-browse > summary').click();
    await search.fill('UB6526001');
    const reference=dialog.locator('[data-offer="288"]');
    await page.locator('.cp-browse [data-course-id="326"] .ur-view').click();
    await dialog.locator('select').selectOption('288');
    await reference.getByText('Admission guide notes').click();
    await reference.locator('.ur-notes ol li').first().waitFor();
    await reference.locator('.ur-sources > summary').click();
    // Current 111-page UTHM guide: STPM, Matriculation/Foundation, Diploma.
    for(const pageNumber of [15,44,66])
      await reference.locator(`a[href$="#page=${pageNumber}"]`).first().waitFor();
    assert.equal(await reference.locator('[data-prediction]').count(),0);
    await page.keyboard.press('Escape');
    await search.fill('');
    await page.locator('.ur-incomplete summary').click();
    assert.ok(await page.locator('.ur-incomplete li').count()>0);
    await page.setViewportSize({width:360,height:800});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    const next=await action(()=>post.getByRole('button',{name:'Next options'}).click());
    assert.equal(next.request.postPage,1);
    assert.ok(next.postSpm.some(p=>p.experimental?.ranked&&!plan.postSpm.some(q=>p.programmeId===q.programmeId)));
    const savedPage=page.waitForResponse(r=>r.url().endsWith('/save'));
    await page.getByRole('button',{name:'Save Roadmap'}).click();
    const result=await (await savedPage).json();
    assert.deepEqual(result.snapshot,next);
    await page.getByRole('link',{name:/Saved · Open/}).click();
    await page.waitForURL('**/student/roadmap/'+result.id);
    await savedHeader.waitFor();
    await post.getByText('Page 2/').waitFor();
    const pdf=await call('recommendations/'+result.id+'/download');
    assert.equal(pdf.status,200);
    const bytes=Buffer.from(await pdf.arrayBuffer());
    assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    writeFileSync(join(dirname(marker),'synthetic-roadmap-expanded.pdf'),bytes);
  }
  assert.deepEqual(errors,[]);
});
