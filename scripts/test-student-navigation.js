// Read-only UI tests. No application mutation APIs are permitted.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
const {db, fixtureKey} = await fixtureDatabase();
const base='http://127.0.0.1:5275',dir='docs/student-navigation',checks=[],errors=[],blocked=[];
let browser;
try{
 await mkdir(dir,{recursive:true});const logoBefore=createHash('sha256').update(await readFile('public/images/edupath-logo.jpg')).digest('hex');
 const student=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(student);const token=await fixtureSession(db,student.id,fixtureKey);
 const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext();
 await context.addInitScript(token=>{sessionStorage.setItem('edupath-token',token);localStorage.setItem('edupath-assessment-language','en');},token);
 await context.route('**/api/**',route=>{if(route.request().method()==='GET')return route.continue();blocked.push(route.request().method());return route.abort();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1440,height:900});await page.goto(base+'/student/dashboard');const sidebar=page.locator('.student-sidebar');await sidebar.waitFor();
 const paths=['dashboard','profile','academic-results','career-assessment','roadmap','universities','history','favorites','settings'];
 assert.deepEqual(await sidebar.locator('h2').allTextContents(),['MAIN','PLANNING','SYSTEM']);assert.deepEqual(await sidebar.locator('nav a').evaluateAll(ns=>ns.map(n=>n.getAttribute('href'))),paths.map(p=>'/student/'+p));
 for(const path of paths){await sidebar.locator(`a[href="/student/${path}"]`).click();await page.waitForURL(base+'/student/'+path);await page.locator('.content').waitFor();assert.equal(await sidebar.locator('a[aria-current=page]').count(),1);assert.equal(await sidebar.locator('a.active').getAttribute('href'),'/student/'+path);}
 checks.push({allNineRoutes:true,requestedGroupOrder:true,activeRouteCorrect:true});
 await sidebar.locator('a[href="/student/roadmap"]').click();
 for(const [width,height] of [[1440,900],[1024,768],[768,900],[360,800],[360,480]]){
  await page.setViewportSize({width,height});if(width<=960)await page.getByRole('button',{name:'Open navigation',exact:true}).click();await sidebar.waitFor({state:'visible'});
  const icons=await sidebar.locator('.student-menu-item>svg').evaluateAll(ns=>ns.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));assert.ok(icons.every(r=>r.w===20&&r.h===20));
  const logout=sidebar.getByRole('button',{name:'Logout',exact:true}),r=await logout.boundingBox();assert.ok(r.y>=0&&r.y+r.height<=height);assert.ok(await sidebar.evaluate(n=>n.scrollWidth<=n.clientWidth+1));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const active=await sidebar.locator('a.active').evaluate(n=>({weight:getComputedStyle(n).fontWeight,bg:getComputedStyle(n).backgroundColor}));assert.ok(Number(active.weight)>=600);assert.equal(active.bg,'rgb(234, 243, 255)');
  const logo=sidebar.locator('.brand-logo img');assert.ok(await logo.evaluate(n=>n.complete&&n.naturalWidth>0));assert.ok((await logo.getAttribute('src')).includes('edupath-logo'));
  await sidebar.screenshot({path:`${dir}/sidebar-${width}-${height}.png`});
  if(height===480){const scroll=sidebar.locator('.student-nav-scroll');assert.ok(await scroll.evaluate(n=>n.scrollHeight>n.clientHeight));await sidebar.locator('a[href="/student/favorites"]').scrollIntoViewIfNeeded();const bounds=await scroll.boundingBox(),link=await sidebar.locator('a[href="/student/favorites"]').boundingBox();assert.ok(link.y>=bounds.y&&link.y+link.height<=bounds.y+bounds.height+1);}
  if(width<=960){await logout.focus();await page.keyboard.press('Tab');assert.ok(await sidebar.locator('.mobile-close button').evaluate(n=>n===document.activeElement));await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Open navigation',exact:true}).getAttribute('aria-expanded'),'false');assert.ok(await page.getByRole('button',{name:'Open navigation',exact:true}).evaluate(n=>n===document.activeElement));}
  checks.push({width,height,logoLoads:true,iconsAligned:true,softBlueActive:true,logoutVisible:true,noOverflow:true,keyboard:width<=960?'trap/escape/focus-return':'desktop'});
 }
 await page.getByRole('button',{name:'Open navigation',exact:true}).click();await sidebar.locator('a[href="/student/profile"]').click();await page.waitForURL(base+'/student/profile');assert.equal(await page.getByRole('button',{name:'Open navigation',exact:true}).getAttribute('aria-expanded'),'false');
 await page.getByRole('button',{name:'Open navigation',exact:true}).click();await sidebar.getByRole('button',{name:'Logout',exact:true}).click();await page.waitForURL(base+'/login');assert.equal(await page.evaluate(()=>sessionStorage.getItem('edupath-token')),null);
 // Prevent test bootstrap from signing back in on this navigation; use SPA history.
 await page.evaluate(()=>{history.pushState({},'', '/student/dashboard');window.dispatchEvent(new PopStateEvent('popstate'));});await page.waitForURL(base+'/login');
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);assert.equal(createHash('sha256').update(await readFile('public/images/edupath-logo.jpg')).digest('hex'),logoBefore);
 checks.push({mobileLinkClosesDrawer:true,logoutClearsSession:true,protectedRedirect:true,logoFileUnchanged:true});await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,errors,databaseWrites:0},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser?.close();await db.$disconnect();}
