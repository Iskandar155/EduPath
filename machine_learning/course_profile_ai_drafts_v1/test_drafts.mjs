// All submitted test judgements go to OS temporary TEST folders, never real checkpoints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {readBundle} from '../course_profile_pilot_v1/workflow.mjs';
import {digest} from '../course_profile_pilot_v1/data.mjs';
import {validateDrafts,suggestionHash,validateDraftAudit} from '../course_profile_review_ui/ai-drafts.mjs';
import {createReviewService} from '../course_profile_review_ui/service.mjs';
export const suggestionsFile=fileURLToPath(new URL('./draft-v1/ai-suggestions.json',import.meta.url));
const drafts=JSON.parse(await readFile(suggestionsFile,'utf8')),original=await readBundle(drafts.sourceCheckpoint);
const setup=async()=>createReviewService({source:drafts.sourceCheckpoint,suggestionsFile,storage:await mkdtemp(join(tmpdir(),'edupath-ai-TEST-'))});
const body=(service,s=drafts.suggestions[0])=>({revision:service.state().revision,pairId:s.pairId,draftHash:s.draftHash,choice:s.suggestedLabel,rationale:s.suggestedRationale,academicStrengths:s.academicStrengths,preparationNeeds:s.preparationNeeds,uncertainty:s.uncertainty,actualResearcherRef:'TEST-ONLY',confirm:true});
test('36 separate unadopted suggestions preserve source checkpoint, identities, hashes and grouping',()=>{
 assert.equal(digest(original),drafts.sourceBundleHash);assert.equal(validateDrafts(drafts,original,{requireFresh:true}),true);
 assert.equal(original.profiles.filter(p=>p.review.status==='ADOPTED_RESEARCH_PROVISIONAL').length,3);
 assert.ok(original.pairs.every(p=>p.decision.status==='NOT_REVIEWED'));
 assert.deepEqual(Object.fromEntries(['STRONG_FOUNDATION','DEVELOPING_FOUNDATION','PREPARATION_PRIORITY','DEFERRED'].map(l=>[l,drafts.suggestions.filter(s=>s.suggestedLabel===l).length])),{STRONG_FOUNDATION:7,DEVELOPING_FOUNDATION:17,PREPARATION_PRIORITY:6,DEFERRED:6});
});
test('opening/viewing cannot adopt suggestions or populate human decision fields',async()=>{
 const s=await setup();assert.equal(s.state().report.unreviewed,36);assert.equal(s.state().revision,0);assert.equal(s.state().checkpoint,null);
 assert.ok(s.state().ai.rows.every(r=>r.outcome==='PENDING'));s.state().ai.drafts.suggestions[0].suggestedLabel='tampered';assert.equal(s.state().ai.drafts.suggestions[0].suggestedLabel,drafts.suggestions[0].suggestedLabel);
});
test('duplicate, incomplete, tampered and fabricated-reviewed drafts reject',()=>{
 for(const edit of [d=>d.suggestions.pop(),d=>d.suggestions[1]=d.suggestions[0],d=>d.suggestions[0].suggestedRationale='tamper',d=>d.suggestions[0].researcherRef='FALSE-REVIEWER',d=>d.suggestions[0].reviewedAt=new Date().toISOString(),d=>d.suggestions[0].acknowledged=true]){
  const d=structuredClone(drafts);edit(d);assert.throws(()=>validateDrafts(d,original));
 }
});
test('missing supporting/central grades must remain deferred; missing Science is not F',()=>{
 const d=structuredClone(drafts),s=d.suggestions.find(s=>s.pairId.includes('010'));s.suggestedLabel='STRONG_FOUNDATION';s.draftHash=suggestionHash(s);assert.throws(()=>validateDrafts(d,original),/Missing required/);
 const science=original.pairs.filter(p=>p.context.studentRef.endsWith('011'));assert.ok(science.every(p=>p.evidence.grades.SCI===null));
 assert.ok(drafts.suggestions.filter(s=>s.pairId.includes('011')).every(s=>s.uncertainty.some(u=>u.includes('SCI is missing'))));
});
test('explicit confirmation, researcher and matching draft required; no bulk action',async()=>{
 const s=await setup();for(const change of [{confirm:false},{actualResearcherRef:''},{draftHash:'bad'}])await assert.rejects(s.action('accept-draft',{...body(s),...change}));
 await assert.rejects(s.action('accept-all',{revision:0}),/Unknown/);assert.equal(s.state().revision,0);
});
test('edited individual acceptance validates, records actual action and preserves original profiles',async()=>{
 const s=await setup(),before=new Date().toISOString();let result=await s.action('accept-draft',{...body(s),choice:'PREPARATION_PRIORITY',rationale:'TEST ONLY: edited decision to exercise the API, not a genuine judgement.'});
 assert.equal(result.report.labelled,1);assert.equal(result.bundle.pairs[0].decision.targetLabel,'PREPARATION_PRIORITY');assert.match(result.bundle.pairs[0].decision.rationale,/AI-assisted draft/);
 assert.ok(result.bundle.pairs[0].decision.reviewedAt>=before);assert.equal(result.ai.events[0].editedFromDraft,true);
 assert.deepEqual(result.bundle.profiles,original.profiles);assert.deepEqual(result.bundle.students,original.students);
 assert.deepEqual(result.bundle.pairs.map(p=>p.evidence),original.pairs.map(p=>p.evidence));assert.equal(result.ai.rows[0].outcome,'ACCEPTED');
 assert.equal(result.ai.drafts.suggestions[0].reviewedAt,null);assert.equal(digest(await readBundle(drafts.sourceCheckpoint)),drafts.sourceBundleHash);
});
test('reject records an explicit separate action without filling or erasing decisions',async()=>{
 const s=await setup(),first=drafts.suggestions[0],reject=()=>({revision:s.state().revision,pairId:first.pairId,draftHash:first.draftHash,reason:'TEST ONLY rejection.',actualResearcherRef:'TEST-ONLY',confirm:true});
 await assert.rejects(s.action('reject-draft',{...reject(),confirm:false}));await s.action('reject-draft',reject());assert.equal(s.state().report.unreviewed,36);
 await s.action('accept-draft',body(s));const decision=s.state().bundle.pairs[0].decision;await s.action('reject-draft',reject());assert.deepEqual(s.state().bundle.pairs[0].decision,decision);
 assert.equal(s.state().ai.rows[0].outcome,'REJECTED');assert.equal(s.state().ai.events.length,3);
});
test('missing-grade edited label rejected, deferral retains null target',async()=>{
 const s=await setup(),draft=drafts.suggestions.find(s=>s.pairId.includes('010'));
 await assert.rejects(s.action('accept-draft',{...body(s,draft),choice:'STRONG_FOUNDATION'}),/grade missing/);
 await s.action('accept-draft',body(s,draft));const p=s.state().bundle.pairs.find(p=>p.pairId===draft.pairId);assert.equal(p.decision.status,'DEFERRED');assert.equal(p.decision.targetLabel,null);
});
test('changed profile invalidates only its 12 drafts and blocks stale acceptance',async()=>{
 const s=await setup(),p=structuredClone(s.state().bundle.profiles[0]);p.academicProfile.MATH.rationale+=' TEST ONLY changed assumption.';
 await s.action('edit-profile',{revision:0,profileId:p.profileId,academicProfile:p.academicProfile,assumptions:p.assumptions,acknowledgeInvalidation:true});
 assert.equal(s.state().ai.rows.filter(r=>r.outcome==='STALE').length,12);await assert.rejects(s.action('accept-draft',body(s)),/stale/);
});
test('concurrent acceptance cannot duplicate same revision; partial reviewed export rejects',async()=>{
 const s=await setup(),b=body(s);const results=await Promise.allSettled([s.action('accept-draft',b),s.action('accept-draft',b)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(s.state().ai.events.length,1);
 await assert.rejects(s.action('export',{revision:s.state().revision,name:'review-test',mode:'REVIEWED'}),/blocked/);
});
test('new exports and resumed checkpoints preserve AI provenance, reject malformed audit',async()=>{
 const s=await setup();await s.action('accept-draft',body(s));const r=await s.action('export',{revision:1,name:'review-test-ai',mode:'DRAFT'});
 assert.equal((await readdir(r.lastExport.path)).length,6);
 const resumed=await createReviewService({source:r.lastExport.path,storage:await mkdtemp(join(tmpdir(),'edupath-ai-resume-TEST-'))});
 assert.equal(resumed.state().ai.rows[0].outcome,'ACCEPTED');assert.equal(resumed.state().report.labelled,1);
 const audit=JSON.parse(await readFile(join(r.lastExport.path,'ai-draft-review.json'),'utf8'));assert.equal(validateDraftAudit(audit,drafts),true);
 audit.events[0].reviewedAt=null;assert.throws(()=>validateDraftAudit(audit,drafts));
});
