// Local research preparation only. Pure shared grade/design constants reused;
// no Prisma, model, network or production application side effects.
import {createHash} from 'node:crypto';
import {GRADES,GRADE_POINTS} from '../../shared/academics.js';
import {SUBJECTS,EMPHASIS,FIELDS} from '../course_profile_design_v1/design.mjs';
export {GRADES,GRADE_POINTS,SUBJECTS,EMPHASIS,FIELDS};
export const VERSION='business-pair-pilot-v1';
export const RUBRIC='research-preparation-rubric-v1';
export const LABELS=['STRONG_FOUNDATION','DEVELOPING_FOUNDATION','PREPARATION_PRIORITY'];
export const CATALOGUE='../course_coverage_v2/catalogue-2026-12-08/visible-courses.json';
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export const digest=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
export const fileDigest=value=>createHash('sha256').update(value).digest('hex');
export const mapSubjects=fn=>Object.fromEntries(SUBJECTS.map(s=>[s,fn(s)]));
export const blankProfileReview=()=>({status:'PROPOSED',actualResearcherRef:null,adoptedAt:null,rationale:null,reviewedContentHash:null});
export const blankDecision=()=>({status:'NOT_REVIEWED',targetLabel:null,rationale:null,academicStrengths:[],preparationNeeds:[],uncertainty:[],
 labelOrigin:'UNREVIEWED',actualResearcherRef:null,reviewedAt:null,rubricRevision:null,explicitlyAdopted:false,reviewedEvidenceHash:null});

