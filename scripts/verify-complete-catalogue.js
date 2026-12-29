// Exhaustive, read-only live Prisma -> authenticated API -> shared React audit.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {offeringInclude,hash,verifiedOptions} from '../server/catalogue.js';
import {programmeCompleteness,studentVisibleOffering,displayRequirements,catalogueFacts,meaningfulText,meaningfulDuration} from '../shared/catalogueCompleteness.js';
import {protectedState} from './catalogue-audit-lib.js';
const {db, fixtureKey} = await fixtureDatabase();
const dir='docs/catalogue-finalisation-2026-11-17',base='http://127.0.0.1:5275';let vite;
try{
 const baseline=JSON.parse(await fs.readFile(dir+'/before.json','utf8')),old=JSON.parse(await fs.readFile(dir+'/baseline-requirements.json','utf8'));
 assert.deepEqual(await protectedState(db),baseline.protected,'Student data/history changed');
 const existing=await db.programmeEntryRequirement.findMany({where:{id:{in:old.map(r=>r.id)}},orderBy:{id:'asc'}});
 assert.equal(hash(JSON.parse(JSON.stringify(existing))),hash(old),'Existing entry requirements changed');
 const all=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}),visible=all.filter(studentVisibleOffering);
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}}),token=await fixtureSession(db,user.id,fixtureKey);
 let requests=0;const get=async(path,status=200)=>{const r=await fetch(base+'/api'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(60000)});requests++;assert.equal(r.status,status,path);return r.json();};
 const courses=[],summary=[];
 for(const provider of ['UiTM','UPSI','UTHM','UTM']){
  const expected=visible.filter(o=>o.programme.provider.code===provider),got=[];
  let pages=1;for(let page=1;page<=pages;page++){const result=await get(`/courses?provider=${provider}&page=${page}`);pages=result.pages;got.push(...result.courses);}
  assert.deepEqual(got.map(o=>o.id),expected.map(o=>o.id));courses.push(...got);summary.push({provider,offerings:got.length,programmes:new Set(got.map(o=>o.programmeId)).size});
 }
 vite=await createServer({server:{middlewareMode:true},appType:'custom'});const View=(await vite.ssrLoadModule('/src/StudentProgrammeView.jsx')).default;
 const checked=[];
 for(let offset=0;offset<courses.length;offset+=4){await Promise.all(courses.slice(offset,offset+4).map(async c=>{
  const raw=all.find(o=>o.id===c.id),detail=(await get('/courses/'+c.id+'?view=planning')).course;
  assert.deepEqual(detail,c);assert.equal(c.completeness.visibility,'VISIBLE');assert.deepEqual(c.completeness.missing,[]);
  assert.ok(meaningfulText(c.programme.name)&&meaningfulText(c.facts.campus)&&meaningfulDuration(c.facts.duration)&&c.requirements.length);
  assert.equal(c.facts.campus,catalogueFacts(raw).campus);assert.equal(c.facts.duration,catalogueFacts(raw).duration);
  assert.deepEqual(c.requirements.map(r=>r.id).sort((a,b)=>a-b),displayRequirements(raw).map(r=>r.id).sort((a,b)=>a-b));
  for(const lang of ['en','bm']){
   const dom=load(renderToStaticMarkup(React.createElement(View,{course:c,t:lang==='en'?((bm,en)=>en):((bm)=>bm)})));
   assert.equal(dom('[data-programme-field]').length,4);
   assert.ok(dom('[data-programme-field=campus]').text().includes(c.facts.campus));
   for(const field of ['campus','duration','requirements'])assert.doesNotMatch(dom(`[data-programme-field=${field}]`).text(),/^(?:Campus|Duration|Entry Requirements)?\s*(?:Not available|Unknown|N\/A|TBD|Placeholder|Unspecified)\s*$/i);
   assert.ok(dom('[data-qualification-route]').length>0);
   for(const r of c.requirements)assert.ok(dom('[data-programme-field=requirements]').text().includes(r.conditions.officialText));
  }
  checked.push({offeringId:c.id,programmeId:c.programmeId,passed:true});
 }));if(offset%80===0)console.log('Catalogue API + BM/EN React',Math.min(offset+4,courses.length),'/',courses.length);}
 const excluded=[];for(const o of all.filter(o=>!studentVisibleOffering(o))){await get('/courses/'+o.id,404);excluded.push(o.id);}
 for(const endpoint of ['/catalogue','/student/entry-requirements']){
  const seen=[];let pages=1;for(let page=1;page<=pages;page++){const r=await get(endpoint+'?page='+page);pages=r.pages;for(const o of r.offerings){assert.equal(programmeCompleteness(o).visibility,'VISIBLE');seen.push(o.id);}}
  assert.deepEqual(seen.sort((a,b)=>a-b),visible.map(o=>o.id).sort((a,b)=>a-b),endpoint);
 }
 for(const u of (await get('/universities')).universities){for(const p of u.programmes){assert.ok(meaningfulText(p.campus)&&meaningfulDuration(p.duration)&&p.requirements.length);}assert.equal(u.programmeCount,summary.find(s=>s.provider===u.universityCode).programmes);}
 const options=await verifiedOptions(db,{programmeFields:[...new Set(visible.map(o=>o.programme.fieldOfStudy))]},null);
 assert.ok(options.length);assert.ok(options.every(studentVisibleOffering));
 assert.equal((await verifiedOptions(db,{programmeFields:['NONEXISTENT_AUDIT_FIELD']},null)).length,0);
 const endpoints=[];for(const url of ['http://localhost:5173','http://localhost:4000/api/health',base,base+'/api/health']){const r=await fetch(url);assert.equal(r.status,200);if(!url.endsWith('health')){const html=await r.text();assert.match(html,/id="root"/);assert.doesNotMatch(html,/Laravel/);}endpoints.push({url,status:r.status});}
 await db.$disconnect();await db.$connect();assert.deepEqual(await protectedState(db),baseline.protected);
 const result={passed:true,requests,summary,checked,excludedOfferingIds:excluded,sharedReactRenders:checked.length*2,oldRequirementsUnchanged:old.length,protectedDataUnchanged:true,reconnected:true,decisionTreeCandidateCount:options.length,emptyFieldHandled:true,endpoints};
 await fs.writeFile(dir+'/verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,requests,summary,oldRequirementsUnchanged:old.length}));
}finally{await vite?.close();await db.$disconnect();}
