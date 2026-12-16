import {admissionReview} from './planningEvidence.js';
import {officialCourseSource} from '../shared/courseRoadmapPresentation.js';
import {displayRequirements} from '../shared/catalogueCompleteness.js';
import {currentReview,programmeFields,planningLink,programmeSubfield,ACTIVE_STUDENT_FIELDS,REVIEWED_PROGRAMME_SCOPE} from '../shared/studentScope.js';
import {campusReference,evidenceFor,revision} from '../shared/coverageEvidence.js';
import {catalogueFacts,programmeCompleteness} from '../shared/catalogueCompleteness.js';
import {candidateDecision,collectCandidates} from './roadmapCandidates.js';
import {catalogueConfiguration} from './catalogueTree.js';
import {hasProgrammeEvidence} from './recommendationEvidence.js';
import {isReferenceVisible} from './catalogueVisibility.js';
import {offeringInclude,hash} from './catalogue.js';
import {approvalState} from './catalogueApproval.js';
import previous from '../docs/phase5d/programmes.json' with {type:'json'};

// Manual triage of the prior inventory, never a student inclusion rule. New,
// mixed or renamed awards remain uncertain until a separate evidence review.
const mixed=new Set([45,49,50,53,55,56,57,58,59,61,70,71,72,73,74,75,76,80,81,82,90,92,
  93,94,95,108,111,112,113,116,120,125,126,127,134,136,140,141,142,146,147,149,152,154,
  176,181,182,183,184,185,186,188,189,193,194,197,227,231,232,233,234,235,244,246,247,
  249,250,252,253,257,259,275,277,286,287,288,298,299,300,314,315,323,325,327,332,338,
  339,341,344,345,346,347,348,349,350,351,352,369,370,381,382,389,421,422,424,425,426,
  432,435,436,437,438,446,453,494,497,506,520]);
const prior=new Map(previous.map(p=>[p.id,p]));
const provider=p=>p.provider?.code||p.university?.universityCode;
function exclusion(p){
  if(!isReferenceVisible({programme:p}))return 'INACTIVE_OR_HISTORICAL';
  if(REVIEWED_PROGRAMME_SCOPE.some(m=>m.id===p.id))return 'MAPPING_MISMATCH';
  const decision=currentReview(p)?.decision;
  if(decision==='OUT_OF_SCOPE')return 'OUTSIDE_SCOPE';
  if(decision==='NEEDS_REVIEW')return p.id===341?'IDENTITY_REVIEW':'REVIEW_FIELD';
  const old=prior.get(p.id);
  if(!old||old.name!==p.name||old.provider!==provider(p)||old.officialCode!==p.officialCode||old.level!==p.level)
    return 'REVIEW_FIELD';
  if(p.id===332||p.id===341)return 'IDENTITY_REVIEW';
  if(!p.faculty||mixed.has(p.id))return 'REVIEW_FIELD';
  return 'OUTSIDE_SCOPE';
}

