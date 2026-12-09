import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { manifestSchema, recordSchema, identity, contentHash, officialUrl, verifiedOptions } from '../../server/catalogue.js';
import {approvalFingerprint} from '../../server/catalogueApproval.js';
import {REVIEWED_PROGRAMME_SCOPE} from '../../shared/studentScope.js';
const manifest = manifestSchema.parse(JSON.parse(fs.readFileSync(new URL('../../prisma/data/programmes-official-2026.json',import.meta.url))));
test('all imported records have official evidence and no duplicate offering identity',()=>{
  assert.equal(manifest.records.length,422);
  assert.equal(new Set(manifest.records.map(r=>identity(r).offering)).size,422);
  for(const r of manifest.records){assert.ok(officialUrl(r.source.url));assert.ok(r.source.evidence);if(r.verificationStatus==='VERIFIED')assert.equal(r.academicSession,'2026/2027');}
});
test('codes, providers, foundation and government matriculation are not invented',()=>{
  assert.equal(manifest.records.filter(r=>r.provider==='UiTM').length,217);
  assert.equal(manifest.records.find(r=>r.officialCode==='PI005').level,'FOUNDATION');
  assert.equal(manifest.records.filter(r=>r.provider==='KPM').length,5);
  assert.ok(manifest.records.filter(r=>r.provider==='KPM').every(r=>r.level==='MATRICULATION'&&r.verificationStatus==='PENDING_VERIFICATION'&&r.officialCode===null));
  assert.ok(manifest.records.filter(r=>r.provider!=='UiTM').every(r=>r.officialCode===null));
});
test('verified offerings require session; KPM cannot become a university',()=>{
  const r=manifest.records[0];assert.throws(()=>recordSchema.parse({...r,academicSession:null}));
  assert.throws(()=>recordSchema.parse({...r,provider:'KPM'}));
  assert.throws(()=>recordSchema.parse({...r,categories:['TECHNOLOGY'],categoryEvidence:null}));
});
test('identity distinguishes campus/session/mode but not retrieval timestamp',()=>{
  const r=manifest.records[0];
  for(const field of ['campus','academicSession','studyMode'])assert.notEqual(identity(r).offering,identity({...r,[field]:'Other'}).offering);
  assert.equal(contentHash(r),contentHash({...r,source:{...r.source,retrievedAt:'2025-01-01T00:00:00.000Z'}}));
  assert.notEqual(contentHash(r),contentHash({...r,duration:'New duration'}));
});
test('source allowlist rejects deceptive domains and unsafe protocols',()=>{
  for(const url of ['http://www.utm.my/a','https://utm.my.evil.invalid/','javascript:alert(1)','https://user:pass@utm.my/','https://utm.my:444/a'])assert.equal(officialUrl(url),false);
  assert.equal(officialUrl('https://admission.utm.my/a'),true);
});
test('classification filters database options separately from admission eligibility',async()=>{
  let query;
  const rows=[['TECHNOLOGY','Computing & IT'],['BUSINESS','Business']].map(([category,field],i)=>{
    const o={id:i+1,identityKey:String(i),academicSession:'2026/2027',verificationStatus:'VERIFIED',verifiedAt:new Date(),source:{url:'https://online.uitm.edu.my/degree.cfm',contentHash:'a'.repeat(64),scope:'SESSION_PROGRAMME_LIST'},programme:{categories:[category],fieldOfStudy:field,status:'ACTIVE',verificationStatus:'VERIFIED',provider:{code:'UiTM'},catalogueMetadata:{}},requirements:[]};
    o.programme.catalogueMetadata.offeringApprovals={[o.identityKey]:{status:'APPROVED',fingerprint:approvalFingerprint(o)}};return o;
  });
  rows.forEach(o=>{o.programme.university={status:'ACTIVE',universityCode:'UiTM'};o.programme.catalogueMetadata={sourceIdentity:'official-directory-row-'+o.id};o.verificationStatus='PENDING_VERIFICATION';});
  rows.forEach(o=>{o.campus='UiTM Shah Alam';o.programme.name='Official programme';o.programme.duration='3 years';o.requirements=[{id:o.id,offeringId:o.id,qualificationRoute:'STPM',scope:'PROGRAMME_SPECIFIC',verificationStatus:'UNVERIFIED',academicSession:o.academicSession,sourceUrl:'https://pengambilan.uitm.edu.my/requirements.pdf',conditions:{officialText:'Minimum CGPA 2.50.'}}];});
  rows.forEach((o,i)=>{const {provider,field,...identity}=REVIEWED_PROGRAMME_SCOPE.find(p=>p.id===[79,64][i]);Object.assign(o.programme,identity);});
  const db={programmeOffering:{findMany:async q=>{query=q;return rows;}},degreeProgramme:{findMany:async()=>[]}};
  const out=await verifiedOptions(db,{programmeFields:[]},{primary:'TECHNOLOGY'});
  assert.ok(query.where.verificationStatus.notIn.includes('INACTIVE'));assert.deepEqual(out.map(o=>o.id),[1]);
  assert.equal(out[0].admission.currentEligible,null);assert.equal(out[0].admission.requirementsVerified,false);
});
