// Read-only check against the RUNNING API and Nginx. Short-lived local token is
// kept in memory, never printed or saved. No login/password changes or fixtures.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import { offeringInclude, hash } from '../server/catalogue.js';
import { isApproved } from '../server/catalogueApproval.js';
const {db, fixtureKey} = await fixtureDatabase();
try {
  const user=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});
  assert.ok(user,'A saved active student is needed for this read-only smoke test.');
  const token=await fixtureSession(db,user.id,fixtureKey);
  const os=await db.programmeOffering.findMany({where:{verificationStatus:{not:'INACTIVE'},programme:{status:'ACTIVE',verificationStatus:'VERIFIED',catalogueKey:{not:null},OR:[{university:{status:'ACTIVE',universityCode:{in:['UiTM','UPSI','UTHM','UTM']}}},{universityId:null,provider:{code:'KPM'}}]}},include:offeringInclude});
  const expected=os.filter(o=>isApproved(o)||o.requirements.some(r=>r.verificationStatus==='VERIFIED'));
  for(const base of ['http://127.0.0.1:4105/api','http://127.0.0.1:5275/api']) {
    const get=async path=>{const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,path);return r.json();};
    const first=await get('/courses?view=planning'), rows=[];
    assert.equal(first.total,expected.length);
    for(let page=1;page<=first.pages;page++)rows.push(...(page===1?first:await get('/courses?view=planning&page='+page)).courses);
    assert.deepEqual(rows.map(o=>o.id).sort((a,b)=>a-b),expected.map(o=>o.id).sort((a,b)=>a-b));
    let checked=0;
    for(const c of rows.filter(o=>o.requirements.length)) {
      const detail=(await get(`/courses/${c.id}?view=planning`)).course;
      assert.equal(hash(c.requirements),hash(detail.requirements));
      const saved=expected.find(o=>o.id===c.id);
      assert.deepEqual(detail.requirements.map(r=>r.id).sort((a,b)=>a-b),saved.requirements.filter(r=>r.verificationStatus==='VERIFIED').map(r=>r.id).sort((a,b)=>a-b));checked++;
    }
    console.log(JSON.stringify({base,passed:true,planningOfferings:rows.length,verifiedRequirementOfferings:checked,databaseWrites:0}));
  }
} finally {await db.$disconnect();}
