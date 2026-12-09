// Real rendered pages with synthetic read-only API fixtures; no database access.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const dir='docs/button-contrast',base='http://edupath.test:8080',checks=[],errors=[];
const user={id:999999,name:'Contrast Test Student',role:'STUDENT',status:'ACTIVE',studentProfile:{formClass:'Test class'}};
const plan={field:'ENGINEERING',mode:'RECOMMENDED',packages:[],postSpm:[],degrees:[],careers:[],connections:[],qualificationGateways:[],targets:[],missingCurrentSubjects:[],unavailableLevels:[],ranking:{method:'Synthetic UI fixture'}};
const roadmaps={revision:'test',academics:[],prediction:{status:'CLASSIFIED',field:'ENGINEERING',version:'UI fixture',features:{},path:[],missingSubjects:[]},recommended:plan,interest:null};
function luminance(rgb){const values=rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
function contrast(fg,bg){const a=luminance(fg),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
async function inspect(locator){return locator.evaluate(n=>{const s=getComputedStyle(n);return {color:s.color,background:s.backgroundColor,opacity:s.opacity,fill:s.webkitTextFillColor,fontWeight:s.fontWeight,decoration:s.textDecorationLine,radius:s.borderRadius,padding:s.padding,text:n.textContent,icon:getComputedStyle(n.querySelector('svg')).color};});}
let browser,failRoadmap=false;
try{
 await mkdir(dir,{recursive:true});const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({reducedMotion:'reduce'});
 await context.addInitScript(()=>{sessionStorage.setItem('edupath-token','synthetic-contrast-token');if(!localStorage.getItem('edupath-assessment-language'))localStorage.setItem('edupath-assessment-language','en');});
 await context.route('**/api/**',async route=>{const req=route.request(),p=new URL(req.url()).pathname;assert.equal(req.method(),'GET','No mutation permitted');
  if(p==='/api/auth/me')return route.fulfill({json:{user}});
  if(p==='/api/student/roadmaps')return route.fulfill({json:{snapshots:[]}});
  if(p==='/api/student/roadmaps/current')return failRoadmap?route.fulfill({status:503,json:{message:'Contrast test failure'}}):route.fulfill({json:{roadmaps}});
  if(p==='/api/student/dashboard')return route.fulfill({json:{statistics:{results:0,favorites:0,recommendations:0,assessmentCompleted:0,assessmentAttempts:0,assessmentProgress:0,profileProgress:0,profileFieldsFilled:0,profileFieldsTotal:7},latestRecommendations:[],tasks:[]}});
  throw Error('Unexpected API '+p);
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/student/roadmap');const button=page.locator('.field-summary a.button');await button.waitFor();
 if(process.argv.includes('--diagnose')){const style=await inspect(button);console.log(JSON.stringify({before:style,contrast:contrast(style.color,style.background)}));assert.equal(style.color,style.background);}
 else{
  for(const scheme of ['light','dark'])for(const language of ['en','bm'])for(const width of [360,768,1440]){
   await page.emulateMedia({colorScheme:scheme});await page.setViewportSize({width,height:900});await page.evaluate(language=>localStorage.setItem('edupath-assessment-language',language),language);await page.goto(base+'/student/roadmap');await button.waitFor();await page.mouse.move(0,0);
   const normal=await inspect(button);assert.equal(normal.text,language==='en'?'Explore Roadmap':'Terokai Roadmap');assert.equal(normal.color,'rgb(255, 255, 255)');assert.equal(normal.background,'rgb(37, 99, 235)');assert.equal(normal.opacity,'1');assert.equal(normal.fill,normal.color);assert.equal(normal.icon,normal.color);assert.equal(normal.decoration,'none');assert.ok(Number(normal.fontWeight)>=600);assert.ok(contrast(normal.color,normal.background)>=4.5);assert.equal(await button.getAttribute('href'),'#education-journey-start');
   await button.hover();const hover=await inspect(button);assert.equal(hover.color,normal.color);assert.ok(contrast(hover.color,hover.background)>=4.5);await button.focus();assert.ok(await button.evaluate(n=>getComputedStyle(n).outlineStyle!=='none'));await page.locator('.field-summary').screenshot({path:`${dir}/field-${scheme}-${language}-${width}.png`});
   await button.press('Enter');assert.equal(new URL(page.url()).hash,'#education-journey-start');assert.ok(await page.locator('#education-journey-start').evaluate(n=>{const r=n.getBoundingClientRect();return r.top>=-1&&r.top<innerHeight;}));
   assert.equal(await page.locator('.education-roadmap a[href="/student/academic-results"]').first().evaluate(n=>getComputedStyle(n).color),'rgb(37, 99, 235)');
   await page.goto(base+'/student/dashboard');const dashboard=page.locator('.sd-primary');await dashboard.waitFor();const ds=await inspect(dashboard);assert.equal(ds.color,'rgb(255, 255, 255)');assert.ok(contrast(ds.color,ds.background)>=4.5);await dashboard.hover();assert.ok(contrast((await inspect(dashboard)).color,(await inspect(dashboard)).background)>=4.5);await dashboard.click();await page.waitForURL(base+'/student/roadmap');await button.waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checks.push({scheme,language,width,normalContrast:Number(contrast(normal.color,normal.background).toFixed(2)),whiteLabelAndIcon:true,hoverAndFocus:true,anchorNavigation:true,dashboardNavigation:true});
  }
  // The same generic link rule must not override the existing outline retry button.
  failRoadmap=true;await page.reload();const retry=page.locator('.form-error button.button');await retry.waitFor();const retryColors=await retry.evaluate(n=>{const s=getComputedStyle(n);return [s.color,s.backgroundColor];});assert.ok(contrast(...retryColors)>=4.5);failRoadmap=false;await retry.click();await button.waitFor();
  assert.deepEqual(errors,[]);await writeFile(dir+'/tests.json',JSON.stringify({passed:true,checks,retryContrast:true,noBrowserErrors:true,noDatabaseAccess:true},null,2));console.log(JSON.stringify({passed:true,checks:checks.length,minimumContrast:Math.min(...checks.map(c=>c.normalContrast)),retryContrast:true,noBrowserErrors:true,noDatabaseAccess:true}));
 }
}finally{await browser?.close();}
