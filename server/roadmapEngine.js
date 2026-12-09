import {rankHybridFields} from './hybridRoadmap.js';
import { predictAcademicDirection } from './decisionTree.js';
import { offeringInclude, hash } from './catalogue.js';
import { referenceOfferingWhere } from './catalogueVisibility.js';
import { hasProgrammeEvidence } from './recommendationEvidence.js';
import { publicCourse } from './courseDetails.js';
import { programmeCompleteness, displayRequirements, applicableRequirement } from '../shared/catalogueCompleteness.js';
import { subjectKey } from '../shared/entryRequirements.js';
import { GRADE_POINTS } from '../shared/academics.js';
import { roadmapAssessment } from './roadmapAssessment.js';
import {STUDENT_SCOPE_VERSION,programmeSubfield,supportedSubfields,scopeParent,isActiveStudentField} from '../shared/studentScope.js';
import { ROADMAP_VERSION, POST_SPM_LEVELS, DEGREE_ROUTES, FIELD_SUBJECTS, FIELD_PROGRAMMES, PACKAGE_FIELDS, PACKAGE_POLICY_URL, compareRoadmaps } from '../shared/roadmap.js';

const unique=xs=>[...new Set(xs)];
const official=url=>{try{const u=new URL(url);return u.protocol==='https:'&&['uitm.edu.my','utm.my','uthm.edu.my','upsi.edu.my','moe.gov.my','mpm.edu.my'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d));}catch{return false;}};
export function roadmapOfferingVisible(o) {
 const state=programmeCompleteness(o);
 // KPM national pathways describe a provider, not an invented university campus.
 const national=o.programme.provider?.code==='KPM'&&['STPM','MATRICULATION'].includes(o.programme.level)&&o.programme.universityId==null;
 return hasProgrammeEvidence(o)&&(state.visibility==='VISIBLE'||national&&state.visibility==='INCOMPLETE'&&state.missing.every(f=>f==='campus'));
}
const relevant=(o,field)=>isActiveStudentField(field)?(programmeSubfield(o.programme)===field?100:0):Array.isArray(o.programme.categories)&&o.programme.categories.includes(field)?100:
 (FIELD_PROGRAMMES[field]||[]).includes(o.programme.fieldOfStudy)?80:0;
