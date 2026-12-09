// Draft provenance/freshness only; not a classifier or automatic label policy.
import {digest,evidenceHash,courseHash,LABELS,RUBRIC} from '../course_profile_pilot_v1/data.mjs';
import {requiredMissing} from '../course_profile_pilot_v1/validation.mjs';
const requireValue=(v,message)=>{if(!v)throw Error(message);};
const text=v=>typeof v==='string'&&v.trim().length>0;
export const suggestionHash=s=>{const {draftHash,...content}=s;return digest(content);};
export function draftFreshness(draft,bundle){
 const pair=bundle.pairs.find(p=>p.pairId===draft.pairId),profile=bundle.profiles.find(p=>p.profileId===pair?.context.courseProfileRef);
 return Boolean(pair&&profile?.review.status==='ADOPTED_RESEARCH_PROVISIONAL'&&draft.evidenceHash===evidenceHash(pair)&&draft.courseContentHash===courseHash(profile)&&draft.profileAdoptionHash===digest(profile.review));
}
export function validateDrafts(drafts,bundle,{requireFresh=false}={}){
 requireValue(drafts?.version==='ai-business-drafts-v1'&&drafts.status==='AI_ASSISTED_DRAFT'&&drafts.adoptionStatus==='NOT_RESEARCHER_ADOPTED','AI drafts must remain unadopted suggestions.');
 requireValue(drafts.rubricRevision===RUBRIC&&drafts.generationMethod==='ONE_OFF_AI_AUTHORED_NOT_MODEL_PREDICTION','Unexpected draft provenance or rubric.');
 requireValue(Array.isArray(drafts.suggestions)&&drafts.suggestions.length===bundle.pairs.length,'A separate suggestion is required for every pair.');
 requireValue(new Set(drafts.suggestions.map(s=>s.pairId)).size===bundle.pairs.length,'Duplicate suggestion pair.');
 for(const s of drafts.suggestions){
  requireValue(s.status==='AI_ASSISTED_DRAFT'&&s.adoptionStatus==='NOT_RESEARCHER_ADOPTED','Suggestion must not assert completed research adoption.');
  requireValue(s.researcherRef===null&&s.reviewedAt===null&&s.acknowledged===false,'Draft cannot fabricate a researcher, review date or acknowledgement.');
  const pair=bundle.pairs.find(p=>p.pairId===s.pairId);requireValue(pair,'Unknown suggestion pair.');
  requireValue([...LABELS,'DEFERRED'].includes(s.suggestedLabel)&&text(s.suggestedRationale),'Invalid draft label or rationale.');
  for(const name of ['academicStrengths','preparationNeeds','uncertainty'])requireValue(Array.isArray(s[name])&&s[name].length>0&&s[name].every(text),'Draft explanation lists required.');
  requireValue(s.draftHash===suggestionHash(s),'Suggestion content hash mismatch.');
  const fresh=draftFreshness(s,bundle);if(requireFresh)requireValue(fresh,'Suggestion evidence/profile adoption changed.');
  if(fresh){const profile=bundle.profiles.find(p=>p.profileId===pair.context.courseProfileRef),student=bundle.students.find(s=>s.studentRef===pair.context.studentRef);
   if(requiredMissing(student,profile).length)requireValue(s.suggestedLabel==='DEFERRED','Missing required grades must be DEFERRED, never F.');}
 }
 return true;
}
export function draftView(drafts,events,bundle){
 if(!drafts)return null;
 return {drafts,events,rows:drafts.suggestions.map(s=>{
  const latest=[...events].reverse().find(e=>e.pairId===s.pairId),pair=bundle.pairs.find(p=>p.pairId===s.pairId),fresh=draftFreshness(s,bundle);
  return {pairId:s.pairId,fresh,outcome:!fresh?'STALE':latest?.action==='ACCEPTED'&&latest.decisionHash!==digest(pair.decision)?'DECISION_CHANGED':latest?.action||'PENDING',latest};
 })};
}
export function validateDraftAudit(audit,drafts){
 requireValue(drafts&&audit?.version==='ai-draft-events-v1'&&audit.suggestionsHash===digest(drafts)&&Array.isArray(audit.events),'AI review provenance does not match its suggestion file.');
 const ids=new Set();
 for(const event of audit.events){
  const draft=drafts.suggestions.find(s=>s.pairId===event.pairId);
  requireValue(text(event.eventId)&&!ids.has(event.eventId),'Duplicate/missing AI review event identity.');ids.add(event.eventId);
  requireValue(draft&&event.sourceDraftHash===draft.draftHash&&event.sourceSetId===drafts.setId&&event.sourceOrigin==='AI_ASSISTED_DRAFT'&&event.reviewedEvidenceHash===draft.evidenceHash,'AI review event evidence mismatch.');
  requireValue(/^[A-Z][A-Z0-9_-]{2,39}$/.test(event.actualResearcherRef||'')&&typeof event.reviewedAt==='string'&&Number.isFinite(Date.parse(event.reviewedAt))&&new Date(event.reviewedAt).toISOString()===event.reviewedAt,'AI review event requires an actual actor declaration and timestamp.');
  requireValue(event.action==='REJECTED'?text(event.reason):event.action==='ACCEPTED'&&/^[a-f0-9]{64}$/.test(event.decisionHash||'')&&typeof event.editedFromDraft==='boolean','Invalid AI review action.');
 }
 return true;
}
