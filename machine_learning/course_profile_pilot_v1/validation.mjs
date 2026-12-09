// No training/export. Validates local research declarations, not human identity.
import {isDeepStrictEqual as equal} from 'node:util';
import {VERSION,RUBRIC,LABELS,SUBJECTS,EMPHASIS,GRADES,FIELDS,recordedFacts,courseHash,makePair,evidenceHash} from './data.mjs';
const fail=(condition,message)=>{if(!condition)throw Error(message);};
const text=v=>typeof v==='string'&&v.trim().length>0;
const list=(v,p)=>fail(Array.isArray(v)&&v.every(text),`${p}: expected text list`);
const keys=(v,expected,p)=>fail(v&&typeof v==='object'&&!Array.isArray(v)&&equal(Object.keys(v).sort(),[...expected].sort()),`${p}: missing or unexpected fields`);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const actor=v=>typeof v==='string'&&/^[A-Z][A-Z0-9_-]{2,39}$/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const unique=(rows,get,p)=>fail(new Set(rows.map(get)).size===rows.length,`${p}: duplicate identity`);
export function validateProfiles(profiles,catalogue){
 fail(Array.isArray(profiles)&&profiles.length>0,'profiles: nonempty array required');
 unique(profiles,p=>p.profileId,'profiles');unique(profiles,p=>`${p.recordedFacts?.programmeId}:${p.recordedFacts?.offeringId}`,'offerings');
 for(const p of profiles){
  const at=`profile ${p.profileId}`;
  keys(p,['profileId','revision','recordedFacts','academicProfile','assumptions','applicability','unknownInformation','proposalOrigin','review'],at);
  fail(Number.isInteger(p.revision)&&p.revision>0,`${at}: invalid revision`);
  const c=catalogue.find(c=>c.programmeId===p.recordedFacts?.programmeId),o=c?.offerings.find(o=>o.offeringId===p.recordedFacts?.offeringId);
  fail(o&&equal(p.recordedFacts,recordedFacts(c,o)),`${at}: exact recorded catalogue identity/facts mismatch`);
  fail(FIELDS.includes(c.field)&&['DIPLOMA','BACHELOR_DEGREE'].includes(c.level),`${at}: outside supported scope`);
  fail(p.profileId===`CP-${c.programmeId}-${o.offeringId}`,`${at}: profile ID mismatch`);
  fail(p.proposalOrigin==='AI_ASSISTED_PROPOSAL',`${at}: proposal origin must not imply human validation`);
  keys(p.academicProfile,SUBJECTS,`${at} academicProfile`);
  fail(Array.isArray(p.assumptions)&&p.assumptions.length>=6,`${at}: complete subject and applicability assumptions required`);
  unique(p.assumptions,a=>a.id,`${at} assumptions`);
  for(const a of p.assumptions){keys(a,['id','claim','basis','limitations'],`${at} assumption`);fail(Object.values(a).every(text),`${at}: incomplete research assumption`);}
  const refs=[];
  for(const s of SUBJECTS){const a=p.academicProfile[s];keys(a,['emphasis','basis','assumptionRef','rationale'],`${at} ${s}`);
   fail(EMPHASIS.includes(a.emphasis),`${at} ${s}: unknown emphasis; complete proposal or defer the course`);
   fail(a.basis==='RESEARCH_ASSUMPTION',`${at} ${s}: research judgement cannot be presented as official evidence`);
   fail(a.assumptionRef===`${p.profileId}-${s}`&&p.assumptions.some(x=>x.id===a.assumptionRef)&&text(a.rationale),`${at} ${s}: matching subject assumption reference and rationale required`);refs.push(a.assumptionRef);
  }
  keys(p.applicability,['status','assumptionRef'],`${at} applicability`);
  fail(p.applicability.status==='RESEARCH_ASSUMED'&&p.applicability.assumptionRef===`${p.profileId}-SCOPE`&&p.assumptions.some(a=>a.id===p.applicability.assumptionRef),`${at}: applicability must be explicit research assumption`);
  refs.push(p.applicability.assumptionRef);fail(new Set(refs).size===6,`${at}: separate assumptions for five subjects and applicability required`);
  list(p.unknownInformation,`${at} unknownInformation`);fail(p.unknownInformation.length>0,`${at}: preserve unknown curriculum information`);
  keys(p.review,['status','actualResearcherRef','adoptedAt','rationale','reviewedContentHash'],`${at} review`);
  if(p.review.status==='PROPOSED'){
   fail(Object.entries(p.review).filter(([k])=>k!=='status').every(([,v])=>v===null),`${at}: proposed profile must not contain completed adoption`);
  }else{
   fail(p.review.status==='ADOPTED_RESEARCH_PROVISIONAL',`${at}: invalid adoption status`);
   fail(actor(p.review.actualResearcherRef)&&date(p.review.adoptedAt)&&text(p.review.rationale),`${at}: adoption needs actual researcher reference, UTC date and rationale`);
   fail(p.review.reviewedContentHash===courseHash(p),`${at}: stale or missing profile adoption hash; review edits again`);
  }
 }
}
export function validateStudents(students){
 fail(Array.isArray(students)&&students.length>0,'students: nonempty array required');unique(students,s=>s.studentRef,'students');
 for(const s of students){const at=`student ${s.studentRef}`;
  keys(s,['studentRef','origin','scenario','grades','missingReasons','provenance'],at);
  fail(/^SYN-[A-Z0-9-]{3,40}$/.test(s.studentRef),`${at}: artificial SYN- identifier required`);
  fail(s.origin==='SYNTHETIC_DEMO'&&text(s.scenario)&&text(s.provenance),`${at}: synthetic provenance required; real data disabled`);
  keys(s.grades,SUBJECTS,`${at} grades`);
  for(const [subject,grade]of Object.entries(s.grades))fail(grade===null||GRADES.includes(grade),`${at} ${subject}: invalid grade; missing must be null`);
  const missing=SUBJECTS.filter(x=>s.grades[x]===null);keys(s.missingReasons,missing,`${at} missingReasons`);
  fail(Object.values(s.missingReasons).every(text),`${at}: explain each missing grade`);
 }
}
export function requiredMissing(student,profile){return SUBJECTS.filter(s=>student.grades[s]===null&&profile.academicProfile[s].emphasis!=='NOT_EMPHASISED');}
export function validateBundle(bundle,catalogue,catalogueSha){
 keys(bundle,['manifest','profiles','students','pairs'],'workspace');
 const {manifest,profiles,students,pairs}=bundle;
 keys(manifest,['version','purpose','catalogueFileSha256','gradeScale','subjectCodes','plan','trainingEnabled'], 'manifest');
 fail(manifest.version===VERSION&&manifest.purpose==='SYNTHETIC_RESEARCH_WORKSHEET_NOT_TRAINING_EXPORT'&&manifest.trainingEnabled===false,'manifest: research-only version/scope required');
 fail(hash(manifest.catalogueFileSha256)&&manifest.catalogueFileSha256===catalogueSha,'manifest: original catalogue hash mismatch');
 fail(equal(manifest.gradeScale,GRADES)&&equal(manifest.subjectCodes,SUBJECTS),'manifest: grade/subject scale mismatch');
 validateProfiles(profiles,catalogue);validateStudents(students);
 keys(manifest.plan,['profileIds','studentRefs'],'manifest plan');
 fail(equal(manifest.plan.profileIds,profiles.map(p=>p.profileId))&&equal(manifest.plan.studentRefs,students.map(s=>s.studentRef)),'manifest: planned records removed or changed; prepare an explicit new revision');
 fail(Array.isArray(pairs)&&pairs.length===profiles.length*students.length,'pairs: complete Cartesian product required');
 unique(pairs,p=>p.pairId,'pairs');unique(pairs,p=>`${p.context?.studentRef}:${p.context?.courseProfileRef}`,'student-course pairs');
 const blockers=[],classCounts=Object.fromEntries(LABELS.map(l=>[l,0]));let labelled=0,deferred=0,unreviewed=0;
 for(const p of profiles)if(p.review.status!=='ADOPTED_RESEARCH_PROVISIONAL')blockers.push({record:p.profileId,reason:'COURSE_PROFILE_NOT_ADOPTED'});
 for(const p of pairs){
  keys(p,['pairId','context','evidence','features','provenance','decision'],`pair ${p.pairId}`);
  const s=students.find(s=>s.studentRef===p.context?.studentRef),c=profiles.find(c=>c.profileId===p.context?.courseProfileRef);
  fail(s&&c,`pair ${p.pairId}: orphan reference`);
  const expected=makePair(s,c),{decision,...evidence}=p,{decision:unused,...expectedEvidence}=expected;
  fail(equal(evidence,expectedEvidence),`pair ${p.pairId}: stale/mutated evidence or features; regenerate into a NEW revision`);
  const d=p.decision;
  keys(d,['status','targetLabel','rationale','academicStrengths','preparationNeeds','uncertainty','labelOrigin','actualResearcherRef','reviewedAt','rubricRevision','explicitlyAdopted','reviewedEvidenceHash'],`pair ${p.pairId} decision`);
  for(const name of ['academicStrengths','preparationNeeds','uncertainty'])list(d[name],`${p.pairId} ${name}`);
  if(d.status==='NOT_REVIEWED'){
   fail(equal(d,expected.decision),`pair ${p.pairId}: unfinished review must remain blank, not an implicit label`);
   unreviewed++;blockers.push({record:p.pairId,reason:'PAIR_NOT_REVIEWED'});
  }else{
   fail(['LABELLED','DEFERRED'].includes(d.status),`pair ${p.pairId}: invalid review state`);
   fail(d.labelOrigin==='RESEARCHER_PROVISIONAL'&&d.explicitlyAdopted===true&&actor(d.actualResearcherRef)&&date(d.reviewedAt)&&text(d.rationale)&&d.rubricRevision===RUBRIC,`pair ${p.pairId}: actual researcher provenance and explicit adoption required`);
   fail(d.reviewedEvidenceHash===evidenceHash(p),`pair ${p.pairId}: stale or missing evidence review hash`);
   fail(c.review.status==='ADOPTED_RESEARCH_PROVISIONAL',`pair ${p.pairId}: adopt course profile before completing pair reviews`);
   if(d.status==='DEFERRED'){fail(d.targetLabel===null,`pair ${p.pairId}: DEFERRED is not a training target`);deferred++;}
   else{
    fail(LABELS.includes(d.targetLabel),`pair ${p.pairId}: invalid target label`);
    fail(requiredMissing(s,c).length===0,`pair ${p.pairId}: supporting/central grade missing; defer this case`);
    fail(d.academicStrengths.length+d.preparationNeeds.length>0,`pair ${p.pairId}: record grade-specific evidence, not label alone`);
    labelled++;classCounts[d.targetLabel]++;
   }
  }
 }
 if(!labelled)blockers.push({record:'dataset',reason:'NO_ADOPTED_TRAINING_LABELS'});
 return {valid:true,profiles:profiles.length,students:students.length,pairs:pairs.length,labelled,deferred,unreviewed,classCounts,
  reviewReadyForFutureTraining:blockers.length===0,blockers,
  missingEvidence:pairs.flatMap(p=>{const s=students.find(s=>s.studentRef===p.context.studentRef),c=profiles.find(c=>c.profileId===p.context.courseProfileRef);
   return SUBJECTS.some(k=>s.grades[k]===null)?[{pairId:p.pairId,allMissing:SUBJECTS.filter(k=>s.grades[k]===null),missingSupportingOrCentral:requiredMissing(s,c)}]:[];}),
  limitations:['Declaration validation does not authenticate a person or independently validate a judgement.',
   'Review completion is not sufficient sample size or educational validity; no export or training is performed.',
   'Missing non-emphasised grades remain null; future preprocessing must be fitted on training groups only.']};
}
