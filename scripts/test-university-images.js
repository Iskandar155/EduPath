import 'dotenv/config';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {universityAssets} from '../src/universityAssets.js';
const base='http://127.0.0.1:5275',dir='docs/university-images';
const {db, fixtureKey} = await fixtureDatabase();
const errors=[],checks=[];
let browser;
const unchanged={
  'src/Logo.jsx':'26897a87306d4bbee61d85ff1f1b45b9b780710350f29ff89f4e6415a03b391f',
  'src/branding.css':'c800d0e0657e6ca872506b848d0952c4ba122e08bb6f61c5fed1a88297a04e0b',
  'public/images/edupath-logo.jpg':'f8ce2c505753b139958f4e5b8c5a11a8b3f0a4fe917652192da795f70e8485ed',
  'src/main.jsx':'2cd203574e8feb20e60c0f223c7155eef4d200e83e3cf9ba7c248de893f6c302',
  'index.html':'214f9b837678c588fa87c71cb1aaddda7e99204083911caf8bc554152b7add95'
};
try {
  await mkdir(dir,{recursive:true});
  for(const [path,hash] of Object.entries(unchanged))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
  for(const a of Object.values(universityAssets))for(const path of [a.logo,a.campus,...[640,1280].map(s=>a.campus.replace('.jpg',`-${s}.webp`))]) {
    const r=await fetch(base+path);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^image\//);assert.ok((await r.arrayBuffer()).byteLength>100);checks.push({asset:path,passed:true});
  }
  const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);
  const token=await fixtureSession(db,user.id,fixtureKey);
  const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext();await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  await context.route('**/api/**',r=>{assert.equal(r.request().method(),'GET');return r.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  async function loaded(selector) {
    await page.locator(selector).first().waitFor();
    await page.waitForFunction(selector=>[...document.querySelectorAll(selector)].every(i=>i.complete&&i.naturalWidth>0),selector);
  }
  for(const width of [360,768,1440]) {
    await page.setViewportSize({width,height:1000});await page.goto(base+'/student/universities');await loaded('.university-tabs .university-logo img');
    assert.equal(await page.locator('.university-tabs .university-logo img').count(),4);
    for(const a of Object.values(universityAssets)) {
      await page.locator('.university-tabs button').filter({has:page.getByText(a.code,{exact:true})}).click();
      await page.locator('.uni-about h2').filter({hasText:a.name}).waitFor();await loaded('.university-hero .university-logo img');await loaded('.university-campus img');
      assert.equal(await page.locator('.university-hero .university-logo img').getAttribute('src'),a.logo);
      assert.equal(await page.locator('.university-campus img').getAttribute('src'),a.campus);
      if(a.code==='UTHM') {
        assert.match(await page.locator('.university-campus img').getAttribute('alt'),/student residential college/);
        const style=await page.locator('.university-campus img').evaluate(i=>({fit:getComputedStyle(i).objectFit,position:getComputedStyle(i).objectPosition,ratio:getComputedStyle(i).aspectRatio}));
        assert.deepEqual(style,{fit:'cover',position:'50% 100%',ratio:'2 / 1'});
        assert.match(await page.locator('.university-campus figcaption').innerText(),/Photo supplied by the user/);
        assert.equal(await page.locator('.university-campus figcaption a').count(),0);
      }
      assert.ok(await page.locator('.university-campus img').evaluate(i=>i.currentSrc.includes('.webp')));
      assert.equal(await page.locator('.university-logo img').first().evaluate(i=>getComputedStyle(i).objectFit),'contain');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),a.code+' overflow');
      await page.screenshot({path:`${dir}/${a.code}-${width}.png`});
      await page.getByRole('button',{name:'Official Website',exact:true}).first().click();
      await loaded('.university-website-card .university-logo img');
      const link=page.locator('.university-website-card a');assert.equal(await link.getAttribute('href'),a.website);assert.equal(await link.getAttribute('target'),'_blank');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      checks.push({university:a.code,width,aboutAndWebsite:true});
    }
  }
  await page.getByRole('button',{name:'BM',exact:true}).click();assert.ok(await page.locator('.university-website-card').innerText().then(s=>s.includes('Buka laman rasmi')));
  checks.push({bmWebsite:true});
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.goto(base+'/student/roadmap');
  await page.waitForLoadState('networkidle');
  const roadmapLogos=await page.locator('.programme-provider .university-logo img').count();
  if(roadmapLogos)await loaded('.programme-provider .university-logo img');
  checks.push({roadmapLogos,liveRoadmapChecked:true});
  // Controlled local network failure verifies graceful text fallback, not broken-image icons.
  await page.route('**/images/universities/utm/**',r=>r.abort());await page.goto(base+'/student/universities?code=UTM');
  await page.getByText('Campus photograph could not be loaded.',{exact:true}).waitFor();
  assert.equal(await page.locator('.university-hero .university-logo').innerText(),'UTM');checks.push({imageFailureFallback:true});
  assert.deepEqual(errors,[]);
  const report={passed:true,checks:checks.length,results:checks,errors,edupathBrandingUnchanged:true,apiWrites:0};
  await writeFile(dir+'/tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
} finally {await browser?.close();await db.$disconnect();}
