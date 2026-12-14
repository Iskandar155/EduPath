import test from 'node:test';
import assert from 'node:assert/strict';
import extensions from '../../shared/planningFields.json' with {type:'json'};
import {programmeFields, historyOutsideScope} from '../../shared/studentScope.js';
import {candidateDecision,collectCandidates} from '../../server/roadmapCandidates.js';
import {discoverable} from '../../server/recommendationEvidence.js';
import {planOffering,admissionReview} from '../../server/planningEvidence.js';
import {revisionAdvice,bookNotes,admissionLabel} from '../../shared/planningText.js';
import {mockOffering,mockRepository} from '../fixtures/courseRecommendation.js';
import {generateUnifiedRoadmap} from '../../server/unifiedRoadmap.js';

const sample=code=>{
  const record=extensions.find(p=>p.officialCode===code);
  return mockOffering(record,record.id*10,record.level);
};
test('all supplementary matches require exact award identity and official source',()=>{
  for(const ref of extensions){
    const {programme:p}=sample(ref.officialCode);
    assert.ok(programmeFields(p).includes(ref.field));
    assert.ok(ref.sources.every(url=>new URL(url).hostname.endsWith('.'+ref.provider.toLowerCase()+'.edu.my')));
    assert.ok(!programmeFields({...p,officialCode:'different'}).includes(ref.field));
    assert.ok(!programmeFields({...p,name:p.name+' other'}).includes(ref.field));
  }
});
test('cross-field discovery never transfers the Accounting profile or marks ICT history outside scope',async()=>{
  const o=sample('AC120');
  assert.deepEqual(programmeFields(o.programme),['ACCOUNTING','ICT']);
  const {db}=mockRepository({offerings:[o]});
  const {snapshot}=await generateUnifiedRoadmap(db,101,{format:'unified-v1',request:{mode:'CUSTOM',selectedField:'ICT'}});
  assert.equal(snapshot.postSpm[0].offerings[0].prediction,undefined);
  assert.equal(snapshot.postSpm[0].guidance.field,'ICT');
  assert.equal(historyOutsideScope({decisionTrace:{unifiedRoadmap:snapshot}}),false);
});
test('incomplete named offerings stay selectable; no inheritance or publication override',()=>{
  const a=sample('SI110'),b=structuredClone(a);
  b.id++;
  b.campus=null;b.requirements=[];b.programme.duration=null;
  assert.equal(discoverable(b),true);
  assert.equal(candidateDecision(b).status,'CANDIDATE');
  const {post}=collectCandidates([a,b],'ICT');
  assert.equal(post.length,1);
  assert.equal(post[0].offerings.length,2);
  assert.deepEqual(post[0].offerings[1].requirements,[]);
  assert.equal(post[0].offerings[1].facts.campus,null);
  b.programme.catalogueMetadata.studentVisibility={state:'HIDDEN'};
  assert.equal(discoverable(b),false);
  assert.deepEqual(collectCandidates([b],'ICT').post,[]);
  assert.deepEqual(collectCandidates([a],'ENGINEERING').post,[]);
});
test('relative practice guidance uses recorded subjects, never imputes missing grades or assigns eligibility',()=>{
  const row=sample('SI110');
  const [o]=collectCandidates([row],'ICT').post[0].offerings;
  const assess=(math,science)=>planOffering(row,o,{results:[{subjectCode:'MATH',grade:math},{subjectCode:'SCI',grade:science}]});
  const low=assess('E','A');
  assert.deepEqual(low.priorities,['Mathematics']);
  assert.deepEqual(assess('A','E').priorities,['Science']);
  assert.deepEqual(assess('C','C').priorities,[]);
  assert.deepEqual(assess(null,'E').priorities,[]);
  assert.match(revisionAdvice(low,(bm,en)=>en),/alternatives/);
  assert.match(revisionAdvice(low,bm=>bm),/Tingkatan 3/);
  assert.equal(low.admission.complete,false);
  assert.equal(o.currentEligible,null);
});
test('inapplicable requirements and arbitrary external links cannot confer verification',()=>{
  const o=sample('SI110');
  const r={...o.requirements[0],verificationStatus:'VERIFIED'};
  assert.equal(admissionReview(o,[r]).status,'PARTIALLY_VERIFIED');
  for(const patch of [{offeringId:0},{academicSession:'different'},{sourceUrl:'https://example.invalid/'}]){
    const review=admissionReview(o,[{...r,...patch}]);
    assert.equal(review.status,'NOT_VERIFIED');
    assert.equal(admissionLabel(review,(_,en)=>en),'Requirements not yet verified');
  }
  assert.deepEqual(bookNotes({url:'https://example.invalid/'}),[]);
});
