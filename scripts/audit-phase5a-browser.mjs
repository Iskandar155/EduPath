// Read-only route smoke audit using existing isolated synthetic accounts only.
import { readIsolation, connectIsolation } from './phase4g-isolation.mjs';
import { createApp } from '../server/index.js';
import { createServer } from 'vite';
import { createServer as httpServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
const config=readIsolation(process.argv[2]);
if(!config.ready)throw Error('Ready isolated synthetic environment required');
const db=await connectIsolation(config),report={database:'ISOLATED_SYNTHETIC_ONLY',sqlWrites:0,pages:[],blockedMutations:[]};
const before={users:await db.user.count(),recommendations:await db.recommendation.count(),attempts:await db.assessmentAttempt.count()};
const app=createApp(db,{jwtSecret:randomBytes(48).toString('hex'),uploadsDir:'tmp/phase5a-uploads',courseRecommendationPreviewEnabled:true});
const backend=app.listen(0,'127.0.0.1');await once(backend,'listening');
const web=httpServer();
const vite=await createServer({define:{'import.meta.env.VITE_API_URL':JSON.stringify('/api')},server:{middlewareMode:true,hmr:{server:web},proxy:{'/api':{target:`http://127.0.0.1:${backend.address().port}`}}},appType:'spa'});
web.on('request',vite.middlewares).listen(0,'127.0.0.1');await once(web,'listening');
const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 for(const role of ['STUDENT','ADMIN']){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(60000);
  await page.addInitScript(()=>localStorage.setItem('edupath-assessment-language','en'));
  await page.route('**/api/**',route=>{
   const request=route.request(),path=new URL(request.url()).pathname;
   if(!['GET','HEAD','OPTIONS'].includes(request.method())&&path!=='/api/auth/login'&&path!=='/api/student/course-recommendations/preview'){
    report.blockedMutations.push({method:request.method(),path});return route.abort();
   }return route.continue();
  });
  let runtimeErrors=[],failedApi=[];
  page.on('pageerror',e=>runtimeErrors.push(e.name));
  page.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=400)failedApi.push({path:new URL(r.url()).pathname,status:r.status()});});
  const base=`http://127.0.0.1:${web.address().port}`,account=config.accounts.find(a=>a.role===role);
  await page.goto(base+'/login');await page.getByLabel('Email Address',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Login',exact:true}).click();await page.waitForURL(`**/${role.toLowerCase()}/dashboard`);
  const routes=role==='STUDENT'?['dashboard','profile','academic-results','career-assessment','universities','roadmap','history','favorites','settings']:['dashboard','students','academic-information','subject-packages','pathways','entry-requirements','catalogue','programmes','universities','settings','reports'];
  for(const path of routes){
   runtimeErrors=[];failedApi=[];
   await page.goto(`${base}/${role.toLowerCase()}/${path}`);await page.waitForLoadState('networkidle');
   const row={role,path,landedPath:new URL(page.url()).pathname,headings:await page.locator('h1,h2').allTextContents(),runtimeErrors:[...runtimeErrors],failedApi:[...failedApi],layout:[]};
   for(const width of [390,768,1440]){await page.setViewportSize({width,height:1000});await page.waitForTimeout(80);row.layout.push({width,horizontalOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)});}
   // No screenshot, entered value, account name, token or private row is published.
   row.headings=row.headings.filter(h=>!h.includes('Synthetic')&&!h.includes('@')).map(h=>h.slice(0,150));
   report.pages.push(row);
  }
  await context.close();
 }
 report.countsUnchanged=JSON.stringify(before)===JSON.stringify({users:await db.user.count(),recommendations:await db.recommendation.count(),attempts:await db.assessmentAttempt.count()});
 report.completed=true;
}catch(e){report.completed=false;report.error=e.name;process.exitCode=1;}
finally{await browser.close();await vite.close();await new Promise(r=>web.close(r));await new Promise(r=>backend.close(r));await db.$disconnect();mkdirSync('docs/phase5a',{recursive:true});writeFileSync('docs/phase5a/browser-route-evidence.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({completed:report.completed,pages:report.pages.length,blockedMutations:report.blockedMutations}));}
