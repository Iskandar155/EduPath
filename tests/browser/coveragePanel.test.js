// Real browser; isolated synthetic administrator and GET-only catalogue fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer as httpServer} from 'node:http';
import {once} from 'node:events';
import {createServer as viteServer} from 'vite';
import {readFile} from 'node:fs/promises';
import programmes from '../../docs/phase5e/programmes.json' with {type:'json'};
import offerings from '../../docs/phase5e/offerings.json' with {type:'json'};
import {evidenceFor,revision} from '../../shared/coverageEvidence.js';

test('Admin coverage: filters, evidence and local draft, no publication or writes',{timeout:150000},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
  const server=httpServer();
  const vite=await viteServer({server:{middlewareMode:true,hmr:{server}},appType:'spa'});
  server.on('request',vite.middlewares).listen(0,'127.0.0.1');await once(server,'listening');
  const browser=await chromium.launch({headless:true,channel:'msedge'});
  t.after(async()=>{await browser.close();await vite.close();server.close();});
  const page=await browser.newPage();
  const errors=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    sessionStorage.setItem('edupath-token','synthetic-admin');
    localStorage.setItem('edupath-assessment-language','en');
  });
  const data=programmes.map(p=>({...p,guidance:evidenceFor({...p,provider:{code:p.provider}}),
    offers:offerings.filter(o=>o.programmeId===p.id)}));
  await page.route('**/api/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(req.method()!=='GET')writes.push(path);
    const json=path==='/api/auth/me'?{user:{name:'Synthetic Admin',id:1,role:'ADMIN',status:'ACTIVE'}}:
      path==='/api/admin/catalogue/coverage'?{programmes:data,revision,modelChecked:true}:
      path==='/api/admin/course-details/416'?{offering:{id:416,programmeId:454,programme:{officialCode:'UT6481007'}},
        admission:{status:'NOT_VERIFIED'},displayRequirements:[]}:
        {data:[],pagination:{page:1,pages:1,total:0}};
    return route.fulfill({json});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/admin/programmes',{timeout:90000});
  await page.getByText('Recommendation coverage',{exact:true}).click();
  const panel=page.locator('.coverage-panel');
  await panel.getByLabel('Coverage status').selectOption('PROFILE_MATCH');
  await panel.getByText('20 programmes',{exact:true}).waitFor();
  await panel.getByLabel('Coverage status').selectOption('CANDIDATE');
  await panel.getByLabel('Search coverage').fill('UT6481007');
  await panel.locator('summary').first().click();
  await panel.getByText(/UTM Johor Bahru/).waitFor();
  await panel.getByText('Admission requirements #416',{exact:true}).click();
  await panel.getByText('Requirements not yet verified.',{exact:true}).waitFor();
  await panel.getByText('Propose mapping').click();
  for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:900});
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await panel.getByLabel('Proposed field').selectOption('COMPUTING');
  await panel.getByLabel('Official curriculum URL').fill('https://fai.utm.my/bachelor-in-artificial-intelligence-with-honours/');
  await panel.getByLabel('Source section and rationale').fill('Synthetic review: check curriculum section.');
  const download=page.waitForEvent('download');
  await panel.getByText('Download draft').click();
  const draft=JSON.parse(await readFile(await (await download).path(),'utf8'));
  assert.equal(draft.programmeId,454);
  assert.equal(draft.status,'DRAFT_NOT_PUBLISHED');
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
});
