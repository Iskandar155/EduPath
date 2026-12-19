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
    const ids=await site.locator('[data-requirement-id]').evaluateAll(nodes=>nodes.map(e=>Number(e.dataset.requirementId)));
    assert.deepEqual(ids.sort(),records.map(r=>r.id).sort());
    assert.equal(ids.length,new Set(ids).size);
    for(const record of records){
      const panel=site.locator('[data-requirement-route="'+record.qualificationRoute+'"]');
      const row=panel.locator('[data-requirement-id="'+record.id+'"]');
      assert.equal(await row.count(),1);
      const text=record.conditions?.officialText;
      if(text?.trim()){
        assert.equal(await row.locator('.course-preserve-lines').textContent(),text);
        if(record.conditions.rules||record.conditions.subjectGroups?.length)
          assert.equal(await row.locator('.ur-clauses').count(),0);
      }
    }
    const notes=bookNotes(review.reference,(_,en)=>en);
    const links=await site.locator('.cp-requirements a').evaluateAll(nodes=>nodes.map(e=>e.getAttribute('href')));
    assert.equal(new Set(links).size,links.length);
    for(const record of records)assert.ok(links.includes(record.sourceUrl));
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
    assert.ok(await dialog.locator('h2').innerText());
    assert.ok(await dialog.locator('.ur-dialog-bar').isVisible());
    return async escape=>{
      if(escape)await page.keyboard.press('Escape');
      else await dialog.locator('.ur-dialog-bar > button').click();
      await dialog.waitFor({state:'hidden'});
      assert.ok(await trigger.evaluate(el=>document.activeElement===el));
      assert.equal(await page.evaluate(()=>scrollY),y);
      if(layer)assert.deepEqual(await boxes(layer),before);
    };
  }
  await page.locator('.cp-browse > summary').click();
  const closeDiploma=await checkSite(data,1648);
  const spm=dialog.locator('[data-requirement-route="SPM"]');
  await spm.locator(':scope > summary').click();
  assert.deepEqual(await spm.locator('[data-scope]').evaluateAll(rows=>rows.map(r=>r.dataset.scope)),
    ['PROGRAMME_SPECIFIC','GENERAL']);
  const headings=()=>spm.locator('[data-scope] > h4').evaluateAll(nodes=>nodes.map(h=>[
    h.firstChild.textContent,h.querySelector('small').textContent
  ]));
  const labels=await headings();
  assert.deepEqual(labels.map(([title])=>title),['Course-Specific Requirements','General University Requirements']);
  assert.ok(labels.every(([,badge])=>/^ · (Reference|Verified record)$/.test(badge)));
  const cs110=data.explore.flatMap(p=>p.offerings).find(o=>o.offeringId===1648);
  const generalText=spm.locator('[data-requirement-id="12858"] .ur-clauses');
  const specific=spm.locator('[data-requirement-id="12857"] .ur-clauses');
  assert.doesNotMatch(await generalText.innerText(),/CS110|Diploma Sains Komputer/i);
  assert.match(await generalText.innerText(),/Memiliki SPM atau yang diiktiraf setaraf dengannya/);
  assert.match(await generalText.innerText(),/oleh Universiti/);
  assert.equal(await specific.locator('.ur-clause-operator').count(),2);
  assert.equal(await specific.locator('li').count(),3);
  assert.equal(await spm.getByText('Additional notes and conditions',{exact:true}).count(),1);
  for(const id of [12858,12857]){
    const original=cs110.requirements.find(r=>r.id===id).conditions.officialText;
    const record=spm.locator('[data-requirement-id="'+id+'"]');
    await record.getByText('Official requirement text (Malay)',{exact:true}).waitFor();
    const source=record.getByText('Original Source Text',{exact:true});
    await source.click();
    assert.equal(await record.locator('.course-preserve-lines').textContent(),original);
    await source.click();
  }
  for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:800});
    const [available,used,space,height]=await generalText.evaluate(el=>[
      el.closest('.ur-dialog-body').clientWidth,el.clientWidth,getComputedStyle(el).whiteSpace,el.clientHeight]);
    console.log('CS110',width,{available,used,space,height});
    assert.ok(used>=available*.78);
    assert.equal(space,'normal');
    assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(process.env.EDUPATH_DIALOG_SHOTS){
      await generalText.evaluate(el=>el.scrollIntoView({block:'start'}));
      await dialog.screenshot({path:'tmp/admission-'+width+'.png'});
    }
  }
  await dialog.getByRole('button',{name:'BM',exact:true}).click();
  await spm.getByText('Teks syarat rasmi (Bahasa Melayu)',{exact:true}).first().waitFor();
  assert.deepEqual((await headings()).map(([title])=>title),['Syarat khusus program','Syarat am universiti']);
  await dialog.getByRole('button',{name:'EN',exact:true}).click();
  await page.setViewportSize({width:1440,height:800});
  await closeDiploma(true);
  await page.locator('.cp-browse > summary').click();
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
        const entry=dialog.locator('.ur-panel > summary').first();
        await entry.focus();
        assert.equal(await entry.getAttribute('aria-expanded'),'false');
        await page.keyboard.press('Enter');
        await dialog.locator('.ur-panel[open] > summary[aria-expanded="true"]').waitFor();
        assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await page.keyboard.press('Space');
        await dialog.locator('.ur-panel[open]').waitFor({state:'detached'});
        if(i===0&&process.env.EDUPATH_DIALOG_SHOTS)await dialog.screenshot({path:'tmp/5l-'+layer+'.png'});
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
  const stream=dialog.locator('.ur-stream').first();
  await stream.locator(':scope > summary').click();
  await stream.locator('.cp-requirements').first().waitFor();
  assert.equal(await stream.locator('[data-prediction]').count(),0);
  await closeGeneral(true);
  for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:720});
    const rects=await boxes('postSpm');
    assert.equal(new Set(rects.map(r=>r[0])).size,width===1440?3:1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.ok(rects[asasi][3]<420);
    const close=await open(cards('postSpm').nth(asasi));
    if(process.env.EDUPATH_DIALOG_SHOTS)await dialog.screenshot({path:'tmp/5l-foundation-'+width+'.png'});
    assert.ok(await dialog.locator('.cp-requirements a').count());
    await dialog.getByRole('button',{name:'BM',exact:true}).click();
    await dialog.getByRole('heading',{name:'Syarat kemasukan',exact:true}).waitFor();
    await dialog.getByRole('button',{name:'EN',exact:true}).click();
    await dialog.getByRole('heading',{name:'Admission requirements',exact:true}).waitFor();
    await dialog.locator('[data-requirement-route] > summary').first().click();
    await dialog.locator('.requirement-record').first().waitFor();
    assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await body.evaluate(el=>el.scrollHeight>el.clientHeight));
    const headerTop=(await dialog.locator('.ur-dialog-bar').boundingBox()).y;
    await body.evaluate(el=>el.scrollTop=el.scrollHeight);
    assert.ok(await body.evaluate(el=>el.scrollTop>0));
    assert.equal((await dialog.locator('.ur-dialog-bar').boundingBox()).y,headerTop);
    await page.mouse.move(1,1);
    await page.mouse.wheel(0,500);
    await close(width!==390);
  }
  // Stress only an in-memory copy. Never write placeholder text to the catalogue.
  const longPlan=structuredClone(foundation);
  const description='Long overview for layout testing. '.repeat(36);
  const structure='End of test structure.';
  for(const o of longPlan.snapshot.postSpm[asasi].offerings){
    Object.assign(o.facts,{description,structure,studyMode:null,duration:null});
  }
  await show(longPlan);
  const closeLong=await open(cards('postSpm').nth(asasi));
  const read=dialog.getByRole('button',{name:'Read more'});
  assert.equal(await read.getAttribute('aria-expanded'),'false');
  assert.ok(await dialog.locator('.ur-facts').getByText('Not specified').count()>=2);
  await read.click();
  assert.equal(await dialog.locator('.ur-description').textContent(),description+'\n\n'+structure);
  await dialog.getByRole('button',{name:'BM',exact:true}).click();
  await dialog.getByRole('button',{name:'Tunjuk kurang'}).click();
  assert.equal(await dialog.getByRole('button',{name:'Baca lagi'}).getAttribute('aria-expanded'),'false');
  assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await closeLong(true);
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
  await dialog.locator('.ur-sources > summary').click();
  await dialog.locator('.cp-requirements a[href$="#page=44"]').first().waitFor();
  assert.doesNotMatch(await dialog.innerText(),/Entry requirements are not available/);
  await close(true);
  for(const lang of ['en','bm']){
    await show(data,lang);
    const finish=await checkSite(data,416);
    assert.equal(await dialog.locator('[data-requirement-route]').count(),0);
    await dialog.getByText(lang==='en'?'Course-specific requirements have not yet been verified using official sources.':
      'Syarat khusus program belum disahkan melalui sumber rasmi.',{exact:true}).waitFor();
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
