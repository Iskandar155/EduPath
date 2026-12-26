// Browser/UI regression with explicit synthetic auth/API fixtures. No MySQL
// connection, database writes, real student account or mutation API is used.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const isAdmin=process.argv.includes('--admin'),prefix=isAdmin?'admin':'student';
const dir=`tmp/${prefix}-account-menu`,base='http://edupath.test:8080',checks=[],requests=[],errors=[];
const firstLabel=isAdmin?'Settings':'My Profile';
const labels=language=>language==='en'?(isAdmin?['Settings','Logout']:['My Profile','Settings','Logout']):(isAdmin?['Tetapan','Log Keluar']:['Profil Saya','Tetapan','Log Keluar']);
const avatar='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6xGkAAAAASUVORK5CYII=';
const user={id:999999,name:isAdmin?'Test Administrator Binti Ahmad':'Synthetic Student Example',role:isAdmin?'ADMIN':'STUDENT',status:'ACTIVE',email:'header-test@example.invalid',phone:'+12025550120',avatar,createdAt:'2026-01-01T00:00:00.000Z',studentProfile:isAdmin?null:{studentId:'TEST-HEADER',formClass:'3 Amanah'}};
const digest=async()=>createHash('sha256').update(await readFile('public/images/edupath-logo.jpg')).digest('hex');
let browser;
try{
 await mkdir(dir,{recursive:true});const before=await digest();
 const {chromium}=await import(process.env.EDUPATH_PLAYWRIGHT_MODULE ? pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href : 'playwright');browser=await chromium.launch({...(process.env.EDUPATH_BROWSER_PATH?{executablePath:process.env.EDUPATH_BROWSER_PATH}:{channel:'msedge'}),headless:true});const context=await browser.newContext({reducedMotion:'reduce'});
 await context.addInitScript(()=>{
  if(!sessionStorage.getItem('header-test-initialized')){sessionStorage.setItem('header-test-initialized','yes');sessionStorage.setItem('edupath-token','synthetic-header-test');localStorage.setItem('edupath-token','synthetic-header-test');}
  if(!localStorage.getItem('edupath-assessment-language'))localStorage.setItem('edupath-assessment-language','en');
 });
 await context.route('**/api/**',async route=>{
  const req=route.request(),url=new URL(req.url());requests.push({path:url.pathname,method:req.method()});assert.equal(req.method(),'GET','No mutation allowed');
  if(['/api/auth/me','/api/student/profile'].includes(url.pathname))return route.fulfill({json:{user}});
  if(isAdmin&&url.pathname==='/api/admin/dashboard')return route.fulfill({json:{metrics:{totalStudents:5,activeStudents:4,inactiveStudents:1,newRegistrations:2},trends:[{date:'2026-12-02',students:2,active:2}],activities:[],referenceCounts:{}}});
  if(!isAdmin&&url.pathname==='/api/student/reminders/unread')return route.fulfill({json:{recent:[],count:0}});
  throw Error('Unexpected endpoint: '+url.pathname);
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+(isAdmin?'/admin/dashboard':'/student/settings'));const trigger=page.locator('.account-trigger'),menu=page.getByRole('menu');await trigger.waitFor();
 assert.equal(await trigger.locator('strong').innerText(),user.name);assert.equal(await trigger.locator('small').innerText(),isAdmin?'System Admin':'3 Amanah');assert.equal(await trigger.locator('img').getAttribute('src'),avatar);
 await trigger.locator('img').evaluate(img=>img.decode());
 for(const target of ['.avatar','strong','small','.account-chevron']){
  await trigger.locator(target).click();await menu.waitFor();assert.equal(await trigger.getAttribute('aria-expanded'),'true');assert.equal(await menu.getByRole('menuitem').count(),labels('en').length);assert.deepEqual(await menu.getByRole('menuitem').allTextContents(),labels('en'));
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent),firstLabel);assert.ok((await trigger.locator('.account-chevron').getAttribute('class')).includes('is-open'));
  await page.keyboard.press('Escape');await menu.waitFor({state:'detached'});assert.ok(await trigger.evaluate(n=>n===document.activeElement));assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 }
 await trigger.click();await menu.waitFor();await trigger.click();await menu.waitFor({state:'detached'});assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.click();await menu.waitFor();await page.locator('.content h1').click();await menu.waitFor({state:'detached'});
 await trigger.focus();await page.keyboard.press('Enter');await menu.waitFor();await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),isAdmin?'Logout':'Settings');await page.keyboard.press('End');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Logout');await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),firstLabel);await page.keyboard.press('ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Logout');await page.keyboard.press('Home');assert.equal(await page.evaluate(()=>document.activeElement.textContent),firstLabel);
 await page.keyboard.press('Tab');await menu.waitFor({state:'detached'});assert.equal(await trigger.evaluate(n=>n===document.activeElement),false);
 await trigger.focus();await page.keyboard.press('ArrowUp');await menu.waitFor();assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Logout');await page.keyboard.press('Shift+Tab');await menu.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('title')),'Notifications');
 await trigger.focus();await page.keyboard.press('Space');await menu.waitFor();await page.keyboard.press('Space');await page.waitForURL(base+(isAdmin?'/admin/settings':'/student/profile'));await page.locator(isAdmin?'.settings-card':'.profile-form').waitFor();assert.equal(await menu.count(),0);
 await trigger.click();assert.equal(await menu.getByRole('menuitem',{name:'Settings',exact:true}).getAttribute('href'),`/${prefix}/settings`);await menu.getByRole('menuitem',{name:'Settings',exact:true}).click();await page.waitForURL(base+`/${prefix}/settings`);assert.equal(await menu.count(),0);
 checks.push({avatarNameRoleChevronClickable:true,clickToggles:true,correctIdentity:true,outsideAndEscapeClose:true,focusRestored:true,arrowHomeEndAndWrap:true,tabExits:true,enterAndSpace:true,existingRoutesOnly:true});
 if(isAdmin){await page.goto(base+'/admin/dashboard');await page.locator('.charts-grid').waitFor();}
 for(const language of ['en','bm'])for(const width of [320,360,480,640,768,1024,1440]){
  await page.mouse.move(0,0);await page.evaluate(language=>{localStorage.setItem('edupath-assessment-language',language);window.dispatchEvent(new Event('edupath-language'));},language);await page.setViewportSize({width,height:800});await page.reload();await trigger.waitFor();await trigger.click();await menu.waitFor();
  await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1,{},{timeout:5000}).catch(()=>{});
  assert.deepEqual(await menu.getByRole('menuitem').allTextContents(),labels(language));
  const box=await menu.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width&&box.y>=0&&box.y+box.height<=800);
  if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)){
   await page.screenshot({path:`${dir}/overflow-${language}-${width}.png`});
   console.log('Overflow diagnostic',JSON.stringify({language,width,elements:await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,rows:[...document.querySelectorAll('body *')].filter(n=>{const r=n.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1;}).slice(0,16).map(n=>({tag:n.tagName,className:n.getAttribute('class'),right:n.getBoundingClientRect().right,width:n.getBoundingClientRect().width,parent:n.parentElement?.className}))}))}));
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // Hit testing confirms the menu is not hidden underneath page content.
  assert.ok(await menu.evaluate(n=>[...n.querySelectorAll('[role=menuitem]')].every(item=>{const r=item.getBoundingClientRect();return item.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})));
  for(const item of await menu.getByRole('menuitem').all())assert.ok((await item.boundingBox()).height>=44);
  await page.screenshot({path:`${dir}/${language}-${width}.png`});await page.keyboard.press('Escape');checks.push({language,width,insideViewport:true,aboveContent:true,touchTargets:true});
 }
 await page.evaluate(()=>{localStorage.setItem('edupath-assessment-language','en');window.dispatchEvent(new Event('edupath-language'));});await trigger.click();await menu.getByRole('menuitem',{name:'Logout',exact:true}).click();await page.waitForURL(base+'/login');
 assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('edupath-token'),sessionStorage.getItem('edupath-token')]),[null,null]);await page.goto(base+`/${prefix}/settings`);await page.waitForURL(base+'/login');
 assert.deepEqual(errors,[]);assert.equal(await digest(),before);checks.push({existingLogoutClearsBothStores:true,loginRedirect:true,protectedRouteAfterLogout:true,noBrowserErrors:true,logoUnchanged:true,noDatabaseAccess:true});
 await writeFile(dir+'/tests.json',JSON.stringify({passed:true,role:user.role,checks,readOnlyRequests:requests.length},null,2));console.log(JSON.stringify({passed:true,role:user.role,checks}));
}finally{await browser?.close();}