export function rankPackages(packages,field,academics) {
 field=scopeParent(field);
 return packages.filter(p=>p.status==='ACTIVE'&&PACKAGE_FIELDS[p.packageId]?.includes(field)&&Array.isArray(p.subjects)&&p.subjects.length)
  .map(p=>{const strengths=academics.filter(r=>FIELD_SUBJECTS[field].includes(r.subject?.code)&&Object.hasOwn(GRADE_POINTS,r.grade));
   return {id:p.id,code:p.packageId,name:p.name,subjects:p.subjects,fields:PACKAGE_FIELDS[p.packageId],
    score:100-PACKAGE_FIELDS[p.packageId].indexOf(field)*5+(strengths.length?strengths.reduce((a,r)=>a+GRADE_POINTS[r.grade],0)/strengths.length:0),
    academicBasis:strengths.map(r=>({subject:r.subject.name,grade:r.grade})),sourceUrl:PACKAGE_POLICY_URL,
    requirementType:'SCHOOL_DEPENDENT_PREPARATION',schoolAvailabilityRequired:true};})
  .sort((a,b)=>b.score-a.score||a.id-b.id).slice(0,3);
}
function uniqueProgrammes(rows) {
 const seen=new Set();return rows.filter(r=>{if(seen.has(r.programmeId))return false;seen.add(r.programmeId);return true;});
}
function ranked(rows,field,preferredRoutes=[]) {
 return uniqueProgrammes(rows.map(o=>({o,programmeId:o.programmeId,score:relevant(o,field)+
  (displayRequirements(o).some(r=>preferredRoutes.includes(r.qualificationRoute))?5:0)+
  (displayRequirements(o).some(r=>r.conditions?.rules)?2:0)}))
  .sort((a,b)=>b.score-a.score||a.programmeId-b.programmeId||a.o.id-b.o.id));
}
function courseOption(row,academics) {
 const o=row.o,course=publicCourse(o,academics);
 // Never send nested full catalogue/next-step objects or provider internals.
 return {id:o.id,programmeId:o.programmeId,level:o.programme.level,name:o.programme.name,score:row.score,
  provider:o.programme.provider?.code||o.programme.university?.universityCode,
  providerName:o.programme.provider?.name||o.programme.university?.name,
  national:o.programme.provider?.code==='KPM',
  course:{id:course.id,programme:course.programme,facts:course.facts,requirements:course.requirements,academicSession:course.academicSession},
  acceptedRoutes:unique(o.requirements.filter(r=>applicableRequirement(r,o)).map(r=>r.qualificationRoute)),
  careerSource:o.programme.catalogueMetadata?.roadmapEnrichment?.fields?.includes('careers')?o.programme.catalogueMetadata.roadmapEnrichment.sourceUrl:null,
  careers:Array.isArray(o.programme.careers)?o.programme.careers.filter(c=>typeof c==='string'&&c.trim()):[]};
}
// An institution-specific diploma/foundation is NOT a valid edge merely because
// the destination has a DIPLOMA/FOUNDATION route. Only explicit stored evidence
// may link those two programme offerings. National qualification routes are
// shown as separate conditional gateways, not guaranteed programme admission.
export function progressionEdges(postSpm,degrees,rows) {
 const sourceById=new Map(rows.map(o=>[o.id,o])),visible=new Map([...postSpm,...degrees].map(o=>[o.id,o]));
 return postSpm.flatMap(p=>(sourceById.get(p.id)?.nextSteps||[]).filter(r=>{
  const target=visible.get(r.toOfferingId),text=r.conditions?.officialText||r.conditions?.description||r.conditions?.note;
  return r.fromOfferingId===p.id&&target&&official(r.sourceUrl)&&r.verificationStatus==='VERIFIED'&&
   typeof text==='string'&&text.trim().length>0&&(target.acceptedRoutes.includes(p.level)||
    ['CERTIFICATE','PRE_DIPLOMA'].includes(p.level)&&target.acceptedRoutes.includes('OTHER'));
 }).map(r=>({from:p.id,to:r.toOfferingId,sourceUrl:r.sourceUrl,conditions:r.conditions,kind:'DOCUMENTED_CONDITIONAL_PROGRESSION'})));
}
function collectTargets(options,academics) {
 const out=[];
 function walk(rule,context,requirement,option) {
  if(!rule)return;
  if(rule.type==='GRADE')out.push({subject:rule.subject,minimum:rule.minimum,qualification:rule.qualification,
   route:requirement.qualificationRoute,requirementId:requirement.id,offeringId:option.id,programme:option.name,
   sourceUrl:requirement.sourceUrl,context,
   currentGrade:academics.find(r=>subjectKey(r.subject?.name||r.name)===subjectKey(rule.subject))?.grade??null});
  for(const child of rule.children||[])walk(child,[...context,{operator:rule.type,count:rule.count??null,label:rule.label??null}],requirement,option);
 }
 for(const option of options)for(const r of option.course.requirements)walk(r.conditions?.rules,[],r,option);
 return out;
}
export function buildRoadmap({field,mode,prediction,academics,packages,offerings}) {
 const candidates=offerings.filter(o=>roadmapOfferingVisible(o)&&relevant(o,field)>0);
 const postRows=ranked(candidates.filter(o=>POST_SPM_LEVELS.includes(o.programme.level)&&o.requirements.some(r=>r.qualificationRoute==='SPM'&&applicableRequirement(r,o))),field);
 // Prefer a mix of pathways within the top three without introducing irrelevant
 // programmes. Within each level, source match and stable IDs decide the order.
 const firstOfLevel=[],later=[],levels=new Set();
 for(const row of postRows){if(levels.has(row.o.programme.level))later.push(row);else {levels.add(row.o.programme.level);firstOfLevel.push(row);}}
 const postSpm=[...firstOfLevel,...later].slice(0,3).map(r=>courseOption(r,academics));
 const degreeRows=ranked(candidates.filter(o=>o.programme.level==='BACHELOR_DEGREE'&&o.requirements.some(r=>DEGREE_ROUTES.includes(r.qualificationRoute)&&applicableRequirement(r,o))),field,postSpm.map(p=>p.level));
 const degrees=degreeRows.slice(0,3).map(r=>courseOption(r,academics));
 const careers=unique(degrees.flatMap(p=>p.careers)).slice(0,3).map(name=>({name,
  from:degrees.filter(p=>p.careers.includes(name)).map(p=>p.id),
  sources:unique(degrees.filter(p=>p.careers.includes(name)&&official(p.careerSource)).map(p=>p.careerSource)),professionalRequirementsAvailable:false}));
 const connections=progressionEdges(postSpm,degrees,offerings);
 return {mode,field,prediction:mode==='RECOMMENDED'?prediction:null,packages:rankPackages(packages,field,academics),
  postSpm,degrees,careers,connections,
  qualificationGateways:degrees.flatMap(d=>d.acceptedRoutes.filter(r=>DEGREE_ROUTES.includes(r)).map(route=>({
   to:d.id,route,requirementIds:d.course.requirements.filter(r=>r.qualificationRoute===route).map(r=>r.id)}))),
  targets:collectTargets([...postSpm,...degrees],academics),
  missingCurrentSubjects:(FIELD_SUBJECTS[field]||[]).filter(code=>!academics.some(r=>r.subject?.code===code)),
  unavailableLevels:POST_SPM_LEVELS.filter(level=>!candidates.some(o=>o.programme.level===level&&o.requirements.some(r=>r.qualificationRoute==='SPM'&&applicableRequirement(r,o)))),
  ranking:{version:'field-evidence-ranking-v1',method:(isActiveStudentField(field)?'Reviewed programme/subfield identity = 100; ':'Legacy parent matching: exact stored category = 100; exact stored field = 80; ')+ 'structured conditions +2; degree accepts a displayed prior qualification type +5. Stable programme/offering IDs break ties. Post-SPM: one per available level first, then remaining ranked options. Deduplicate programme IDs; maximum three. Not admission probability.'}};
}
export async function generateRoadmaps(db,userId,interestField=null,academicField=null) {
 const [academics,packages,offerings,careerAssessment]=await Promise.all([
  db.academicResult.findMany({where:{userId},include:{subject:true},orderBy:{id:'asc'}}),
  db.subjectPackage.findMany({where:{status:'ACTIVE'},orderBy:{id:'asc'}}),
  db.programmeOffering.findMany({where:referenceOfferingWhere,include:offeringInclude,orderBy:{id:'asc'}}),
  roadmapAssessment(db,userId)
 ]);
 const prediction=predictAcademicDirection(academics);
 const hybrid=rankHybridFields(academics,prediction,careerAssessment);
 // academicField is a deprecated compatibility input; it never overrides ranking.
 if(interestField&&!isActiveStudentField(interestField))throw Object.assign(new Error('Choose a supported field.'),{status:422});
 const selectedAcademicField=hybrid.primaryField,academicOptions=[];
 const input=academics.map(r=>({id:r.id,grade:r.grade,subject:{id:r.subject.id,code:r.subject.code,name:r.subject.name}}));
 const args={prediction,academics:input,packages,offerings};
 const scopedPlan=(field,mode)=>{const plan=buildRoadmap({...args,field,mode});return {...plan,scopeSelection:mode==='INTEREST',hybridPrimary:mode==='RECOMMENDED',packages:plan.packages.map(p=>({...p,fields:[...new Set(p.fields.flatMap(supportedSubfields))]}))};};
 const recommended=scopedPlan(selectedAcademicField,'RECOMMENDED');
 const interest=interestField?scopedPlan(interestField,'INTEREST'):null;
 const result={version:ROADMAP_VERSION,scopeVersion:STUDENT_SCOPE_VERSION,academicOptions,academicField:selectedAcademicField,academics:input,careerAssessment,prediction,hybrid,recommended,interest,comparison:interest?compareRoadmaps(recommended,interest):null};
 return {...result,revision:hash(result),generatedAt:new Date().toISOString()};
}
