// Read-only, complete live DB -> list/detail API -> shared React coverage.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {auditCatalogue,universities} from './catalogue-audit-lib.js';
import {hash} from '../server/catalogue.js';
import {publicCourse} from '../server/courseDetails.js';
import {legacyReference} from '../server/catalogueVisibility.js';
import {programmeDuration} from '../src/studentProgramme.js';
const dir='docs/bulk-completion-2026-11-07';
const {db, fixtureKey} = await fixtureDatabase();
const base='http://127.0.0.1:5275';let vite;
const read=async f=>JSON.parse(await fs.readFile(dir+'/'+f,'utf8'));
try{
 const before=await read('before.json'),m=await read('bulk-preview.json');
 const after=JSON.parse(JSON.stringify(await auditCatalogue(db)));
 assert.deepEqual(after.protectedState,before.protectedState,'Student/history changed');
 assert.equal(after.totals.programmes,466);
 assert.equal(after.totals.offerings,before.totals.offerings+m.campusOfferings.length);
 const addedRequirements=m.requirements.length+m.campusOfferings.reduce((n,o)=>n+o.requirements.length,0);
 assert.equal(after.totals.requirements,before.totals.requirements+addedRequirements);
 for(const p of before.programmes){const a=after.programmes.find(q=>q.id===p.id);for(const key of ['name','internalCode','status','sourceIdentity','relationships','level'])assert.deepEqual(a[key],p[key]);assert.equal(a.officialCode,m.identities.find(q=>q.programmeId===p.id)?.officialCode||p.officialCode);}
 for(const o of before.offerings){const a=after.offerings.find(q=>q.id===o.id);for(const key of ['identityKey','academicSession','intake','studyMode','status','source'])assert.deepEqual(a[key],o[key]);for(const [k,v]of Object.entries(o.facts))if(v)assert.deepEqual(a.facts[k],v);for(const r of o.requirements)assert.deepEqual(a.requirements.find(q=>q.id===r.id),r);}
 for(const f of m.facts){const a=after.offerings.find(o=>o.id===f.offeringId);for(const [k,v]of Object.entries(f.facts)){assert.equal(a.facts[k],v);assert.deepEqual(a.provenance[k],f.provenance);}}
 const matchRequirement=(o,r)=>{const rows=o.requirements.filter(q=>q.qualificationRoute===r.qualificationRoute&&q.scope===r.scope);assert.equal(rows.length,1);assert.deepEqual(rows[0].conditions,r.conditions);assert.equal(rows[0].sourceUrl,r.sourceUrl);};
 const correction=JSON.parse(await fs.readFile(dir+'/bgs-correction-preview.json','utf8'));
 for(const r of m.requirements){const fixed=correction.changes.find(c=>c.offeringId===r.offeringId&&c.requirement.qualificationRoute===r.requirement.qualificationRoute&&c.requirement.scope===r.requirement.scope);matchRequirement(after.offerings.find(o=>o.id===r.offeringId),(fixed||r).requirement);}
 for(const r of m.campusOfferings){const rows=after.offerings.filter(o=>o.identityKey===r.identityKey);assert.equal(rows.length,1);assert.equal(rows[0].facts.campus,r.campus);assert.equal(rows[0].studyMode,r.studyMode);for(const q of r.requirements)matchRequirement(rows[0],q);}
 for(const row of m.mapping){const os=after.offerings.filter(o=>o.programmeId===row.programmeId);for(const route of row.routes)assert.ok(os.some(o=>o.requirements.some(r=>r.qualificationRoute===route&&r.scope==='PROGRAMME_SPECIFIC')),`Extracted route missing ${row.programmeId}/${route}`);}
 assert.equal(await db.programmeImportLog.count({where:{mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash:m.manifestHash}}),1);
 const student=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(student);
 const token=await fixtureSession(db,student.id,fixtureKey);
 const get=async path=>{const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,path);return r.json();};
 const endpoints=[];for(const url of ['http://localhost:5173','http://localhost:4000/api/health',base,base+'/api/health']){const r=await fetch(url);assert.equal(r.status,200);if(!url.endsWith('health')){const body=await r.text();assert.match(body,/id="root"/);assert.doesNotMatch(body,/Laravel/);}endpoints.push({url,status:r.status});}
 vite=await createServer({server:{middlewareMode:true},appType:'custom'});const View=(await vite.ssrLoadModule('/src/StudentProgrammeView.jsx')).default;
 const api=[],courses=[];
 for(const provider of universities){let page=1,pages=1;do{const result=await get('/api/courses?provider='+provider+'&page='+page+'&view=planning');pages=result.pages;courses.push(...result.courses);page++;}while(page<=pages);api.push({provider,pages});}
 assert.equal(new Set(courses.map(c=>c.id)).size,courses.length);
 const checked=[];
 for(let start=0;start<courses.length;start+=6){await Promise.all(courses.slice(start,start+6).map(async c=>{
  const {course:detail}=await get('/api/courses/'+c.id+'?view=planning');
  for(const key of ['facts','campuses','requirements','relatedOfferings'])assert.equal(hash(detail[key]),hash(c[key]),'List/detail mismatch '+c.id+'/'+key);
  const o=after.offerings.find(o=>o.id===c.id);if(o){assert.deepEqual(c.facts,o.facts);assert.equal(hash([...c.requirements].sort((a,b)=>a.id-b.id)),hash([...o.requirements].sort((a,b)=>a.id-b.id)));}
  for(const language of ['en','bm']){
   const t=language==='en'?((bm,en)=>en):((bm)=>bm),dom=load(renderToStaticMarkup(React.createElement(View,{course:c,t})));
   assert.deepEqual(dom('[data-programme-field]').map((i,e)=>dom(e).attr('data-programme-field')).get(),['name','campus','duration','requirements']);assert.equal(dom('h3').text(),c.programme.name);
   if(c.facts.campus)assert.ok(dom('[data-programme-field=campus]').text().includes(c.facts.campus));else for(const campus of c.campuses)assert.ok(dom('[data-programme-field=campus]').text().includes(campus.name));
   if(c.facts.duration)assert.ok(dom('[data-programme-field=duration]').text().includes(programmeDuration(c,t)));
   for(const r of c.requirements)if(r.conditions.officialText?.trim())assert.ok(dom('[data-programme-field=requirements]').text().includes(r.conditions.officialText),`Hidden conditions ${c.id}/${r.id}`);
   const own=new Set(c.requirements.map(r=>r.qualificationRoute+':'+r.scope));for(const related of c.relatedOfferings)for(const r of related.requirements)if(!own.has(r.qualificationRoute+':'+r.scope)&&r.conditions.officialText?.trim())assert.ok(dom.text().includes(r.conditions.officialText),'Hidden sibling evidence '+c.id+'/'+r.id);
   assert.doesNotMatch(dom.text(),/PENDING_VERIFICATION|PENDING_REVIEW/);
  }
  checked.push({offeringId:c.id,programmeId:c.programmeId,databaseListDetailAndReact:true,languages:['bm','en']});
 }));if(start%60===0)console.log('Verified API and React',Math.min(start+6,courses.length),'/',courses.length);}
 for(const p of after.programmes)if(p.visible)assert.ok(courses.some(c=>c.programmeId===p.id),'Missing programme API '+p.id);
 const excluded=after.programmes.filter(p=>!p.visible);for(const p of excluded){assert.ok(!courses.some(c=>c.programmeId===p.id));for(const id of p.offeringIds){const res=await fetch(base+'/api/courses/'+id,{headers:{Authorization:'Bearer '+token}});assert.equal(res.status,404);}}
 const legacy=await db.degreeProgramme.findMany({where:{id:{in:after.programmes.filter(p=>!p.offeringIds.length).map(p=>p.id)}},include:{provider:true,university:true}});
 function programmeData(a,p){const rows=a.offerings.filter(o=>o.programmeId===p.id),lf=legacy.find(l=>l.id===p.id);return {campuses:[...new Set(rows.map(o=>o.facts.campus).filter(Boolean))],durations:[...new Set([...rows.map(o=>o.facts.duration),...(lf?[publicCourse(legacyReference(lf)).facts.duration]:[])].filter(Boolean))],specificRequirements:rows.flatMap(o=>o.requirements).filter(r=>r.scope==='PROGRAMME_SPECIFIC'),rows};}
 const programmes=after.programmes.map(p=>{
  const {campuses,durations,specificRequirements,rows}=programmeData(after,p),old=before.programmes.find(q=>q.id===p.id),prior=programmeData(before,old);
  const missing=[];if(!campuses.length)missing.push('campus');if(!durations.length)missing.push('duration');if(!specificRequirements.length)missing.push('requirements');
  const reasons=missing.map(field=>{
   if(!p.sourceIdentity||[19,20,21,22,288].includes(p.id))return{field,code:'C',reason:p.id===22?'Previously archived duplicate sample; official retained programme is ID 326. History preserved.':'No unambiguous current official award/code match; not replaced with a similarly named programme.'};
   if(p.university==='UiTM')return{field,code:'B',reason:'Official programme PDF could not be retrieved: direct UiTM origins timed out and legacy Drive links require access. See uitm-source-checks.json; no missing value invented.',url:p.officialCode?`https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-${p.officialCode}.pdf`:p.sourceIdentity?.split('#')[0]};
   return{field,code:{campus:'D',duration:'E',requirements:'F'}[field],reason:field==='campus'?'Available programme source does not establish the teaching campus for this programme/mode; university contact address is insufficient.':field==='duration'?'No supported duration for this exact award/mode in retrieved sources.':p.id===332?'IoT brochure has duration but no entry criteria; study page links to Electronic Engineering criteria, which must not be copied.':p.id===361?'Software Engineering faculty page confirms duration but provides no specific criteria; study page contains erroneous Civil Engineering links.':p.id===341?'Furniture Design and Manufacturing management award is distinct from the Technology in Furniture award; no matching specific entry criteria were found.':'No programme-specific criteria for this exact award in retrieved sources.'};
  });
  const offeringGaps=rows.map(o=>({id:o.id,mode:o.studyMode,campus:o.facts.campus,missing:['campus','duration'].filter(k=>!o.facts[k]).concat(o.requirements.some(r=>r.scope==='PROGRAMME_SPECIFIC')?[]:['requirements'])})).filter(o=>o.missing.length);
  return{id:p.id,university:p.university,name:p.name,code:p.officialCode,visible:p.visible,campuses,durations,specificRequirementRows:specificRequirements.length,missing,reasons,offeringGaps,newlyHasAllThreeFields:!missing.length&&(!prior.campuses.length||!prior.durations.length||!prior.specificRequirements.length),sourceUrls:[...new Set(rows.flatMap(o=>[o.source?.url,...Object.values(o.provenance).map(p=>p.sourceUrl),...o.requirements.map(r=>r.sourceUrl)]).filter(Boolean))]};
 });
 const summaries=rows=>universities.map(university=>{const ps=rows.filter(p=>p.university===university);return{university,total:ps.length,missingCampus:ps.filter(p=>!p.campuses.length).length,missingDuration:ps.filter(p=>!p.durations.length).length,missingRequirements:ps.filter(p=>!p.specificRequirementRows).length};});
 assert.equal((await fetch(base+'/api/courses')).status,401);
 const report={generatedAt:new Date().toISOString(),passed:true,databaseWrites:0,totalRecordsReviewed:after.totals.programmes,summary:summaries(programmes),visibleSummary:summaries(programmes.filter(p=>p.visible)),added:{campusValues:m.facts.filter(f=>f.facts.campus).length+m.campusOfferings.length,durationValues:m.facts.filter(f=>f.facts.duration).length+m.campusOfferings.filter(o=>o.duration).length,requirements:addedRequirements,officialCodes:m.identities.length,offerings:m.campusOfferings.length},newlyHasAllThreeFields:programmes.filter(p=>p.newlyHasAllThreeFields).length,programmesStillMissingFields:programmes.filter(p=>p.missing.length).length,visibleProgrammesStillMissingFields:programmes.filter(p=>p.visible&&p.missing.length).length,archivedThisRun:0,deleted:0,previouslyArchivedIds:excluded.map(p=>p.id),protectedDataUnchanged:true,allOldRequirementsUnchanged:before.totals.requirements,coverageDefinition:'Programme-level availability of campus, duration and at least one programme-specific condition; not full eligibility or proof of all offering/mode requirements. All offering gaps listed separately.',endpoints,api,apiOfferingCount:checked.length,visibleProgrammeCount:new Set(courses.map(c=>c.programmeId)).size,reactRenderCount:checked.length*2,checks:checked};
 await fs.writeFile(dir+'/after.json',JSON.stringify(after,null,2));await fs.writeFile(dir+'/audit.json',JSON.stringify({summary:report.summary,programmes},null,2));await fs.writeFile(dir+'/remaining.json',JSON.stringify(programmes.filter(p=>p.missing.length),null,2));await fs.writeFile(dir+'/verification.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,checks:undefined},null,2));
}finally{await vite?.close();await db.$disconnect();}
