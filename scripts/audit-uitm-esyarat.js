// Read-only source -> MySQL -> API -> shared Universities/Roadmap renderer audit.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {auditCatalogue} from './catalogue-audit-lib.js';
import {uitmProtectedState} from './uitm-enrichment-safety.js';
import {hash} from '../server/catalogue.js';
import {publicCourse} from '../server/courseDetails.js';
import {legacyReference} from '../server/catalogueVisibility.js';
const dir='docs/uitm-esyarat-2026-11-08';
const {db, fixtureKey} = await fixtureDatabase();
const base='http://127.0.0.1:5275';let vite;
const read=async f=>JSON.parse(await fs.readFile(dir+'/'+f,'utf8'));
try{
 const before=await read('before.json'),m=await read('preview.json'),after=JSON.parse(JSON.stringify(await auditCatalogue(db)));
 assert.deepEqual(await uitmProtectedState(db),m.protectedState,'Other universities or student data changed');
 assert.equal(after.totals.programmes,before.totals.programmes);
 assert.equal(after.totals.offerings,before.totals.offerings+m.campusOfferings.length);
 assert.equal(after.totals.requirements,before.totals.requirements+m.requirements.length);
 for(const p of before.programmes){const a=after.programmes.find(q=>q.id===p.id);for(const k of ['name','officialCode','internalCode','level','status','relationships'])assert.deepEqual(a[k],p[k]);}
 for(const o of before.offerings){const a=after.offerings.find(q=>q.id===o.id);for(const [k,v]of Object.entries(o.facts))if(v!=null)assert.deepEqual(a.facts[k],v);for(const r of o.requirements)assert.deepEqual(a.requirements.find(q=>q.id===r.id),r);}
 for(const r of m.facts){const o=after.offerings.find(o=>o.id===r.offeringId);for(const [k,v]of Object.entries(r.facts)){assert.equal(o.facts[k],v);assert.deepEqual(o.provenance[k],r.provenance);}}
 for(const r of m.requirements){const o=after.offerings.find(o=>o.id===r.offeringId),rows=o.requirements.filter(q=>q.qualificationRoute===r.requirement.qualificationRoute&&q.scope===r.requirement.scope);assert.equal(rows.length,1);assert.deepEqual(rows[0].conditions,r.requirement.conditions);}
 for(const r of m.campusOfferings){const rows=after.offerings.filter(o=>o.identityKey===r.identityKey);assert.equal(rows.length,1);assert.equal(rows[0].facts.campus,r.campus);assert.equal(rows[0].facts.duration,r.duration);if(r.duration)assert.equal(rows[0].provenance.duration.sourceUrl,r.durationSource.url);}
 for(const r of m.campusMapping){const rows=after.offerings.filter(o=>o.programmeId===r.programmeId);assert.ok(rows.some(o=>r.existingOfferingId?o.id===r.existingOfferingId:o.facts.campus===r.name),'Missing extracted campus '+r.code+'/'+r.name);}
 for(const r of m.mapping){const rows=after.offerings.filter(o=>o.programmeId===r.programmeId);for(const route of r.routes)assert.ok(rows.some(o=>o.requirements.some(q=>q.qualificationRoute===route&&q.scope==='PROGRAMME_SPECIFIC')),'Missing extracted route '+r.code+'/'+route);}
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}}),token=await fixtureSession(db,user.id,fixtureKey);
 const get=async path=>{const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(60000)});assert.equal(r.status,200,path);return r.json();};
 const endpoints=[];for(const url of ['http://localhost:5173','http://localhost:4000/api/health',base,base+'/api/health']){const r=await fetch(url);assert.equal(r.status,200);if(!url.endsWith('health')){const text=await r.text();assert.match(text,/id="root"/);assert.doesNotMatch(text,/Laravel/);}endpoints.push({url,status:r.status});}
 const courses=[];let page=1,pages=1;do{const r=await get('/api/courses?provider=UiTM&view=planning&page='+page);pages=r.pages;courses.push(...r.courses);page++;}while(page<=pages);
 assert.equal(new Set(courses.map(c=>c.id)).size,courses.length);
 vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});const View=(await vite.ssrLoadModule('/src/StudentProgrammeView.jsx')).default;
 const checks=[];
 for(let start=0;start<courses.length;start+=4){await Promise.all(courses.slice(start,start+4).map(async c=>{
  const {course:d}=await get('/api/courses/'+c.id+'?view=planning');for(const key of ['facts','requirements','campuses','relatedOfferings'])assert.equal(hash(d[key]),hash(c[key]),'List/detail mismatch '+c.id+'/'+key);
  const row=after.offerings.find(o=>o.id===c.id);if(row){assert.deepEqual(c.facts,row.facts);assert.equal(hash([...c.requirements].sort((a,b)=>a.id-b.id)),hash([...row.requirements].sort((a,b)=>a.id-b.id)));}
  for(const lang of ['en','bm']){
   const t=lang==='en'?((bm,en)=>en):(bm=>bm),dom=load(renderToStaticMarkup(React.createElement(View,{course:c,t})));
   assert.equal(dom('[data-programme-field]').length,4);assert.equal(dom('h3').text(),c.programme.name);
   if(c.facts.campus)assert.ok(dom('[data-programme-field=campus]').text().includes(c.facts.campus));else for(const x of c.campuses)assert.ok(dom('[data-programme-field=campus]').text().includes(x.name));
   for(const r of c.requirements)assert.ok(dom.text().includes(r.conditions.officialText),'Hidden own requirement '+r.id);
   const keys=new Set(c.requirements.map(r=>r.qualificationRoute+':'+r.scope));for(const ref of c.relatedOfferings)for(const r of ref.requirements)if(!keys.has(r.qualificationRoute+':'+r.scope))assert.ok(dom.text().includes(r.conditions.officialText),'Hidden related requirement '+r.id);
   assert.doesNotMatch(dom.text(),/PENDING_VERIFICATION|PENDING_REVIEW/);
  }
  checks.push({offeringId:c.id,programmeId:c.programmeId,apiAndSharedReact:true});
 }));if(start%80===0)console.log('UiTM API/render checked',Math.min(start+4,courses.length),'/',courses.length);}
 const legacy=await db.degreeProgramme.findMany({where:{id:{in:after.programmes.filter(p=>p.university==='UiTM'&&!p.offeringIds.length).map(p=>p.id)}},include:{provider:true,university:true}});
 const availability=(a,p)=>{const rows=a.offerings.filter(o=>o.programmeId===p.id),old=legacy.find(l=>l.id===p.id);return{campus:rows.some(o=>o.facts.campus),duration:rows.some(o=>o.facts.duration)||!!(old&&publicCourse(legacyReference(old)).facts.duration),requirements:rows.some(o=>o.requirements.some(r=>r.scope==='PROGRAMME_SPECIFIC'))};};
 const programmes=after.programmes.filter(p=>p.university==='UiTM').map(p=>{
  const fields=availability(after,p),previous=availability(before,before.programmes.find(q=>q.id===p.id)),rows=after.offerings.filter(o=>o.programmeId===p.id);
  if(p.visible)assert.ok(courses.some(c=>c.programmeId===p.id),'Programme absent from API '+p.id);
  const missing=Object.keys(fields).filter(k=>!fields[k]);
  return{programmeId:p.id,code:p.officialCode,name:p.name,level:p.level,visible:p.visible,previous,available:fields,missing,sourcePDF:m.mapping.find(x=>x.programmeId===p.id)?.source.url||null,campuses:[...new Set(rows.map(o=>o.facts.campus).filter(Boolean))],durations:[...new Set(rows.map(o=>o.facts.duration).filter(Boolean))],requirements:rows.reduce((n,o)=>n+o.requirements.length,0),apiOfferingIds:courses.filter(c=>c.programmeId===p.id).map(c=>c.id),offeringGaps:rows.map(o=>({id:o.id,missingOwnFacts:['campus','duration'].filter(k=>!o.facts[k]).concat(o.requirements.some(r=>r.scope==='PROGRAMME_SPECIFIC')?[]:['requirements']),note:'Related programme references remain labelled; no intake allocation or eligibility inheritance.'})).filter(o=>o.missingOwnFacts.length)};
 });
 const counts=(rows,key)=>({programmes:rows.length,missingCampus:rows.filter(p=>!p[key].campus).length,missingDuration:rows.filter(p=>!p[key].duration).length,missingRequirements:rows.filter(p=>!p[key].requirements).length});
 const result={generatedAt:new Date().toISOString(),passed:true,scope:'All UiTM programmes, including legacy and archived records; programme-level reference availability is NOT intake eligibility.',before:counts(programmes,'previous'),after:counts(programmes,'available'),visibleAfter:counts(programmes.filter(p=>p.visible),'available'),added:{durationFacts:m.facts.length,campusOfferings:m.campusOfferings.length,requirements:m.requirements.length},protectedDataUnchanged:true,existingRequirementsUnchanged:before.totals.requirements,endpoints,checkedOfferings:checks.length,reactRenders:checks.length*2,checks,programmes};
 await fs.writeFile(dir+'/after.json',JSON.stringify(after,null,2));await fs.writeFile(dir+'/verification.json',JSON.stringify(result,null,2));await fs.writeFile(dir+'/remaining.json',JSON.stringify(programmes.filter(p=>p.missing.length),null,2));
 console.log(JSON.stringify({...result,checks:undefined,programmes:undefined},null,2));
}finally{await vite?.close();await db.$disconnect();}