export function coverageReview(ps,rows,config){
  const predictions=new Map(),groups=new Map();
  for(const field of ACTIVE_STUDENT_FIELDS){
    const {post,degrees}=collectCandidates(rows,field);
    for(const p of [...post,...degrees])for(const o of p.offerings){
      if(p.field!==programmeSubfield(rows.find(r=>r.id===o.offeringId).programme))continue;
      const mapping=config?.registry.mappings.find(m=>m.key===p.programmeId+':'+o.offeringId);
      predictions.set(o.offeringId,!config?'NOT_CHECKED':!mapping?'NO_EXACT_PROFILE':
        mapping.fingerprint===config.fingerprint(p,o)?'PROFILE_MATCH':'FINGERPRINT_CHANGED');
    }
  }
  for(const o of rows){
    const d=candidateDecision(o),state=programmeCompleteness(o),p=o.programme;
    const reasons=d.reasons.map(r=>r==='NO_REVIEWED_FIELD'?exclusion(p):r);
    if(!hasProgrammeEvidence(o))reasons.push('IDENTITY_EVIDENCE');
    if(!groups.has(p.id))groups.set(p.id,[]);
    const requirements=displayRequirements(o);
    const admission=admissionReview(o,requirements);
    groups.get(p.id).push({id:o.id,admission,session:o.academicSession,
      sourceUrl:officialCourseSource(o.source?.url,provider(p)),
      sources:[...new Set(requirements.map(r=>officialCourseSource(r.sourceUrl,provider(p))).filter(Boolean))],status:d.status,visibility:state.visibility,approval:approvalState(o),
      verification:o.verificationStatus,sourceId:o.sourceId,campus:catalogueFacts(o).campus,
      campusReference:campusReference(o)?.provenance.sourceUrl,missing:state.missing,
      reasons:[...new Set(reasons)],ml:predictions.get(o.id)||'NOT_CANDIDATE',routes:d.routeFields});
  }
  const programmes=ps.map(p=>{
    const field=programmeSubfield(p),ref=planningLink(p)||evidenceFor(p);
    const offers=groups.get(p.id)||[];
    const status=['CANDIDATE','GENERAL_ROUTE','BROWSE_ONLY'].find(s=>offers.some(o=>o.status===s))||
      (!offers.length&&field&&isReferenceVisible({programme:p})&&!['HIDDEN','ARCHIVED'].includes(p.catalogueMetadata?.studentVisibility?.state)?'BROWSE_ONLY':'EXCLUDED');
    const reason=status==='EXCLUDED'?exclusion(p):status==='BROWSE_ONLY'?offers.length?'INCOMPLETE':'NO_OFFERING':null;
    const matched=offers.filter(o=>o.ml==='PROFILE_MATCH').map(o=>o.id);
    const eligible=offers.filter(o=>o.status==='CANDIDATE');
    const lead=p.id===322&&eligible.some(o=>o.id===284);
    const readiness=status!=='CANDIDATE'?null:!config?'NOT_CHECKED':matched.length?'PROFILE_MATCH':
      eligible.some(o=>o.ml==='FINGERPRINT_CHANGED')?'FINGERPRINT_CHANGED':lead?'CHECK_ASK_IDENTITY':
      ref?'REVIEW_CURRICULUM_BRIDGE':'NEED_CURRICULUM';
    const identity={id:p.id,name:p.name,provider:provider(p),officialCode:p.officialCode,level:p.level,fieldOfStudy:p.fieldOfStudy};
    const scope=status==='CANDIDATE'||status==='GENERAL_ROUTE'?'IN_SCOPE':
      reason==='OUTSIDE_SCOPE'?'OUT_OF_SCOPE':'NEEDS_REVIEW';
    const admission=offers.some(o=>['CANDIDATE','GENERAL_ROUTE'].includes(o.status)&&o.admission.status==='PARTIALLY_VERIFIED')?
      'PARTIALLY_VERIFIED':'NOT_VERIFIED';
    return {...identity,scope,admission,fields:programmeFields(p),faculty:p.faculty,publication:p.status,status,reason,field,matched,readiness,
      guidance:ref||currentReview(p),offers,identityHash:hash(identity),
      missingProfile:status==='CANDIDATE'&&config?eligible.filter(o=>!matched.includes(o.id)).map(o=>o.id):[],
      missing:offers.length?[...new Set(offers.flatMap(o=>o.missing))]:['NO_OFFERING']};
  });
  return {revision,modelChecked:!!config,programmes};
}

export async function readCoverage(db){
  const [ps,rows,config]=await Promise.all([
    db.degreeProgramme.findMany({include:{provider:true,university:true},orderBy:{id:'asc'}}),
    db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}),
    catalogueConfiguration().catch(()=>null)
  ]);
  return coverageReview(ps,rows,config);
}
