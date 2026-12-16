// Local, opt-in browser check against catalogue rows only. No student login,
// remote navigation, external requests, screenshots, application writes or ML.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer as httpServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {offeringInclude} from '../server/catalogue.js';
import {displayRequirements} from '../shared/catalogueCompleteness.js';
import {admissionReview} from '../server/planningEvidence.js';
import before from '../docs/phase5h/coverage.json' with {type:'json'};
import updates from '../shared/phase5iReview.json' with {type:'json'};

const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
const ids=before.flatMap(p=>updates.some(d=>d.id===p.id&&d.field)?p.offeringIds:
  (p.offers||[]).filter(o=>o.status==='NOT_VERIFIED').map(o=>o.id));
const db=new PrismaClient();
let browser,vite;
try{
  const rows=await db.programmeOffering.findMany({where:{id:{in:ids}},include:offeringInclude});
  assert.equal(rows.length,73);
  const reviews=rows.map(row=>[row.id,admissionReview(row,displayRequirements(row))]);
  const missing=reviews.filter(([,r])=>r.status==='NOT_VERIFIED').map(([id])=>id).sort();
  assert.deepEqual(missing,[294,416,417,546]);
  // Attach Vite's websocket handler to an unbound server, not the dev port.
  vite=await createServer({server:{middlewareMode:true,hmr:{server:httpServer()}},
    optimizeDeps:{noDiscovery:true}});
  const {AdmissionNote}=await vite.ssrLoadModule('/src/AdmissionNote.jsx');
  browser=await chromium.launch({headless:true,channel:'msedge'});
  const page=await browser.newPage();
  await page.route('**/*',route=>route.abort());
  const css=await Promise.all(['styles','responsive','design-system','branding'].map(f=>readFile('src/'+f+'.css','utf8')));
  for(const [lang,t] of [['en',(_,en)=>en],['bm',bm=>bm]]){
    const html=reviews.map(([id,review])=>'<section class="ur-offer" data-site="'+id+'">'+
      renderToStaticMarkup(createElement(AdmissionNote,{review,t}))+'</section>').join('');
    await page.setContent('<!doctype html><meta charset="UTF-8"><style>'+css.join('\n')+'</style>'+html);
    await page.locator('details').evaluateAll(items=>items.forEach(item=>item.open=true));
    for(const width of [360,768,1440]){
      await page.setViewportSize({width,height:900});
      const issues=await page.locator('section[data-site]').evaluateAll((sections,lang)=>
        sections.filter(s=>s.scrollWidth>s.clientWidth+1||/undefined|null/.test(s.innerText)||
          !s.querySelector('small')?.innerText.includes(lang==='bm'?'Syarat':'Requirements')||
          [...s.querySelectorAll('a')].some(a=>a.protocol!=='https:')).map(s=>s.dataset.site),lang);
      assert.deepEqual(issues,[],lang+' at '+width);
    }
    assert.equal(await page.locator('[data-site="514"] a[href$="#page=24"]').count(),1);
    assert.equal(await page.locator('[data-site="485"] a[href*="admission.utm.my"]').count(),0);
    assert.equal(await page.locator('[data-site="524"] a[href$="#page=37"]').count(),1);
    console.log(lang,rows.length,'offering notes: 360, 768 and 1440px');
  }
}finally{
  await browser?.close();
  await vite?.close();
  await db.$disconnect();
}
