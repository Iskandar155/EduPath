// Artificial evidence documents in tests ONLY; never real human approvals.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compileRegistry,extractFeatureRecord,makeEvidenceTemplate,inModelDomain} from './features.mjs';
import {rankingFingerprint} from '../../server/courseRanking.js';
const courses=JSON.parse(await readFile(new URL('./catalogue-2026-12-08/visible-courses.json',import.meta.url),'utf8'));
const baseline=JSON.parse(await readFile(new URL('../course_ranking_v1/registry-v1.json',import.meta.url),'utf8'));
const c=courses.find(c=>c.university.code==='UTM'),o=c.offerings[0];
function fixture(){
 const source=(kind,url)=>({kind,url,sha256:'a'.repeat(64),artifactPath:'SYNTHETIC-TEST-ONLY.txt',locator:'Synthetic section',accessStatus:'CONTENT_INSPECTED',masterCopyStatus:'PENDING_AUTHENTICATION'});
 return {programmeId:c.programmeId,offeringId:o.offeringId,fingerprint:rankingFingerprint(c,o),status:'DRAFT_SOURCE_BACKED',basis:'CURRICULUM_LEARNING_CONTENT',
  applicability:'EXACT_OFFERING_DOCUMENTED',applicabilityRationale:'Synthetic test claim, not real evidence',contentCoverage:'DOCUMENTED_SCOPE_COMPLETE',humanReviewStatus:'PENDING',
  bridges:[{subjectCode:'MATH',moduleCode:'SYNTHETIC',moduleTitle:'Synthetic test module',learningContent:'Synthetic content',form3Outcome:'Synthetic school topic',rationale:'Synthetic bridge',subjectIdentity:'CONFIRMED_CANONICAL_SUBJECT',
   courseSource:source('COURSE_CURRICULUM','https://comp.utm.my/SYNTHETIC-TEST.pdf'),form3Source:source('FORM3_CURRICULUM','https://moe.gov.my/SYNTHETIC-TEST.pdf')}]};
}
test('template enumerates every real course and offering without academic guesses',()=>{
 const manifest=makeEvidenceTemplate(courses);assert.equal(courses.length,120);assert.equal(manifest.records.length,232);
 for(const r of manifest.records){assert.equal(r.status,'UNKNOWN');assert.equal(r.bridges.length,0);assert.equal(r.humanReviewStatus,'PENDING');}
});
test('existing data produces zero new mappings; baseline snapshots preserved',()=>{
 const original=JSON.stringify(baseline),compiled=compileRegistry(courses,makeEvidenceTemplate(courses),baseline);
 assert.deepEqual(compiled.mappings,baseline.mappings);assert.equal(JSON.stringify(baseline),original);
});
test('IDs used only for identity; wrong offering and changed fingerprint rejected',()=>{
 for(const mutate of [r=>r.offeringId++,r=>r.fingerprint='x']){const r=fixture();mutate(r);assert.throws(()=>extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}));}
});
test('valid source-backed synthetic evidence exercises generic extraction without fixed course IDs',()=>{
 assert.deepEqual(extractFeatureRecord(fixture(),c,o,{verifyArtifact:()=>true}).subjects,['MATH']);
 const another=courses.find(p=>p.programmeId!==c.programmeId&&p.university.code==='UTM'),other=another.offerings[0],r=fixture();
 Object.assign(r,{programmeId:another.programmeId,offeringId:other.offeringId,fingerprint:rankingFingerprint(another,other)});
 assert.deepEqual(extractFeatureRecord(r,another,other,{verifyArtifact:()=>true}).subjects,['MATH']);
});
test('SPM requirement, names and categories cannot become relevance features',()=>{
 for(const kind of ['ADMISSION_REQUIREMENT','PROGRAMME_NAME','CATEGORY']){const r=fixture();r.bridges[0].courseSource.kind=kind;assert.throws(()=>extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}));}
});
test('missing content, rationale, locator, capture or uninspected source rejects',()=>{
 for(const mutate of [r=>r.bridges[0].learningContent='',r=>r.bridges[0].rationale='',r=>r.bridges[0].courseSource.locator='',r=>r.bridges[0].courseSource.sha256='bad',r=>r.bridges[0].courseSource.accessStatus='SEARCH_SNIPPET']){
  const r=fixture();mutate(r);assert.throws(()=>extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}));
 }
 assert.throws(()=>extractFeatureRecord(fixture(),c,o));
});
test('wrong institutional host and implicit campus transfer rejected',()=>{
 const r=fixture();r.bridges[0].courseSource.url='https://example.com/not-official';assert.throws(()=>extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}));
 const r2=fixture();r2.applicability='OTHER_CAMPUS';assert.throws(()=>extractFeatureRecord(r2,c,o,{verifyArtifact:()=>true}));
});
test('partial content retained for review only, not a complete easier-course signal',()=>{
 const r=fixture();r.contentCoverage='PARTIAL';const result=compileRegistry(courses,{version:'course-academic-evidence-v2',records:[r]},{mappings:[]},{verifyArtifact:()=>true});
 assert.equal(result.mappings.length,0);assert.equal(result.outcomes[0].status,'PARTIAL_CONTENT_REVIEW_ONLY');
});
test('CS/ASK ambiguity remains blocked; no new fabricated approval',()=>{
 const r=fixture();r.bridges[0].subjectCode='CS';assert.equal(extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}).status,'SUBJECT_IDENTITY_REVIEW_REQUIRED');
 r.humanReviewStatus='APPROVED';assert.throws(()=>extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}));
});
test('changed feature domain requires explicit retraining, not silent inference',()=>{
 assert.equal(inModelDomain(['MATH','SCI','BI']),false);
 const r=fixture();r.bridges=['MATH','SCI','BI'].map(subjectCode=>({...structuredClone(r.bridges[0]),subjectCode}));
 assert.equal(extractFeatureRecord(r,c,o,{verifyArtifact:()=>true}).status,'MODEL_REVISION_REQUIRED');
});
test('duplicate records and hidden/unrecorded programme cannot enter registry',()=>{
 const r=fixture();assert.throws(()=>compileRegistry(courses,{version:'course-academic-evidence-v2',records:[r,r]},baseline,{verifyArtifact:()=>true}));
 r.programmeId=999999;assert.throws(()=>compileRegistry(courses,{version:'course-academic-evidence-v2',records:[r]},baseline,{verifyArtifact:()=>true}));
});
test('stale baseline evidence remains browse-only instead of inheriting old mapping',()=>{
 const b=structuredClone(baseline);b.mappings[0].fingerprint='changed';const r=compileRegistry(courses,makeEvidenceTemplate(courses),b);
 assert.equal(r.mappings.length,baseline.mappings.length-1);assert.equal(r.outcomes[0].status,'STALE_BASELINE_MAPPING_EXCLUDED');
});