export function recordedFacts(course,offering){return {
 programmeId:course.programmeId,offeringId:offering.offeringId,officialCode:course.officialCode,name:course.name,
 university:course.university.code,field:course.field,level:course.level,campus:offering.facts.campus,
 academicSession:offering.academicSession,description:offering.facts.description,
 catalogueSnapshotHash:digest({...course,offerings:[offering]}),catalogueReference:CATALOGUE,
 factStatus:'RECORDED_CATALOGUE_NOT_NEW_OFFICIAL_VERIFICATION'
};}
export function makeCourseProfile(course,offering,values,reason){
 const profileId=`CP-${course.programmeId}-${offering.offeringId}`;
 const assumptions=SUBJECTS.map(s=>({id:`${profileId}-${s}`,claim:`${s} is proposed as ${values[s]} in this research profile.`,
  basis:reason[s],limitations:'Provisional academic preparation hypothesis. Not official module demand, admission eligibility, minimum grade, or evidence of career success.'}));
 assumptions.push({id:`${profileId}-SCOPE`,claim:'Apply this proposed research profile only to the exact recorded offering.',
  basis:'Explicit research scope for the selected catalogue identity; no current curriculum or intake applicability is claimed.',
  limitations:'Offering applicability is a research assumption. Do not transfer to other campuses or sessions.'});
 return {profileId,revision:1,recordedFacts:recordedFacts(course,offering),
  academicProfile:mapSubjects(s=>({emphasis:values[s],basis:'RESEARCH_ASSUMPTION',assumptionRef:`${profileId}-${s}`,rationale:reason[s]})),
  assumptions,applicability:{status:'RESEARCH_ASSUMED',assumptionRef:`${profileId}-SCOPE`},
  unknownInformation:['Official curriculum-to-Form-3 subject relevance has not been established for this offering.',
   'Applicability to the current curriculum has not been independently verified.',
   ...(!offering.academicSession?['Academic session is not recorded in the frozen catalogue.']:[]),
   ...(!offering.facts.description?['Stored programme description is not available for this offering.']:[])],
  proposalOrigin:'AI_ASSISTED_PROPOSAL',review:blankProfileReview()};
}
export function businessProfiles(catalogue){
 const configurations=[
  [167,1822,['CENTRAL','NOT_EMPHASISED','SUPPORTING','SUPPORTING','NOT_EMPHASISED'],
   ['Investigate numerical preparation for a finance-oriented research example; the course name is only a specialisation lead.',
    'Science is not emphasised in this deliberately limited finance hypothesis; this does not mean it is irrelevant.',
    'Propose English reading/communication as supporting preparation; this is not a claim about the official language of instruction.',
    'Propose Bahasa Melayu communication as supporting preparation, not an official university requirement.',
    'History is not emphasised in this first finance hypothesis; no claim of irrelevance is made.']],
  [165,1812,['SUPPORTING','NOT_EMPHASISED','CENTRAL','CENTRAL','NOT_EMPHASISED'],
   ['Propose numerical interpretation as supporting preparation for this marketing example; actual curriculum demand is unknown.',
    'Science is not emphasised in this first marketing hypothesis; no subject is excluded from study.',
    'Investigate English communication preparation for a marketing-oriented research example; not official course demand.',
    'Investigate Bahasa Melayu communication preparation in the same research example; not an admission condition.',
    'History is not emphasised in this first marketing hypothesis; contextual knowledge may still be useful.']],
  [169,1836,['CENTRAL','NOT_EMPHASISED','CENTRAL','SUPPORTING','NOT_EMPHASISED'],
   ['Investigate quantitative planning preparation for an operations-oriented research example; no module weights are asserted.',
    'Science is not emphasised in this deliberately narrow operations hypothesis; actual curriculum relevance remains unknown.',
    'Investigate communication and reading preparation alongside quantitative planning; this is a research choice, not a verified link.',
    'Propose Bahasa Melayu communication as supporting preparation; no official language or grade rule is inferred.',
    'History is not emphasised in this first operations hypothesis, not declared irrelevant.']]
 ];
 return configurations.map(([id,oid,values,reasons])=>{
  const c=catalogue.find(c=>c.programmeId===id),o=c?.offerings.find(o=>o.offeringId===oid);
  if(!o)throw Error('Pilot identity not present in frozen catalogue');
  return makeCourseProfile(c,o,mapSubjects(s=>values[SUBJECTS.indexOf(s)]),mapSubjects(s=>reasons[SUBJECTS.indexOf(s)]));
 });
}
export function syntheticStudents(){
 const rows=[
  ['Strong Mathematics, weaker languages',['A+','B','C','C+','B+']],
  ['Strong Mathematics with moderate languages',['A','C','B','B','C']],
  ['Strong languages, weaker Mathematics',['C','B','A+','A','A-']],
  ['Strong languages with moderate Mathematics',['B','C','A-','A+','B+']],
  ['Balanced recorded performance',['B','B','B','B','B']],
  ['Strong Science, mixed quantitative and language grades',['B+','A','C+','B','A']],
  ['Mixed subject performance',['C+','C','B+','C','D']],
  ['Several preparation needs',['D','E','D','C','E']],
  ['Weak recorded performance across subjects',['F','E','F','D','E']],
  ['Missing Mathematics',[null,'B','A','B','C']],
  ['Missing Science',['A','B','B','B','C'].map((v,i)=>i===1?null:v)],
  ['Missing English',['B','B',null,'B','A']]
 ];
 return rows.map(([scenario,values],i)=>({studentRef:`SYN-BUS-${String(i+1).padStart(3,'0')}`,origin:'SYNTHETIC_DEMO',
  scenario,grades:mapSubjects(s=>values[SUBJECTS.indexOf(s)]),
  missingReasons:Object.fromEntries(SUBJECTS.filter((s,j)=>values[j]===null).map(s=>[s,'Intentionally absent in a synthetic missing-evidence scenario.'])),
  provenance:'New artificial academic pattern for Phase 4D.2; not a real student or a relabelled original dataset.'}));
}
export const courseHash=profile=>{const {review,...content}=profile;return digest(content);};
export const studentHash=student=>digest(student);
export function pairFeatures(student,profile){return {
 gradePoints:mapSubjects(s=>student.grades[s]===null?null:GRADE_POINTS[student.grades[s]]),
 gradeMissing:mapSubjects(s=>student.grades[s]===null),courseEmphasis:mapSubjects(s=>profile.academicProfile[s].emphasis)
};}
export function makePair(student,profile){return {
 pairId:`${student.studentRef}__${profile.profileId}`,
 context:{studentRef:student.studentRef,courseProfileRef:profile.profileId,programmeId:profile.recordedFacts.programmeId,
  offeringId:profile.recordedFacts.offeringId,field:profile.recordedFacts.field,qualificationLevel:profile.recordedFacts.level,
  studentGroup:`ACADEMIC-${digest(student.grades).slice(0,16)}`},
 evidence:{studentHash:studentHash(student),courseHash:courseHash(profile),grades:structuredClone(student.grades),missingReasons:structuredClone(student.missingReasons)},
 features:pairFeatures(student,profile),
 provenance:{studentOrigin:'SYNTHETIC_DEMO',academicProfileBasis:'RESEARCH_ASSUMPTION',requirementsUse:'INFORMATIONAL_ONLY',independentlyValidated:false},
 decision:blankDecision()};}
export const evidenceHash=pair=>digest({context:pair.context,evidence:pair.evidence,features:pair.features,provenance:pair.provenance});
export const makePairs=(profiles,students)=>students.flatMap(s=>profiles.map(p=>makePair(s,p)));
