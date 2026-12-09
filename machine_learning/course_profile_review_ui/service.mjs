// Research-only adapter. Original Phase 4D.2 contracts remain authoritative.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {readBundle,writeNewBundle,catalogueSource} from '../course_profile_pilot_v1/workflow.mjs';
import {validateBundle} from '../course_profile_pilot_v1/validation.mjs';
import {blankProfileReview,courseHash,makePair,evidenceHash,RUBRIC,LABELS,SUBJECTS,EMPHASIS,digest} from '../course_profile_pilot_v1/data.mjs';
import {validateDrafts,draftFreshness,draftView,validateDraftAudit} from './ai-drafts.mjs';

export class ReviewError extends Error {constructor(message,status=422){super(message);this.status=status;}}
const requireKeys=(v,expected)=>{if(!v||typeof v!=='object'||Array.isArray(v)||!isDeepStrictEqual(Object.keys(v).sort(),expected.sort()))throw new ReviewError('Missing or unexpected request fields.');};
export async function createReviewService({source,storage,suggestionsFile,clock=()=>new Date().toISOString(),writer=writeNewBundle}){
 const {catalogue,sha}=await catalogueSource();
 let bundle=await readBundle(source),revision=0,checkpoint=null,lastExport=null;
 validateBundle(bundle,catalogue,sha);
 const optional=async path=>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}};
 const drafts=suggestionsFile?JSON.parse(await readFile(suggestionsFile,'utf8')):await optional(join(source,'ai-draft-suggestions.json'));
 const audit=await optional(join(source,'ai-draft-review.json'));let events=audit?.events||[];
 if(drafts)validateDrafts(drafts,bundle);
 if(audit)validateDraftAudit(audit,drafts);
 const sessionPath=join(resolve(storage),'sessions','session-'+randomUUID());
 let tail=Promise.resolve();
 const serial=work=>{const result=tail.then(work);tail=result.catch(()=>{});return result;};
 const validate=b=>validateBundle(b,catalogue,sha);
 const state=()=>({bundle:structuredClone(bundle),revision,checkpoint,lastExport,source:resolve(source),report:validate(bundle),
  subjects:SUBJECTS,emphasis:EMPHASIS,labels:LABELS,
  adoptedProfiles:bundle.profiles.filter(p=>p.review.status==='ADOPTED_RESEARCH_PROVISIONAL').length,ai:structuredClone(draftView(drafts,events,bundle))});
 async function persist(destination,next,nextEvents){
  await writer(destination,next);
  if(drafts){
   await writeFile(join(destination,'ai-draft-suggestions.json'),JSON.stringify(drafts,null,2)+'\n',{flag:'wx'});
   await writeFile(join(destination,'ai-draft-review.json'),JSON.stringify({version:'ai-draft-events-v1',suggestionsHash:digest(drafts),events:nextEvents},null,2)+'\n',{flag:'wx'});
  }
 }
 async function commit(next,nextEvents=events){
  validate(next); // Validation BEFORE any success state or write.
  await mkdir(sessionPath,{recursive:true});
  const destination=join(sessionPath,`step-${String(revision+1).padStart(4,'0')}-${randomUUID()}`);
  await persist(destination,next,nextEvents); // Always a new directory; previous revisions survive.
  bundle=next;events=nextEvents;revision++;checkpoint=destination;return state();
 }
 function current(body){if(body.revision!==revision)throw new ReviewError('This page is stale. Reload saved state before submitting another change.',409);}
 return {state,action:(kind,body)=>serial(async()=>{
  current(body);
  if(kind==='accept-draft'||kind==='reject-draft'){
   requireKeys(body,kind==='accept-draft'?['revision','pairId','draftHash','choice','rationale','academicStrengths','preparationNeeds','uncertainty','actualResearcherRef','confirm']:['revision','pairId','draftHash','reason','actualResearcherRef','confirm']);
   const draft=drafts?.suggestions.find(s=>s.pairId===body.pairId);
   if(!draft||draft.draftHash!==body.draftHash)throw new ReviewError('The AI suggestion is missing or changed. Reload the review table.',409);
   if(body.confirm!==true||typeof body.actualResearcherRef!=='string'||!/^[A-Z][A-Z0-9_-]{2,39}$/.test(body.actualResearcherRef))throw new ReviewError('Explicit action and your actual researcher reference are required.');
   const timestamp=clock(),next=structuredClone(bundle),pair=next.pairs.find(p=>p.pairId===draft.pairId);
   let event={eventId:randomUUID(),pairId:draft.pairId,sourceDraftHash:draft.draftHash,sourceSetId:drafts.setId,sourceOrigin:'AI_ASSISTED_DRAFT',
    action:kind==='accept-draft'?'ACCEPTED':'REJECTED',actualResearcherRef:body.actualResearcherRef,reviewedAt:timestamp,
    reviewedEvidenceHash:draft.evidenceHash};
   if(kind==='reject-draft'){
    if(typeof body.reason!=='string'||!body.reason.trim())throw new ReviewError('Record your own reason for rejecting this draft.');
    event.reason=body.reason; // Existing researcher decisions remain untouched.
   }else{
    if(!draftFreshness(draft,bundle))throw new ReviewError('This AI draft is stale: grades, profile content or adoption changed. Obtain a fresh suggestion or review manually.',409);
    if(![...LABELS,'DEFERRED'].includes(body.choice)||typeof body.rationale!=='string'||!body.rationale.trim())throw new ReviewError('An explicit label/deferral and rationale are required.');
    pair.decision={status:body.choice==='DEFERRED'?'DEFERRED':'LABELLED',targetLabel:body.choice==='DEFERRED'?null:body.choice,
     rationale:'[AI-assisted draft reviewed/edited and explicitly adopted by the researcher; not independent ground truth.] '+body.rationale,
     academicStrengths:body.academicStrengths,preparationNeeds:body.preparationNeeds,uncertainty:body.uncertainty,
     actualResearcherRef:body.actualResearcherRef,labelOrigin:'RESEARCHER_PROVISIONAL',reviewedAt:timestamp,rubricRevision:RUBRIC,
     explicitlyAdopted:true,reviewedEvidenceHash:evidenceHash(pair)};
    event.decisionHash=digest(pair.decision);
    event.editedFromDraft=!isDeepStrictEqual([body.choice,body.rationale,body.academicStrengths,body.preparationNeeds,body.uncertainty],
     [draft.suggestedLabel,draft.suggestedRationale,draft.academicStrengths,draft.preparationNeeds,draft.uncertainty]);
   }
   return commit(next,[...events,event]);
  }
  if(kind==='edit-profile'){
   requireKeys(body,['revision','profileId','academicProfile','assumptions','acknowledgeInvalidation']);
   const next=structuredClone(bundle),p=next.profiles.find(p=>p.profileId===body.profileId);
   if(!p)throw new ReviewError('Course profile not found.',404);
   if(body.acknowledgeInvalidation!==true)throw new ReviewError('Confirm that editing resets this profile adoption and its pair reviews in the new working revision.');
   if(isDeepStrictEqual(p.academicProfile,body.academicProfile)&&isDeepStrictEqual(p.assumptions,body.assumptions))return state();
   p.academicProfile=structuredClone(body.academicProfile);p.assumptions=structuredClone(body.assumptions);p.revision++;
   p.review=blankProfileReview();
   next.pairs=next.pairs.map(pair=>pair.context.courseProfileRef===p.profileId?makePair(next.students.find(s=>s.studentRef===pair.context.studentRef),p):pair);
   return commit(next);
  }
  if(kind==='adopt-profile'){
   requireKeys(body,['revision','profileId','actualResearcherRef','rationale','confirm']);
   if(body.confirm!==true)throw new ReviewError('Explicit profile adoption is required.');
   const next=structuredClone(bundle),p=next.profiles.find(p=>p.profileId===body.profileId);
   if(!p)throw new ReviewError('Course profile not found.',404);
   if(p.review.status==='ADOPTED_RESEARCH_PROVISIONAL')throw new ReviewError('This profile is already adopted. Edit a new revision to change it.',409);
   p.review={status:'ADOPTED_RESEARCH_PROVISIONAL',actualResearcherRef:body.actualResearcherRef,adoptedAt:clock(),
    rationale:body.rationale,reviewedContentHash:courseHash(p)};
   return commit(next);
  }
  if(kind==='review-pair'){
   requireKeys(body,['revision','pairId','choice','rationale','academicStrengths','preparationNeeds','uncertainty','actualResearcherRef','confirm']);
   if(body.confirm!==true)throw new ReviewError('Explicit review submission is required.');
   if(![...LABELS,'DEFERRED'].includes(body.choice))throw new ReviewError('Choose a label or DEFERRED; nothing is preselected.');
   const next=structuredClone(bundle),p=next.pairs.find(p=>p.pairId===body.pairId);
   if(!p)throw new ReviewError('Pair not found.',404);
   p.decision={status:body.choice==='DEFERRED'?'DEFERRED':'LABELLED',targetLabel:body.choice==='DEFERRED'?null:body.choice,
    rationale:body.rationale,academicStrengths:body.academicStrengths,preparationNeeds:body.preparationNeeds,uncertainty:body.uncertainty,
    actualResearcherRef:body.actualResearcherRef,labelOrigin:'RESEARCHER_PROVISIONAL',reviewedAt:clock(),rubricRevision:RUBRIC,
    explicitlyAdopted:true,reviewedEvidenceHash:evidenceHash(p)};
   return commit(next);
  }
  if(kind==='export'){
   requireKeys(body,['revision','name','mode']);
   if(typeof body.name!=='string'||!/^review-[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$/.test(body.name))throw new ReviewError('Use a new name beginning review-, with letters, digits, hyphens or underscores only.');
   if(!['DRAFT','REVIEWED'].includes(body.mode))throw new ReviewError('Choose draft or reviewed revision.');
   const report=validate(bundle);
   if(body.mode==='REVIEWED'&&!report.reviewReadyForFutureTraining)throw new ReviewError('Reviewed export is blocked: adopt all profiles and complete all pair reviews, with at least one labelled pair. Draft export is still available.',409);
   const exportRoot=join(resolve(storage),'exports');await mkdir(exportRoot,{recursive:true});
   const destination=join(exportRoot,body.name);
   try{await persist(destination,structuredClone(bundle),events);}catch(e){if(e.code==='EEXIST')throw new ReviewError('That export already exists. Choose a new revision name; nothing was overwritten.',409);throw e;}
   lastExport={path:destination,mode:body.mode,reviewReady:report.reviewReadyForFutureTraining};
   return state();
  }
  throw new ReviewError('Unknown research action.',404);
 })};
}
