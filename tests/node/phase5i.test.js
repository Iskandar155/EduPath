import test from 'node:test';
import assert from 'node:assert/strict';
import before from '../../docs/phase5h/coverage.json' with {type:'json'};
import revision from '../../shared/phase5iReview.json' with {type:'json'};
import sites from '../../server/spacePins5i.json' with {type:'json'};
import uitm from '../../server/uitmPins5i.json' with {type:'json'};
import {currentReview,planningLink,programmeFields,ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
import {officialCourseSource} from '../../shared/courseRoadmapPresentation.js';
import {bookNotes} from '../../shared/planningText.js';
import {reviewedDegree} from '../../server/spaceReferences.js';

test('5I: all pending 5H identities reviewed exactly once; no implicit scope promotion',()=>{
  assert.deepEqual(revision.map(r=>r.id),before.filter(p=>p.scope==='NEEDS_REVIEW').map(p=>p.id).sort((a,b)=>a-b));
  for(const r of revision){
    const prev=before.find(p=>p.id===r.id);
    assert.deepEqual([r.provider,r.officialCode,r.name,r.level],[prev.provider,prev.code,prev.name,prev.level]);
    const p={...r,provider:{code:r.provider}};
    assert.equal(currentReview(p),r);
    assert.ok(r.reason.length>25);
    if(r.decision!=='NEEDS_REVIEW')assert.ok(r.sources.length);
    for(const url of r.sources)assert.ok(officialCourseSource(url,r.provider),url);
    if(r.decision==='IN_SCOPE'){
      assert.ok(ACTIVE_STUDENT_FIELDS.includes(r.field));
      assert.deepEqual(programmeFields(p),[r.field]);
      for(const k of ['id','name','officialCode','level','provider','fieldOfStudy'])
        assert.deepEqual(programmeFields({...p,[k]:'changed'}),[]);
    }else{
      assert.equal(planningLink(p),null);
      // Some historical examples have a field but no offering. Retain the
      // legacy field for history, never turn it into a programme candidate.
      assert.deepEqual(programmeFields(p),prev.fields);
      if(prev.fields.length)assert.deepEqual(prev.offeringIds,[]);
    }
  }
});

test('5I: UiTM references match the exact additional award and offering, never a similar course',()=>{
  for(const pin of uitm){
    const prev=before.find(p=>p.id===pin.id);
    assert.equal(prev.code,pin.code);
    assert.ok(pin.url.endsWith('/UITM-'+prev.code+'.pdf'));
    assert.match(pin.sha256,/^[a-f0-9]{64}$/);
    for(const [id,clauses,hash] of pin.sites){
      assert.ok(prev.offeringIds.includes(id));
      assert.ok(clauses.length);
      assert.match(hash,/^[a-f0-9]{64}$/);
    }
  }
});

test('5I: original 47 gaps are individually accounted for; no transfer across campuses or channels',()=>{
  const prior=before.flatMap(p=>p.offers||[]).filter(o=>o.status==='NOT_VERIFIED');
  assert.equal(prior.length,47);
  assert.equal(new Set(sites.map(p=>p.site)).size,sites.length);
  assert.deepEqual(prior.filter(o=>!sites.some(p=>p.site===o.id)).map(o=>o.id).sort(),[294,416,417,546]);
  for(const pin of sites){
    const prev=before.find(p=>p.id===pin.id);
    assert.ok(prev.offeringIds.includes(pin.site));
    assert.equal(prev.code,pin.code);
    const programme={...pin,officialCode:pin.code,level:prev.level,university:{universityCode:'UTM'}};
    assert.equal(reviewedDegree({programme,programmeId:pin.id,id:pin.site,campus:'another campus'},[]),null);
  }
});

test('5I: bilingual IDP and part-time references remain distinct, including alternative routes and missing diploma evidence',()=>{
  for(const t of [(bm,en)=>en,bm=>bm]){
    const common={url:'https://space.utm.my/example.pdf',guide:'https://admission.utm.my/local.pdf'};
    const pt=bookNotes({...common,kind:'SPACE_PT_5I'},t);
    assert.match(pt.map(n=>n.label).join(' '),/2\.70/);
    assert.ok(!pt.some(n=>n.url?.includes('admission.utm.my')));
    const restricted=bookNotes({...common,kind:'SPACE_IDP_5I',code:'UT6522001',cgpa:'2.80',muet:'2.0',
      links:{STPM:[36]},diplomaRestrictionPage:37},t);
    assert.ok(restricted.some(n=>n.url?.endsWith('#page=37')&&/excludes|tidak dibuka/.test(n.label)));
    for(const pin of sites.filter(p=>p.pages)){
      const ref={...common,...pin,kind:'SPACE_IDP_5I',links:{STPM:pin.pages,DIPLOMA:pin.diploma}};
      const notes=bookNotes(ref,t);
      assert.ok(notes.some(n=>n.label.includes(pin.code)&&n.url.endsWith('#page='+pin.pages[0])));
      assert.equal(notes.filter(n=>n.url?.startsWith(common.guide)).length,pin.diploma.length?2:1);
      assert.ok(!notes.some(n=>/undefined|null|2023\/2024/.test(n.label)));
      assert.deepEqual(bookNotes({...ref,url:'https://example.org/foreign'},t),[]);
    }
  }
});
