import test from 'node:test';
import assert from 'node:assert/strict';
import old from '../../docs/final-roadmap/inventory.json' with {type:'json'};
import decisions from '../../shared/phase5hReview.json' with {type:'json'};
import updates from '../../shared/phase5iReview.json' with {type:'json'};
import guides from '../../server/guidePins5h.json' with {type:'json'};
import pins from '../../server/uitmPins5h.json' with {type:'json'};
import {review5h,planningLink,programmeFields,ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
import {officialCourseSource} from '../../shared/courseRoadmapPresentation.js';
import {admissionReview} from '../../server/planningEvidence.js';
import {siteDigest} from '../../server/uitmDigest.js';
import {bookNotes,admissionLabel} from '../../shared/planningText.js';

const en=(_,e)=>e,bm=b=>b;
test('every previously unresolved identity has one disposition; only supported links activate',()=>{
  assert.deepEqual(decisions.map(d=>d.id),old.filter(p=>p.scope==='NEEDS_REVIEW').map(p=>p.id).sort((a,b)=>a-b));
  for(const d of decisions){
    const p={...d,provider:{code:d.provider}};
    assert.equal(review5h(p),d);
    assert.ok(d.reason.length>25);
    if(d.decision!=='NEEDS_REVIEW')assert.ok(d.sources.length);
    for(const url of d.sources)assert.equal(officialCourseSource(url,d.provider),url);
    if(d.decision==='IN_SCOPE'){
      assert.ok(ACTIVE_STUDENT_FIELDS.includes(d.field));
      assert.ok(programmeFields(p).includes(d.field));
    }else {
      const revision=updates.find(r=>r.id===d.id&&r.decision==='IN_SCOPE');
      assert.equal(planningLink(p),revision??null);
      if(revision)assert.equal(d.decision,'NEEDS_REVIEW');
    }
    if(d.decision==='OUT_OF_SCOPE')assert.deepEqual(programmeFields(p),[]);
    for(const k of ['id','provider','name','officialCode','level','fieldOfStudy'])
      assert.equal(review5h({...p,[k]:'other'}),null);
  }
});

test('programme and general paragraphs stay paired by route; no parallel campus inheritance',()=>{
  const sites=new Set();
  for(const p of pins){
    assert.ok(officialCourseSource(p.url,'UiTM'));
    assert.match(p.sha256,/^[0-9a-f]{64}$/);
    for(const [id,pairs,hash] of p.sites){
      assert.ok(!sites.has(id));sites.add(id);
      assert.match(hash,/^[0-9a-f]{64}$/);
      assert.ok(pairs.length);
      for(const [route,s,g] of pairs)assert.ok(route&&s&&g&&s!==g);
    }
  }
  const o={id:1,programmeId:79,campus:'A',studyMode:'FT',academicSession:null,identityKey:'test',
    programme:{id:79,officialCode:'CS110',name:'DIPLOMA SAINS KOMPUTER',level:'DIPLOMA',provider:{code:'UiTM'}}};
  const r={id:1,offeringId:1,qualificationRoute:'SPM',scope:'GENERAL',
    sourceUrl:'https://mediaserveroa.uitm.edu.my/test',conditions:{officialText:'example'}};
  const hash=siteDigest(o,[r]);
  for(const k of ['id','programmeId','campus','studyMode','academicSession','identityKey'])
    assert.notEqual(siteDigest({...o,[k]:'changed'},[r]),hash);
  for(const k of ['offeringId','scope','sourceUrl','conditions','qualificationRoute'])
    assert.notEqual(siteDigest(o,[{...r,[k]:null}]),hash);
  assert.equal(admissionReview({...o,id:623},[]).status,'NOT_VERIFIED');
});

test('route-specific anchors and dated corrections are bilingual; conflicts are not approvals',()=>{
  const notes=(ref,t)=>bookNotes(ref,t).map(n=>n.label).join(' ');
  const ref={kind:'UITM_OCTOBER',url:'https://mediaserveroa.uitm.edu.my/a',routes:['STPM','DIPLOMA'],code:'EE222'};
  for(const lang of [en,bm]){
    assert.match(notes(ref,lang),/APEL/);
    assert.match(notes(ref,lang),/2\.75/);
    assert.match(notes({...ref,kind:'UITM_PDF',code:'CS110',routes:['SPM']},lang),/SPM/);
    for(const p of guides){
      const url='https://'+({KPM:'moe.gov.my',UPSI:'upsi.edu.my',UTM:'utm.my',UTHM:'uthm.edu.my',UiTM:'uitm.edu.my'})[p.provider];
      assert.ok(notes({...p,url},lang));
      assert.equal(notes({...p,url:'https://example.org'},lang),'');
    }
  }
  const civil=guides.find(g=>g.site===288);
  assert.deepEqual(civil.links,{STPM:[15],DIPLOMA:[66],MATRICULATION:[44],FOUNDATION:[44]});
  assert.match(admissionLabel({status:'NOT_VERIFIED'},en),/not yet verified/);
  assert.match(admissionLabel({status:'PARTIALLY_VERIFIED'},bm),/sebahagian/);
  assert.ok(bookNotes({url:'https://study.uthm.edu.my/old',pages:[17,48,71]},en).some(n=>n.url?.endsWith('#page=71')));
});
