import {additions,evidenceFor} from './coverageEvidence.js';
import original from './studentProgrammeScope.json' with {type:'json'};
import extensions from './planningFields.json' with {type:'json'};
import decisions from './phase5hReview.json' with {type:'json'};
import revisions from './phase5iReview.json' with {type:'json'};
const phase5i=new Map(revisions.map(d=>[d.id,d]));
const phase5h=new Map(decisions.map(d=>[d.id,d]));
const reviewed=[...original,...additions];
// Reversible display policy, NOT database categories or new prediction labels.
export const STUDENT_SCOPE_VERSION='five-field-reference-v5';
export const STUDENT_FIELDS={
 COMPUTING:{enabled:true,parent:'TECHNOLOGY',bm:'Pengkomputeran',en:'Computing'},
 ICT:{enabled:true,parent:'TECHNOLOGY',bm:'ICT',en:'ICT'},
 BUSINESS_STUDIES:{enabled:true,parent:'BUSINESS',bm:'Perniagaan',en:'Business'},
 ACCOUNTING:{enabled:true,parent:'BUSINESS',bm:'Perakaunan',en:'Accounting'},
 ENGINEERING:{enabled:true,parent:'ENGINEERING',bm:'Kejuruteraan',en:'Engineering'}
};
export const ACTIVE_STUDENT_FIELDS=Object.keys(STUDENT_FIELDS).filter(k=>STUDENT_FIELDS[k].enabled);
export const scopeParent=field=>STUDENT_FIELDS[field]?.parent||field;
export const scopeName=(field,language='en')=>STUDENT_FIELDS[field]?.[language]||field;
export const supportedSubfields=parent=>ACTIVE_STUDENT_FIELDS.filter(f=>scopeParent(f)===parent);
export const isActiveStudentField=field=>ACTIVE_STUDENT_FIELDS.includes(field);
const normalize=s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
// IDs keep all relationships intact. Name, provider and code guards prevent a
// changed/reused record from inheriting a reviewed mapping silently.
// Supplementary curriculum links are independent of both publication and model support.
function exactLink(p,ref){
 if(!ref||ref.level!==p.level||ref.name!==p.name||
    ref.officialCode!==p.officialCode||ref.provider!==(p.provider?.code||p.university?.universityCode)||
    (p.university?.universityCode&&p.university.universityCode!==ref.provider)||
    (p.fieldOfStudy!==undefined&&p.fieldOfStudy!==ref.fieldOfStudy))return null;
 return ref;
}
export const review5h=p=>exactLink(p,phase5h.get(p?.id));
export const currentReview=p=>exactLink(p,phase5i.get(p?.id))||review5h(p);
export function planningLink(p){
 const ref=exactLink(p,extensions.find(r=>r.id===p?.id))||currentReview(p);
 return ref&&(!ref.decision||ref.decision==='IN_SCOPE')&&isActiveStudentField(ref.field)?ref:null;
}
export function programmeFields(p){
 return [...new Set([programmeSubfield(p),planningLink(p)?.field].filter(Boolean))];
}
export function programmeSubfield(programme) {
 const p=programme?.programme||programme;if(!p)return null;
 const match=reviewed.find(r=>r.id===p.id);if(!match)return planningLink(p)?.field||null;
 if(!isActiveStudentField(match.field))return null;
 if(match.sources)return evidenceFor(p)?.field||null;
 const provider=p.provider?.code||p.university?.universityCode;
 if(match.level&&p.level&&match.level!==p.level)return null;
 if(p.university?.universityCode&&normalize(p.university.universityCode)!==normalize(match.provider))return null;
 if(normalize(p.name)!==normalize(match.name)||provider&&normalize(provider)!==normalize(match.provider)||p.officialCode&&p.officialCode!==match.officialCode||p.fieldOfStudy&&p.fieldOfStudy!==match.fieldOfStudy)return null;
 return match.field;
}
export const studentProgrammeAllowed=p=>Boolean(programmeSubfield(p));
// A course snapshot uses programmeId and university.code, unlike a Prisma row.
// Never repair a mismatched campus with a live or summary catalogue record.
export function savedCourseDestination(snapshot) {
 const {programme:p,offering:o}=snapshot||{};
 if(!Number.isSafeInteger(p?.programmeId)||p.programmeId<=0||
    !Number.isSafeInteger(o?.offeringId)||o.offeringId<=0||o.programmeId!==p.programmeId)return null;
 return {programme:p,offering:o,field:snapshot.selection?.field??null};
}
export function historyOutsideScope(record) {
 const unified=record?.decisionTrace?.unifiedRoadmap;
 if(unified){
  const field=unified.selection?.field;
  return !isActiveStudentField(field)||unifiedProgrammes(unified).some(p=>
   !programmeFields({...p,id:p.programmeId,university:{universityCode:p.university?.code}}).includes(field)||
   !p.offerings?.length||p.offerings.some(o=>o.programmeId!==p.programmeId||!o.offeringId));
 }
 const course=record?.decisionTrace?.courseRoadmap;
 if(course){
  const destination=savedCourseDestination(course);
  if(!destination)return true;
  const {programme:p,field}=destination;
  const mapped=programmeSubfield({...p,id:p.programmeId,university:{universityCode:p.university?.code}});
  return !mapped||mapped!==field||(p.field!=null&&p.field!==mapped);
 }
 const snapshot=record?.decisionTrace?.roadmapSnapshot||record;
 if(snapshot?.recommended){
  return [snapshot.recommended,snapshot.interest].filter(Boolean).some(plan=>
   plan.field&&!isActiveStudentField(plan.field)&&!supportedSubfields(plan.field).length||
   [...(plan.postSpm||[]),...(plan.degrees||[])].some(o=>!studentProgrammeAllowed(o.course?.programme||{...o,id:o.programmeId})));
 }
 const p=record?.decisionTrace?.catalogueSnapshot?.programme||record?.programme;
 const parent=record?.decisionTrace?.inputSnapshot?.analysis?.primary;
 return p?!studentProgrammeAllowed(p):Boolean(parent&&!supportedSubfields(parent).length);
}
export {reviewed as REVIEWED_PROGRAMME_SCOPE};
export function unifiedProgrammes(s){
 return [...s.postSpm.filter(p=>!p.routeOnly),...s.degrees,...(s.preferredExtra?[s.preferredExtra]:[])];
}
