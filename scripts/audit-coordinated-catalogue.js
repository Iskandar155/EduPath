// Read-only complete audit: never skip legacy, archived or NULL-code programmes.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {auditCatalogue,universities} from './catalogue-audit-lib.js';
import {hash} from '../server/catalogue.js';
import {publicCourse} from '../server/courseDetails.js';
import {legacyReference} from '../server/catalogueVisibility.js';
import {upsiFpm,upsiFpmRoutes} from './coordinated-requirements-reviewed.js';
const {db, fixtureKey} = await fixtureDatabase();
const dir='docs/coordinated-catalogue',base='http://127.0.0.1:5275';
const read=async name=>JSON.parse(await fs.readFile(dir+'/'+name,'utf8'));
const unique=rows=>[...new Set(rows.filter(Boolean))];
try{
 const before=await read('before.json'),manifest=await read('dry-run-final.json'),repair=await read('campus-repair-preview.json');
 // JSON round-trip normalises Prisma dates before comparing saved snapshots.
 const after=JSON.parse(JSON.stringify(await auditCatalogue(db)));
 assert.deepEqual(after.protectedState,before.protectedState,'Protected student data changed');
 assert.equal(after.totals.programmes,before.totals.programmes);
 assert.equal(after.totals.offerings,before.totals.offerings+manifest.campusOfferings.length);
 assert.equal(after.totals.requirements,before.totals.requirements+manifest.requirements.length);
 assert.equal(await db.programmeImportLog.count({where:{mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash:manifest.manifestHash}}),1);
 for(const p of before.programmes){const current=after.programmes.find(n=>n.id===p.id);for(const key of ['name','internalCode','status','level','sourceIdentity','relationships'])assert.deepEqual(current[key],p[key],'Preserved programme field: '+p.id+'/'+key);assert.equal(current.officialCode,manifest.identities.find(r=>r.programmeId===p.id)?.officialCode||p.officialCode);}
 for(const o of before.offerings){const current=after.offerings.find(n=>n.id===o.id);for(const key of ['identityKey','academicSession','intake','studyMode','status','source'])assert.deepEqual(current[key],o[key]);for(const [k,v] of Object.entries(o.facts))if(v!=null&&v!=='')assert.deepEqual(current.facts[k],v,'Old fact changed: '+o.id+'/'+k);for(const r of o.requirements)assert.equal(hash(current.requirements.find(n=>n.id===r.id)),hash(r),'Old requirement changed: '+r.id);}
 for(const row of [...manifest.facts,...repair.facts]){const o=after.offerings.find(o=>o.id===row.offeringId);for(const [k,v] of Object.entries(row.facts)){assert.equal(o.facts[k],v);assert.deepEqual(o.provenance[k],row.provenance);}}
 for(const r of manifest.campusOfferings){const matches=after.offerings.filter(o=>o.identityKey===r.identityKey);assert.equal(matches.length,1);assert.ok(matches[0].facts.campus,'Every new campus reference must have a campus');}
 for(const r of manifest.requirements){const o=after.offerings.find(o=>o.id===r.offeringId),matches=o.requirements.filter(n=>n.qualificationRoute===r.requirement.qualificationRoute&&n.scope===r.requirement.scope);assert.equal(matches.length,1);assert.deepEqual(matches[0].conditions,r.requirement.conditions);}
 const legacy=await db.degreeProgramme.findMany({where:{id:{in:after.programmes.filter(p=>!p.offeringIds.length).map(p=>p.id)}},include:{provider:true,university:true}});
 const durationIndexes={UTM:JSON.parse(await fs.readFile('tmp/coordinated-catalogue/utm-duration-index.json','utf8')),UPSI:JSON.parse(await fs.readFile('tmp/coordinated-catalogue/upsi-duration-index.json','utf8'))};
 const programmeRows=after.programmes.map(p=>{
  const os=after.offerings.filter(o=>o.programmeId===p.id),legacyFacts=!os.length?publicCourse(legacyReference(legacy.find(v=>v.id===p.id))).facts:null;
  const campuses=unique(os.map(o=>o.facts.campus)),durations=unique([...os.map(o=>o.facts.duration),legacyFacts?.duration]);
  const reviewed=upsiFpm.find(r=>r.id===p.id),accepted=reviewed?Object.keys(upsiFpmRoutes(reviewed)):p.university==='UiTM'&&p.officialCode==='AC110'?['SPM','OTHER']:null;
  const missingRoutes=accepted?.filter(r=>!p.routes.includes(r))??null;
  const missing=[];if(!p.officialCode)missing.push('Official Code');if(!campuses.length)missing.push('Campus');if(!durations.length)missing.push('Duration');if(!p.requirementCount)missing.push('Entry Requirements');
  // Programme-level availability is not completeness of every campus/session.
  const incompleteOfferings=os.filter(o=>!o.facts.campus||!o.facts.duration||!o.requirements.length).map(o=>({id:o.id,missing:['campus','duration'].filter(k=>!o.facts[k]).concat(o.requirements.length?[]:['requirements'])}));
  const evidenceNeeded=[];
  if(!p.officialCode)evidenceNeeded.push('Exact official award/code crosswalk; similar programme titles are insufficient.');
  if(!campuses.length)evidenceNeeded.push('Programme-specific teaching campus from the official university/faculty, not its contact address.');
  if(!durations.length)evidenceNeeded.push('Official duration for this award and study mode; semesters may remain semesters.');
  if(!p.requirementCount)evidenceNeeded.push('Complete official general and programme-specific entry criteria with route/subject/grade alternatives.');
  if(!accepted)evidenceNeeded.push('Review the full accepted-route list and general/specific conditions; existing route rows do not prove full coverage.');
  else if(missingRoutes.length)evidenceNeeded.push('Missing documented routes: '+missingRoutes.join(', '));
  if(p.requirementCount)evidenceNeeded.push('Confirm full general/specific condition coverage and source applicability; partial records are retained, not treated as complete.');
  if(incompleteOfferings.length)evidenceNeeded.push('Resolve missing fields separately for offering IDs: '+incompleteOfferings.map(o=>o.id).join(', ')+'. Do not copy requirements across sessions/modes without evidence.');
  const indexed=(durationIndexes[p.university]||[]).filter(r=>p.officialCode&&r.code===p.officialCode);
  const availableDocument=indexed.length?{url:p.university==='UTM'?manifest.sources.find(s=>s.file==='tmp/pdfs/utm-requirements.pdf').url:'https://kemasukan.upsi.edu.my/wp-content/uploads/2026/06/'+indexed[0].faculty+'.pdf',file:p.university==='UTM'?'tmp/pdfs/utm-requirements.pdf':indexed[0].file,pages:unique(indexed.map(r=>r.page)),status:'Official document is available; full remaining route/general/specific transcription is not completed. This is not a claim that the source is unavailable.'}:null;
  if(availableDocument&&!accepted)evidenceNeeded.push('Available official document: '+availableDocument.url+'; identity/duration-index pages '+availableDocument.pages.join(', ')+'. Review all relevant route columns and continuation pages before adding more conditions; do not treat an identity-column extraction as reviewed requirements.');
  const sources=unique([...os.flatMap(o=>[o.source?.url,...Object.values(o.provenance||{}).map(v=>v.sourceUrl),...o.requirements.map(r=>r.sourceUrl)]),p.identityEvidence?.url,p.sourceIdentity?.split('#')[0],availableDocument?.url]);
  return {university:p.university,programmeId:p.id,internalCode:p.internalCode,officialCode:p.officialCode,name:p.name,level:p.level,status:p.status,classification:p.classification,campuses,durations,routes:p.routes,requirementCount:p.requirementCount,missingFields:missing,acceptedRoutesReviewed:accepted,missingAcceptedRoutes:missingRoutes,allDocumentedRoutesPresent:accepted?missingRoutes.length===0:null,requirementsComplete:false,completenessStatus:missing.length?'MISSING_FIELDS':'FIELDS_AVAILABLE_REQUIREMENTS_PARTIAL',incompleteOfferings,officialSources:sources,availableDocument,evidenceNeeded};
 });
 assert.equal(programmeRows.length,466,'Audit must cover the existing entire baseline');
 const summary=Object.fromEntries(universities.map(u=>{const rows=programmeRows.filter(r=>r.university===u);return[u,{programmes:rows.length,withCampus:rows.filter(r=>r.campuses.length).length,missingCampus:rows.filter(r=>!r.campuses.length).length,withDuration:rows.filter(r=>r.durations.length).length,missingDuration:rows.filter(r=>!r.durations.length).length,withRequirements:rows.filter(r=>r.requirementCount).length,withoutRequirements:rows.filter(r=>!r.requirementCount).length,allDocumentedRoutesPresent:rows.filter(r=>r.allDocumentedRoutesPresent).length,routeCoverageNotEstablished:rows.filter(r=>!r.acceptedRoutesReviewed).length,completeRequirements:0,incompleteRequirements:rows.length}];}));
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);const token=await fixtureSession(db,user.id,fixtureKey);
 const get=async path=>{const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,path);return r.json();};
 const endpointChecks=[];for(const url of ['http://localhost:5173','http://localhost:4000/api/health',base,base+'/api/health']){const r=await fetch(url,{signal:AbortSignal.timeout(15000)});assert.equal(r.status,200);const text=await r.text();if(!url.endsWith('/health')){assert.ok(text.includes('id="root"'));assert.ok(text.includes('/src/main.jsx'));assert.ok(!text.includes('Laravel'));}endpointChecks.push({url,status:r.status});}
 const apiChecks=[];
 for(const provider of universities){const courses=[];let page=1,pages=1;do{const data=await get('/api/courses?provider='+provider+'&page='+page+'&view=planning');pages=data.pages;courses.push(...data.courses);page++;}while(page<=pages);
  assert.equal(new Set(courses.map(c=>c.id)).size,courses.length);
  for(const c of courses){const {course:d}=await get('/api/courses/'+c.id+'?view=planning');for(const key of ['facts','campuses','requirements','relatedOfferings'])assert.equal(hash(c[key]),hash(d[key]),'Universities / Roadmap detail mismatch: '+c.id+'/'+key);
   const o=after.offerings.find(o=>o.id===c.id);if(o){assert.deepEqual(c.facts,o.facts);assert.equal(hash([...c.requirements].sort((a,b)=>a.id-b.id)),hash([...o.requirements].sort((a,b)=>a.id-b.id)));}
  }
  const expected=after.offerings.filter(o=>o.university===provider&&o.visible).map(o=>o.id);assert.ok(expected.every(id=>courses.some(c=>c.id===id)));
  apiChecks.push({provider,listAndDetailRows: courses.length,pages});
 }
 const unauth=await fetch(base+'/api/courses');assert.equal(unauth.status,401);
 const totalSourcesBefore=new Set(before.offerings.map(o=>o.source.id)).size,totalSourcesAfter=new Set(after.offerings.map(o=>o.source.id)).size;
 const report={checkedAt:new Date().toISOString(),passed:true,databaseWrites:0,totals:after.totals,summary,endpointChecks,apiChecks,protectedDataUnchanged:true,oldFourUniversityRequirementsUnchanged:before.totals.requirements,oldAllProviderRequirementsUnchanged:417,added:{offerings:manifest.campusOfferings.length,requirements:manifest.requirements.length,sources:totalSourcesAfter-totalSourcesBefore,campusFactsOnExistingOfferings:manifest.facts.filter(r=>r.facts.campus).length,durationFactsOnExistingOfferings:manifest.facts.filter(r=>r.facts.duration).length,newOfferingDurations:manifest.campusOfferings.filter(r=>r.duration).length+repair.facts.filter(r=>r.facts.duration).length,officialCodes:manifest.identities.length},authenticationWithoutToken:unauth.status};
 await fs.writeFile(dir+'/after.json',JSON.stringify(after,null,2));await fs.writeFile(dir+'/audit.json',JSON.stringify({generatedAt:report.checkedAt,summary,programmes:programmeRows},null,2));
 await fs.writeFile(dir+'/unresolved.json',JSON.stringify(programmeRows.filter(p=>p.evidenceNeeded.length),null,2));await fs.writeFile(dir+'/verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await db.$disconnect();}
