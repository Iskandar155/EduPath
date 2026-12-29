// Read-only checks after the explicitly approved archival. Never logs tokens.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {protectedState} from './catalogue-audit-lib.js';
import {verifiedOptions} from '../server/catalogue.js';
const {db, fixtureKey} = await fixtureDatabase();
const base='http://127.0.0.1:5275';
try{
  const original=JSON.parse(await fs.readFile('docs/catalogue-cleanup/before-audit.json','utf8'));
  const before=await protectedState(db);assert.deepEqual(before,original.protectedState);
  const old=await db.degreeProgramme.findUnique({where:{id:22}}),keep=await db.degreeProgramme.findUnique({where:{id:326}});
  assert.equal(old.status,'INACTIVE');assert.equal(old.catalogueMetadata.catalogueReview.retainedProgrammeId,326);assert.equal(keep.status,'ACTIVE');assert.equal(keep.officialCode,'UB6526001');
  const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(user);
  const token=await fixtureSession(db,user.id,fixtureKey);
  const get=(url,authenticated=false)=>fetch(url,{signal:AbortSignal.timeout(12000),headers:authenticated?{Authorization:'Bearer '+token}:{}});
  const urls=[];
  for(const url of ['http://localhost:5173','http://localhost:4000/api/health',base,base+'/api/health']){
    const r=await get(url);assert.equal(r.status,200);const text=await r.text();
    if(!url.includes('/api/')){assert.match(text,/\/src\/main\.jsx/);assert.doesNotMatch(text,/Laravel|public\/index\.php/);}
    else assert.ok(JSON.parse(text));urls.push({url,status:r.status});
  }
  assert.equal((await get(base+'/api/courses/programme-22',true)).status,404);
  const response=await get(base+'/api/courses?provider=UTHM&search=UB6526001',true);assert.equal(response.status,200);const official=await response.json();assert.ok(official.courses.length);assert.ok(official.courses.every(c=>c.programmeId===326));
  const fields=await db.degreeProgramme.findMany({select:{fieldOfStudy:true},distinct:['fieldOfStudy']});
  const options=await verifiedOptions(db,{programmeFields:fields.map(p=>p.fieldOfStudy)},null);assert.ok(!options.some(o=>o.programmeId===22));assert.ok(options.some(o=>o.programmeId===326));
  const retained=await db.recommendation.findMany({where:{programmeId:22,userId:user.id},select:{id:true}});assert.deepEqual(retained.map(r=>r.id).sort(),[36,37]);
  for(const r of retained)assert.equal((await get(base+'/api/student/recommendations/'+r.id,true)).status,200);
  const after=await protectedState(db);assert.deepEqual(after,before);
  const result={testedAt:new Date().toISOString(),passed:true,urls,archivedId:22,retainedId:326,officialOfferings:official.courses.length,historyRecordsStillReadable:retained.length,protectedState:after,databaseWrites:0};
  await fs.writeFile('docs/catalogue-cleanup/live-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{await db.$disconnect();}
