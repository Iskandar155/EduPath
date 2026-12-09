// Evidence-contract extraction, NOT keyword-to-subject inference or a new model.
import {rankingFingerprint} from '../../server/courseRanking.js';
const subjects=['MATH','SCI','BI','BM','HIST','CS','DT','ADDMATH','GEO','ISL','PJPK','PSV'];
const providers={UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my'};
const text=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const check=(ok,message)=>{if(!ok)throw Error(message);};
const hostAllowed=(url,domains)=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d));}catch{return false;}};
export const inModelDomain=values=>values.length>0&&values.length<=2&&new Set(values).size===values.length&&values.every(s=>(values.length===1?subjects:subjects.slice(0,6)).includes(s));
export const featureSignature=values=>[...values].sort().join('|');

function validateSource(s,type,university){
 check(s?.kind===type,'Admission requirements, categories or names cannot supply curriculum features');
 check(text(s.locator)&&sha(s.sha256)&&text(s.artifactPath),'Captured source, SHA256 and exact section required');
 check(s.accessStatus==='CONTENT_INSPECTED','Search snippets alone are not inspected content');
 const domains=type==='COURSE_CURRICULUM'?[providers[university]]:['moe.gov.my','moe.edu.my','edu.my'];
 check(hostAllowed(s.url,domains.filter(Boolean)),'Source host outside the declared institutional scope');
 if(type==='FORM3_CURRICULUM')check(s.masterCopyStatus==='CONFIRMED'||s.masterCopyStatus==='PENDING_AUTHENTICATION','Preserve school-copy uncertainty');
}

export function extractFeatureRecord(record,course,offering,{verifyArtifact=()=>false}={}){
 check(record.programmeId===course.programmeId&&record.offeringId===offering.offeringId,'Exact programme/offering mismatch');
 check(record.fingerprint===rankingFingerprint(course,offering),'Catalogue identity/facts changed; evidence revision required');
 if(record.status==='UNKNOWN')return {status:'UNKNOWN',subjects:[],missing:['COURSE_LEARNING_CONTENT','FORM3_TOPIC_BRIDGE','EXACT_OFFERING_APPLICABILITY']};
 check(record.status==='DRAFT_SOURCE_BACKED','No automatic or fabricated human approval');
 check(record.basis==='CURRICULUM_LEARNING_CONTENT','Only learning content is allowed');
 check(record.applicability==='EXACT_OFFERING_DOCUMENTED','Do not propagate a programme-wide or other-campus mapping without documented applicability');
 check(text(record.applicabilityRationale),'Offering applicability rationale required');
 check(record.humanReviewStatus==='PENDING','This experimental extractor cannot claim human approval');
 check(['PARTIAL','DOCUMENTED_SCOPE_COMPLETE'].includes(record.contentCoverage),'Evidence completeness must be explicit');
 check(Array.isArray(record.bridges)&&record.bridges.length>0,'No subject relevance supplied');
 const refs=[],mapped=[];
 for(const bridge of record.bridges){
  check(subjects.includes(bridge.subjectCode),'Unknown Form 3 subject');
  check(text(bridge.moduleCode)&&text(bridge.moduleTitle)&&text(bridge.learningContent)&&text(bridge.form3Outcome)&&text(bridge.rationale),'Actual module content and curriculum bridge required, not a programme name');
  check(bridge.subjectIdentity==='CONFIRMED_CANONICAL_SUBJECT','CS/ASK and other subject identity ambiguity must be resolved separately');
  validateSource(bridge.courseSource,'COURSE_CURRICULUM',course.university.code);
  validateSource(bridge.form3Source,'FORM3_CURRICULUM',course.university.code);
  for(const s of [bridge.courseSource,bridge.form3Source]){check(verifyArtifact(s),'Missing, changed or out-of-root captured source');refs.push({...s,id:`${s.kind}:${s.sha256}:${s.locator}`});}
  mapped.push(bridge.subjectCode);
 }
 const values=[...new Set(mapped)].sort();
 if(values.includes('CS'))return {status:'SUBJECT_IDENTITY_REVIEW_REQUIRED',subjects:values,missing:['RECORDED_CS_TO_ASK_EQUIVALENCE_NOT_ESTABLISHED']};
 if(!inModelDomain(values))return {status:'MODEL_REVISION_REQUIRED',subjects:values,missing:['NEW_FEATURE_DOMAIN_REQUIRES_DATASET_AND_MODEL_REVISION']};
 return {status:'DRAFT_CANDIDATE_FEATURES',subjects:values,sources:[...new Map(refs.map(s=>[s.id,s])).values()],
  limitations:['Provisional source-backed extraction, not human validation.',`Curriculum coverage: ${record.contentCoverage}.`,
   'Missing bridges are UNKNOWN, not evidence that a subject is irrelevant. Do not compare partial vectors as complete course demand.']};
}

