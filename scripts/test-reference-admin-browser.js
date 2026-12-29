// Live GET-only UI checks. No real account, programme or requirement is edited.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE?pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href:'playwright');
const {db, fixtureKey} = await fixtureDatabase();let browser;
try{
  const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}});assert.ok(admin);
  const token=await fixtureSession(db,admin.id,fixtureKey);
  browser=await chromium.launch({headless:true,channel:'msedge'});const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
  await page.route('**/api/**',async route=>{assert.equal(route.request().method(),'GET');await route.continue();});
  for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:1000});await page.goto('http://127.0.0.1:5275/admin/catalogue');
    await page.getByRole('button',{name:'Add programme',exact:true}).waitFor();
    assert.equal(await page.getByText('Display approval',{exact:true}).count(),0);
    await page.getByRole('button',{name:'Add programme',exact:true}).click();
    const editor=page.locator('.catalogue-editor');
    await editor.getByLabel('Programme name',{exact:true}).fill('Unsaved browser check');
    await editor.getByLabel('Campus',{exact:true}).fill('Unsaved campus');
    await editor.getByLabel('Hide / archive programme',{exact:true}).check();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await editor.getByRole('button',{name:'Close',exact:true}).click();
    await page.getByRole('button',{name:'Edit / hide programme',exact:true}).first().click();
    await editor.getByLabel('Programme name',{exact:true}).waitFor();
    assert.ok(await editor.getByLabel('Programme name',{exact:true}).inputValue());
    assert.equal(await editor.getByLabel('University',{exact:true}).isDisabled(),true);
    await editor.getByRole('button',{name:'Close',exact:true}).click();
    await page.getByRole('button',{name:'Entry requirements',exact:true}).first().click();
    await page.getByRole('button',{name:'Add requirements',exact:true}).first().click();
    await page.getByLabel('Official wording',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  }
  assert.deepEqual(errors,[]);console.log('PASS: live admin add/edit/hide and requirement editors load at 360/768/1440 px; approval workflow absent; GET requests only. Saving is tested separately in rollback integration.');
}finally{await browser?.close();await db.$disconnect();}
