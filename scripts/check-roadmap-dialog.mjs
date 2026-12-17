// Opt-in: real catalogue reads, synthetic academic inputs, no accounts or writes.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {PrismaClient} from '@prisma/client';
import {createServer} from 'vite';
import {generateUnifiedRoadmap} from '../server/unifiedRoadmap.js';
import {sourceBackedRequirements} from '../shared/courseRoadmapPresentation.js';
import {bookNotes} from '../shared/planningText.js';
import {mockRepository} from '../tests/fixtures/courseRecommendation.js';

const prisma=new PrismaClient();
const {db:mock}=mockRepository({attempts:[]});
const db={academicResult:mock.academicResult,
  subjectPackage:{findMany:q=>prisma.subjectPackage.findMany(q)},
  programmeOffering:{findMany:q=>prisma.programmeOffering.findMany(q)},
  degreeProgramme:{findMany:q=>prisma.degreeProgramme.findMany(q)}};
const plan=(selectedField,postPage=0)=>generateUnifiedRoadmap(db,101,{format:'unified-v1',
  request:{mode:'CUSTOM',selectedField,experimentalRanking:false,postPage}});
const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
let vite,browser;
try{
  const data=await plan('COMPUTING');
  const eng=await plan('ENGINEERING');
  const ict=await plan('ICT');
  vite=await createServer({cacheDir:'node_modules/.vite-dialog',optimizeDeps:{entries:['index.html']},
    server:{watch:null,host:'127.0.0.1',port:5319,open:false},plugins:[{
    name:'dialog-test',
    resolveId:id=>id==='virtual:journey'?id:null,
    load:id=>id==='virtual:journey'?`
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {UnifiedJourney} from '/src/UnifiedRoadmap.jsx';
      import {useEducationLanguage} from '/src/useEducationLanguage.js';
      const host=document.createElement('div');
      host.className='career-module education-roadmap academic-journey course-preview';
      document.body.append(host);
      document.getElementById('root').hidden=true;
      const root=createRoot(host);
      function Preview({data}){
        const [language]=useEducationLanguage();
        return React.createElement(UnifiedJourney,{...data,t:(bm,en)=>language==='bm'?bm:en});
      }
      export function show(data,lang){
        localStorage.setItem('edupath-assessment-language',lang);
        root.render(React.createElement(Preview,{data}));
      }`:null
  }]});
  await vite.listen();
  browser=await chromium.launch({channel:'msedge',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:800}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const base=vite.resolvedUrls.local[0];
  await page.route('**/*',r=>r.request().url().startsWith(base)&&!r.request().url().startsWith(base+'api/')?r.continue():r.abort());
  await page.goto(base,{timeout:90000});
  async function show(plan,lang='en'){
    await page.evaluate(async args=>(await import('/@id/virtual:journey')).show(...args),[plan,lang]);
    await page.locator('.unified-plan').waitFor();
  }
  await show(data);
  const cards=layer=>page.locator('[data-layer='+layer+'] .cp-card');
  const boxes=layer=>cards(layer).evaluateAll(list=>list.map(c=>[c.offsetLeft,c.offsetTop,c.offsetWidth,c.offsetHeight]));
  const dialog=page.getByRole('dialog');
  const body=dialog.locator('.ur-dialog-body');
  async function assertSite(p,o){
    const site=dialog.locator('[data-offer="'+o.offeringId+'"]');
    const provider=p.university?.code||p.provider?.code;
    const review=o.planning.admission;
    assert.equal(await site.locator('[data-admission]').getAttribute('data-admission'),review.status);
    const records=review.status==='NOT_VERIFIED'?[]:sourceBackedRequirements(o,provider,p.officialCode);
    assert.deepEqual(await site.locator('[data-requirement-id]').evaluateAll(nodes=>nodes.map(e=>Number(e.dataset.requirementId))),
      records.map(r=>r.id));
    const notes=bookNotes(review.reference,(_,en)=>en);
    const links=await site.locator('.cp-requirements a').evaluateAll(nodes=>nodes.map(e=>e.getAttribute('href')));
    for(const note of notes)if(note.url)assert.ok(links.includes(note.url));
    if(review.status==='PARTIALLY_VERIFIED')assert.ok(records.length||notes.length);
  }
  async function open(card){
    const trigger=card.locator('.ur-view');
    await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await trigger.focus();
    const layer=await trigger.evaluate(el=>el.closest('[data-layer]')?.dataset.layer);
    const before=layer&&await boxes(layer);
    const y=await page.evaluate(()=>scrollY);
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    assert.ok(await dialog.getAttribute('aria-labelledby'));
    assert.equal(await dialog.getAttribute('aria-modal'),'true');
    await page.keyboard.press('Shift+Tab');
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
    await page.keyboard.press('Tab');
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
    if(layer)assert.deepEqual(await boxes(layer),before);
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overflow),'hidden');
    assert.ok(await dialog.evaluate(el=>el.clientHeight<=innerHeight&&el.clientWidth<=innerWidth));
    assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'dialog overflow');
    return async escape=>{
      if(escape)await page.keyboard.press('Escape');
      else await dialog.locator('.ur-dialog-bar > button').click();
      await dialog.waitFor({state:'hidden'});
      assert.ok(await trigger.evaluate(el=>document.activeElement===el));
      assert.equal(await page.evaluate(()=>scrollY),y);
      if(layer)assert.deepEqual(await boxes(layer),before);
    };
  }
  for(const layer of ['postSpm','degrees']){
    const rects=await boxes(layer);
    console.log(layer,rects);
    assert.equal(rects.length,3);
    assert.equal(new Set(rects.map(r=>r[1])).size,1);
    assert.equal(new Set(rects.map(r=>r[3])).size,1);
    for(let i=0;i<3;i++){
      const close=await open(cards(layer).nth(i));
      const item=data.snapshot[layer][i];
      if(item.routeOnly){
        await dialog.locator('[data-route-id="'+item.routeId+'"]').waitFor();
        await dialog.locator('.ur-linked > summary').click();
        await dialog.locator('.ur-linked [data-requirement-route="'+item.level+'"]').first().waitFor();
      }else{
        const id=Number(await dialog.locator('[data-offer]').getAttribute('data-offer'));
        const o=item.offerings.find(site=>site.offeringId===id);
        await assertSite(item,o);
        assert.ok(await dialog.locator('.cp-requirements a').count()||o.planning.admission.status==='NOT_VERIFIED');
      }
      await close(i!==1);
    }
  }
  const foundation=await plan('ENGINEERING',1);
  console.log('second page',foundation.snapshot.postSpm.map(p=>p.level));
  await show(foundation);
  const asasi=foundation.snapshot.postSpm.findIndex(p=>p.level==='FOUNDATION'&&!p.routeOnly);
  const general=foundation.snapshot.postSpm.findIndex(p=>p.level==='FOUNDATION'&&p.routeOnly);
  assert.ok(asasi>=0);
  assert.ok(general>=0);
  const closeGeneral=await open(cards('postSpm').nth(general));
  await dialog.locator('[data-route-id="route:FOUNDATION"]').waitFor();
  await closeGeneral(true);
  for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:720});
    const rects=await boxes('postSpm');
    assert.equal(new Set(rects.map(r=>r[0])).size,width===1440?3:1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.ok(rects[asasi][3]<420);
    const close=await open(cards('postSpm').nth(asasi));
    assert.ok(await dialog.locator('.cp-requirements a').count());
    await dialog.getByRole('button',{name:'BM',exact:true}).click();
    await dialog.getByRole('heading',{name:'Syarat kemasukan',exact:true}).waitFor();
    await dialog.getByRole('button',{name:'EN',exact:true}).click();
    await dialog.getByRole('heading',{name:'Admission requirements',exact:true}).waitFor();
    assert.ok(await body.evaluate(el=>el.scrollHeight>el.clientHeight));
    await body.evaluate(el=>el.scrollTop=el.scrollHeight);
    await page.mouse.move(1,1);
    await page.mouse.wheel(0,500);
    await close(width!==390);
  }
  await show(ict,'bm');
  const closeRoute=await open(cards('postSpm').nth(2));
  await dialog.locator('[data-route-id="route:MATRICULATION"]').waitFor();
  await closeRoute(true);
  await show(eng);
  await page.locator('.cp-browse > summary').click();
  async function checkSite(plan,id){
    const p=plan.explore.find(c=>c.offerings.some(o=>o.offeringId===id));
    const close=await open(page.locator('.cp-browse [data-course-id="'+p.programmeId+'"]'));
    if(p.offerings.length>1){
      const sibling=p.offerings.find(o=>o.offeringId!==id);
      await dialog.locator('select').selectOption(String(sibling.offeringId));
      await assertSite(p,sibling);
      await dialog.locator('select').selectOption(String(id));
    }
    await dialog.locator('[data-offer="'+id+'"]').waitFor();
    assert.equal(await dialog.locator('[data-offer]').count(),1);
    await assertSite(p,p.offerings.find(o=>o.offeringId===id));
    return close;
  }
  const close=await checkSite(eng,288);
  await dialog.locator('.cp-requirements a[href$="#page=44"]').first().waitFor();
  assert.doesNotMatch(await dialog.innerText(),/Entry requirements are not available/);
  await close(true);
  for(const lang of ['en','bm']){
    await show(data,lang);
    const finish=await checkSite(data,416);
    assert.equal(await dialog.locator('[data-requirement-route]').count(),0);
    assert.ok((await dialog.innerText()).includes(lang==='en'?'Requirements not yet verified.':'Syarat kemasukan belum disahkan.'));
    await finish(true);
  }
  const scenarios=[
    [data,'Computer Science','Sains Komputer'],[ict,'Computer Science','Sains Komputer'],
    [eng,'Physics','Fizik'],[await plan('BUSINESS_STUDIES'),'Business','Perniagaan'],
    [await plan('ACCOUNTING'),'Principles of Accounting','Prinsip Perakaunan']
  ];
  for(const [result,en,bm] of scenarios){
    for(const lang of ['en','bm']){
      await show(result,lang);
      const stage=page.locator('.ur-school');
      await stage.getByText(lang==='bm'?'Subjek teras':'Core subjects',{exact:true}).waitFor();
      await stage.locator('.ur-relevant').getByText(lang==='bm'?bm:en,{exact:true}).waitFor();
      assert.ok(await stage.locator('.ur-core li').count());
      assert.equal(await page.locator('[data-basis=REFERENCE_ONLY]').count(),1);
      if(result===eng)assert.doesNotMatch(await stage.innerText(),/Perniagaan|Business/);
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:850});
        assert.ok(await stage.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
        if(!await stage.locator('details').count())continue;
        assert.equal(await stage.locator('details[open]').count(),0);
        const summary=stage.locator('summary');
        const short=await stage.evaluate(e=>e.offsetHeight);
        await summary.click();
        assert.ok(await stage.locator('details li').first().isVisible());
        assert.ok(await stage.evaluate((e,h)=>e.scrollWidth<=e.clientWidth+1&&e.offsetHeight>h,short));
        await summary.click();
        assert.equal(await stage.locator('details[open]').count(),0);
      }
    }
    console.log('Preparation OK',result.snapshot.selection.field);
  }
  assert.deepEqual(errors,[]);
  console.log('Roadmap dialogs OK');
}finally{
  await browser?.close();
  await vite?.close();
  await prisma.$disconnect();
}
