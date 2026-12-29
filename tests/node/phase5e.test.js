import test from 'node:test';
import {checkDraft} from '../../scripts/check-coverage-draft.mjs';
import assert from 'node:assert/strict';
import { mockSession, mockCredential } from '../fixtures/session.js';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {createApp} from '../../server/index.js';
import {coverageReview} from '../../server/coverageReview.js';
import {campusReference,evidenceFor,additions} from '../../shared/coverageEvidence.js';
import {programmeSubfield} from '../../shared/studentScope.js';
import evidence from '../../shared/coverageEvidence.json' with {type:'json'};
import summary from '../../docs/phase5e/summary.json' with {type:'json'};
import programmes from '../../docs/phase5e/programmes.json' with {type:'json'};
import offerings from '../../docs/phase5e/offerings.json' with {type:'json'};
import {officialCourseSource} from '../../shared/courseRoadmapPresentation.js';

test('field evidence is an exact identity lock; broad routes never become programme predictions',()=>{
  assert.deepEqual(additions.map(r=>r.id),summary.promotion);
  for(const ref of evidence.mappings){
    const p={...ref,provider:{code:ref.provider}};
    assert.equal(programmeSubfield(p),ref.field||null);
    assert.equal(evidenceFor(p),ref);
    assert.ok(ref.sources.length&&ref.reason.length>30);
    for(const url of ref.sources)assert.ok(officialCourseSource(url,p.provider.code));
    for(const change of [{level:'UNKNOWN'},{provider:{code:'UNKNOWN'}},{name:p.name+' x'},
      {id:-1},{officialCode:p.officialCode?null:'OTHER'},{fieldOfStudy:'Changed'}]){
      assert.equal(evidenceFor({...p,...change}),null);
      assert.equal(programmeSubfield({...p,...change}),null);
    }
  }
});

test('proposal preflight pins revision, identity and provider and can never publish',()=>{
  const ref=additions[0],p=programmes.find(p=>p.id===ref.id);
  const coverage={programmes,revision:summary.revision};
  const d={programmeId:p.id,status:'DRAFT_NOT_PUBLISHED',revision:summary.revision,
    identityHash:p.identityHash,field:ref.field,url:ref.sources[0],reason:ref.reason};
  assert.equal(checkDraft(d,coverage).status,'PENDING_HUMAN_REVIEW');
  for(const invalid of [{programmeId:10000},{identityHash:'a'.repeat(64)},{revision:'old'},
    {status:'APPROVED'},{field:'OTHER'},{reason:' '.repeat(20)},{url:'https://uitm.edu.my.example.org/'},
    {url:'https://utm.my/'},{publish:true}])assert.throws(()=>checkDraft({...d,...invalid},coverage));
});

test('CS291 campus reference does not replace a stored campus, named session or sibling',()=>{
  const p=additions.find(r=>r.id===524);
  const o={id:475,programmeId:524,programme:{...p,provider:{code:p.provider}},academicSession:null,studyMode:null,
    identityKey:'564c3a969ac2fd67e67ea4b4db29d673e3b029708c2be3acccfb4111a4ae7d94',
    source:{contentHash:'362e79f8c201cf11a9573e091c782ee6de57f1c68aff128f6a65014f3f62b042'}};
  assert.match(campusReference(o).value,/Machang/);
  for(const change of [{id:1},{campus:'Already set'},{source:null},{studyMode:'PART_TIME'},{academicSession:'2027'}])
    assert.equal(campusReference({...o,...change}),null);
  o.programme.catalogueMetadata={offeringDetails:{[o.identityKey]:{campus:{value:null}}}};
  assert.equal(campusReference(o),null);
});

test('complete audit, no baseline loss, no ML expansion, all unknowns traceable',()=>{
  assert.equal(new Set(programmes.map(p=>p.id)).size,473);
  assert.equal(new Set(offerings.map(o=>o.id)).size,1043);
  assert.deepEqual(summary.movedOut,[]);
  assert.equal(summary.programmeStatus.CANDIDATE,148);
  assert.equal(summary.offeringStatus.CANDIDATE,270);
  assert.equal(offerings.filter(o=>o.ml==='PROFILE_MATCH').length,28);
  for(const p of programmes){
    const rows=offerings.filter(o=>o.programmeId===p.id);
    assert.deepEqual(p.offerings,rows.map(o=>o.id));
    if(p.status==='EXCLUDED'||p.status==='BROWSE_ONLY')assert.ok(p.reason);
    if(p.status==='CANDIDATE')assert.ok(p.readiness);
    if(summary.promotion.includes(p.id))assert.equal(p.matched.length,0);
    for(const o of rows){
      if(o.status==='GENERAL_ROUTE')assert.ok(o.routes.length&&o.ml==='NOT_CANDIDATE');
      if(o.status==='BROWSE_ONLY'||o.status==='EXCLUDED')assert.ok(o.reasons.length);
    }
  }
  assert.equal(coverageReview([],[],null).modelChecked,false);
});

test('coverage endpoint denies unauthenticated/student access before catalogue reads',async t=>{
  const jwtSecret=randomUUID();
  let reads=0;
  const dataset={findMany:async()=>{reads++;return [];}};
  const db={user:{findUnique:async({where})=>({id:where.id,sessionVersion:0,revokedSessions:[],password:mockCredential,status:'ACTIVE',role:where.id===1?'ADMIN':'STUDENT'})},
    degreeProgramme:dataset,programmeOffering:dataset};
  const server=createApp(db,{jwtSecret}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const request=sub=>fetch('http://127.0.0.1:'+server.address().port+'/api/admin/catalogue/coverage',
    {headers:sub?{authorization:'Bearer '+mockSession(sub,jwtSecret,'ADMIN')}:{}});
  assert.equal((await request()).status,401);
  assert.equal((await request(2)).status,403);
  assert.equal(reads,0);
  const res=await request(1);
  assert.equal(res.status,200);
  assert.match(res.headers.get('cache-control'),/no-store/);
  assert.deepEqual((await res.json()).programmes,[]);
  assert.equal(reads,2);
});
