// Read-only verification against real MySQL and the live reverse-proxied API.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {auditCatalogue,protectedState,universities} from './catalogue-audit-lib.js';
import {hash} from '../server/catalogue.js';
const {db, fixtureKey} = await fixtureDatabase();
const base='http://127.0.0.1:5275';
try{
 const before=JSON.parse(await fs.readFile('docs/course-completion/before.json','utf8'));
 const previews=await Promise.all(['dry-run.json','followup-dry-run.json'].map(async f=>JSON.parse(await fs.readFile('docs/course-completion/'+f,'utf8'))));
 const after=JSON.parse(JSON.stringify(await auditCatalogue(db)));assert.deepEqual(after.protectedState,before.protectedState);
 assert.equal(after.totals.programmes,before.totals.programmes);assert.equal(after.totals.offerings,before.totals.offerings);
 for(const p of before.programmes){const current=after.programmes.find(r=>r.id===p.id);for(const k of ['name','officialCode','status','level','sourceIdentity','relationships'])assert.deepEqual(current[k],p[k]);}
 for(const o of before.offerings){const current=after.offerings.find(r=>r.id===o.id);for(const k of ['status','academicSession','intake','studyMode','identityKey','source'])assert.deepEqual(current[k],o[k]);
  for(const [k,v] of Object.entries(o.facts))if(v!==null&&v!=='')assert.deepEqual(current.facts[k],v,'Existing fact changed: '+o.id+'/'+k);
  for(const r of o.requirements)assert.deepEqual(current.requirements.find(n=>n.id===r.id),r,'Old requirement changed');
 }
 const affected=new Set();
 for(const preview of previews){assert.equal(await db.programmeImportLog.count({where:{mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash:preview.manifestHash}}),1);
  for(const r of preview.facts){const o=after.offerings.find(o=>o.id===r.offeringId);affected.add(o.id);for(const [k,v] of Object.entries(r.facts)){assert.equal(o.facts[k],v);assert.deepEqual(o.provenance[k],r.provenance);}}
  for(const r of preview.requirements){const o=after.offerings.find(o=>o.id===r.offeringId);affected.add(o.id);const matches=o.requirements.filter(n=>n.qualificationRoute===r.requirement.qualificationRoute&&n.scope===r.requirement.scope);assert.equal(matches.length,1);assert.deepEqual(matches[0].conditions,r.requirement.conditions);}
 }
 const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);
 const token=await fixtureSession(db,user.id,fixtureKey);
 const get=async url=>{const r=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,url);return r.json();};
 const endpointChecks=[];
 for(const url of ['http://localhost:5173','http://localhost:4000/api/health',base,base+'/api/health']){const r=await fetch(url);assert.equal(r.status,200);const body=await r.text();if(!url.endsWith('health')){assert.ok(body.includes('id="root"'));assert.ok(body.includes('/src/main.jsx'));assert.ok(!body.includes('Laravel'));}endpointChecks.push({url,status:r.status});}
 const apiChecks=[];
 for(const provider of universities){let page=1,pages=1,ids=[];do{const data=await get(base+'/api/courses?provider='+provider+'&page='+page);pages=data.pages;for(const c of data.courses){ids.push(c.id);const o=after.offerings.find(o=>o.id===c.id);if(o){assert.deepEqual(c.facts,o.facts);assert.deepEqual(c.provenance,o.provenance);assert.equal(hash([...c.requirements].sort((a,b)=>a.id-b.id)),hash([...o.requirements].sort((a,b)=>a.id-b.id)));}}page++;}while(page<=pages);
  assert.equal(new Set(ids).size,ids.length);const expected=after.offerings.filter(o=>o.university===provider&&o.visible).map(o=>o.id);for(const id of expected)assert.ok(ids.includes(id),'Visible offering missing: '+id);apiChecks.push({provider,listRows:ids.length,visibleOfferingsVerified:expected.length,pages});
 }
 for(const id of affected){const {course}=await get(base+'/api/courses/'+id);const o=after.offerings.find(o=>o.id===id);assert.deepEqual(course.facts,o.facts);assert.deepEqual(course.provenance,o.provenance);assert.equal(course.requirements.length,o.requirements.length);}
 const unauth=await fetch(base+'/api/courses');assert.equal(unauth.status,401);
 await db.$disconnect();assert.deepEqual(await protectedState(db),before.protectedState,'Reconnect changed protected data');
 const gaps=Object.fromEntries(universities.map(u=>{const rows=after.offerings.filter(o=>o.university===u);return [u,{offerings:rows.length,campusMissing:rows.filter(o=>!o.facts.campus).length,durationMissing:rows.filter(o=>!o.facts.duration).length,offeringsWithoutRequirements:rows.filter(o=>!o.requirements.length).length,programmesWithoutRequirements:after.programmes.filter(p=>p.university===u&&!p.requirementCount).length}];}));
 const report={checkedAt:new Date().toISOString(),passed:true,databaseWrites:0,endpointChecks,apiChecks,detailRowsVerified:affected.size,protectedDataUnchanged:true,oldRequirementsUnchanged:before.totals.requirements,newRequirements:after.totals.requirements-before.totals.requirements,factRows:previews.reduce((n,p)=>n+p.facts.length,0),gaps,totals:after.totals,authenticationWithoutToken:unauth.status};
 await fs.writeFile('docs/course-completion/after.json',JSON.stringify(after,null,2));await fs.writeFile('docs/course-completion/verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await db.$disconnect();}
