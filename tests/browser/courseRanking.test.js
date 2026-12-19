// Real browser + real trained model + SELECT-only real catalogue.
// Auth, student grades and saves are isolated synthetic in-memory fixtures.
import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer as httpServer} from 'node:http';
import {once} from 'node:events';
import {createServer as viteServer} from 'vite';
import {PrismaClient} from '@prisma/client';
import {previewCourseRecommendations} from '../../server/courseRecommendation.js';
import {generateCourseRoadmap} from '../../server/courseRoadmap.js';
import {offeringInclude} from '../../server/catalogue.js';
import {referenceOfferingWhere} from '../../server/catalogueVisibility.js';
import {mockAttempt} from '../fixtures/courseRecommendation.js';

test('experimental browser: real model, legacy server control, exact offering, exploration, BM/EN and responsive layout', {timeout:240000}, async t=>{
 const prior=process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED='true';
 const prisma=new PrismaClient();t.after(async()=>{await prisma.$disconnect();if(prior===undefined)delete process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED;else process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=prior;});
 const rows=await prisma.programmeOffering.findMany({where:referenceOfferingWhere,include:offeringInclude,orderBy:{id:'asc'}});
 const db={programmeOffering:{findMany:async()=>structuredClone(rows)},assessmentAttempt:{findFirst:async()=>mockAttempt('BUSINESS_STUDIES')},
  academicResult:{findMany:async()=>['MATH','SCI','BI'].map((code,i)=>({id:i+1,grade:'A',subjectId:i+1,subject:{id:i+1,code,name:code}}))}};
 const server=httpServer();
 const vite=await viteServer({server:{middlewareMode:true,hmr:{server}},appType:'spa'});t.after(()=>vite.close());
 server.on('request',vite.middlewares).listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({headless:true,channel:'msedge'});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];let lastPreview,requests=[];
 page.setDefaultNavigationTimeout(60000); // Allow the same cold Vite start as coursePreview.
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{sessionStorage.setItem('edupath-token','SYNTHETIC-TEST');localStorage.setItem('edupath-assessment-language','en');});
 await page.route('**/api/**',async route=>{
  const req=route.request(),url=new URL(req.url());
  const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(url.pathname==='/api/student/reminders/unread'&&route.request().method()==='GET')return reply({count:0});
  if(url.pathname==='/api/auth/me')return reply({user:{id:101,name:'Synthetic browser fixture',role:'STUDENT',studentProfile:{formClass:'Form 3'}}});
  if(url.pathname.endsWith('/capabilities'))return reply({enabled:true,experimentalRankingAvailable:true,legacyPreviewRanking:true});
  if(url.pathname.endsWith('/preview')){const input=req.postDataJSON();requests.push(input);lastPreview=await previewCourseRecommendations(db,101,input);return reply({preview:lastPreview});}
  if(url.pathname.endsWith('/generate'))return reply({snapshot:await generateCourseRoadmap(db,101,req.postDataJSON())});
  return reply({message:'Unexpected mock request'},404);
 });
 await page.goto(`http://127.0.0.1:${server.address().port}/student/course-preview?mode=CUSTOM`);
 await page.getByLabel('Chosen field').waitFor();assert.equal(await page.getByRole('checkbox').count(),0);
 await page.getByLabel('Chosen field').selectOption('BUSINESS_STUDIES');await page.getByLabel('Destination level').selectOption('DIPLOMA');
 await page.locator('.cp-card').first().waitFor();
 await page.getByRole('heading',{name:'Experimental recommendations (1/3)'}).waitFor({timeout:45000});
 assert.equal(lastPreview.ranking.modelInvoked,true);assert.equal(lastPreview.courses[0].programmeId,64);
 await page.getByRole('button',{name:'Select this suggested offering'}).click();
 assert.equal(await page.locator('.cp-selection').getAttribute('data-selection-offering-id'),'1608');
 await page.getByRole('button',{name:'Generate Roadmap',exact:true}).click();
 await page.locator('[data-course-roadmap]').waitFor({timeout:45000});
 assert.match(await page.locator('[data-course-roadmap]').innerText(),/synthetic labels and draft mappings/);
 await page.locator('.cp-browse > summary').click();const other=page.locator('.cp-browse .cp-card').first();
 await other.getByRole('button',{name:'Select this course',exact:true}).click();
 const select=other.getByLabel('Select campus offering'),offering=await select.locator('option').nth(1).getAttribute('value');await select.selectOption(offering);
 assert.equal(await page.locator('.cp-selection').getAttribute('data-selection-offering-id'),offering);
 for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));}
 await page.getByRole('button',{name:'Bahasa Melayu',exact:true}).click();assert.match(await page.locator('.course-preview').innerText(),/label sintetik/);
 await page.getByRole('button',{name:'English',exact:true}).click();
 await page.getByRole('button',{name:'From Career Assessment',exact:true}).click();
 await page.getByRole('button',{name:'From Career Assessment',exact:true,pressed:true}).waitFor();
 assert.equal(await page.getByRole('checkbox').count(),0);
 assert.ok(requests.some(r=>r.mode==='CUSTOM'&&r.experimentalRanking));assert.deepEqual(errors,[]);
});