export function compileRegistry(courses,manifest,baseline,{verifyArtifact=()=>false}={}){
 check(manifest?.version==='course-academic-evidence-v2'&&Array.isArray(manifest.records),'Unsupported evidence manifest');
 const indexes=new Map(courses.flatMap(c=>c.offerings.map(o=>[`${c.programmeId}:${o.offeringId}`,{course:c,offering:o}])));
 const mappings=[],outcomes=[],seen=new Set();
 // Preserve, never broaden, the four legacy experimental evidence bindings.
 for(const mapping of baseline.mappings||[]){
  const entry=indexes.get(mapping.key);
  if(entry&&mapping.fingerprint===rankingFingerprint(entry.course,entry.offering))mappings.push(structuredClone(mapping));
  else outcomes.push({key:mapping.key,status:'STALE_BASELINE_MAPPING_EXCLUDED'});
 }
 for(const record of manifest.records){
  const key=`${record.programmeId}:${record.offeringId}`;check(!seen.has(key),'Duplicate evidence record');seen.add(key);
  const entry=indexes.get(key);check(entry,'Record is not an existing visible in-scope offering');
  const extracted=extractFeatureRecord(record,entry.course,entry.offering,{verifyArtifact});
  outcomes.push({key,...extracted});
  if(extracted.status!=='DRAFT_CANDIDATE_FEATURES')continue;
  // Partial evidence is useful for review, but automatically preferring a course
  // because fewer demanding subjects were documented would be misleading.
  if(record.contentCoverage!=='DOCUMENTED_SCOPE_COMPLETE'){
   outcomes.at(-1).status='PARTIAL_CONTENT_REVIEW_ONLY';continue;
  }
  const old=mappings.find(m=>m.key===key);
  check(!old||featureSignature(old.subjects)===featureSignature(extracted.subjects),'Existing experiment changed: create an explicit mapping/model evaluation revision');
  if(old)continue;
  mappings.push({key,fingerprint:record.fingerprint,subjects:extracted.subjects,blocker:null,
   mappingStatus:'DRAFT_PENDING_HUMAN_REVIEW',sources:extracted.sources,limitations:extracted.limitations});
 }
 return {version:'draft-experimental-registry-v2',modelFeatureVersion:'synthetic-course-alignment-v1',mappings,outcomes};
}

export function makeEvidenceTemplate(courses){
 return {version:'course-academic-evidence-v2',records:courses.flatMap(c=>c.offerings.map(o=>({
  programmeId:c.programmeId,offeringId:o.offeringId,officialCode:c.officialCode,programmeName:c.name,
  university:c.university.code,field:c.field,level:c.level,campus:o.facts.campus,
  academicSession:o.academicSession,fingerprint:rankingFingerprint(c,o),status:'UNKNOWN',
  basis:'CURRICULUM_LEARNING_CONTENT',contentCoverage:null,applicability:null,applicabilityRationale:null,
  humanReviewStatus:'PENDING',bridges:[]
 })))};
}
