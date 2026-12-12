import { z } from 'zod';
import { ACTIVE_STUDENT_FIELDS, programmeSubfield } from '../shared/studentScope.js';
import { recordedCareerExamples, recordedQualificationRoutes } from '../shared/courseRoadmapPresentation.js';
import { preparationEvidence } from '../src/coursePreparation.js';
import { academicEvidence, resolveSelection, courseCandidateCatalogue, offeringReference } from './courseRecommendation.js';
import { courseRankingEnabled, rankCourseOptions } from './courseRanking.js';
import { courseCareers, withCourseSave } from './courseRoadmap.js';
import { hash, offeringInclude } from './catalogue.js';
import { referenceOfferingWhere, isReferenceVisible } from './catalogueVisibility.js';
import { roadmapOfferingVisible } from './roadmapEngine.js';

const version = 'unified-v1';
const types = ['DIPLOMA','STPM','MATRICULATION','FOUNDATION'];
const requestSchema = z.object({
  mode:z.enum(['CUSTOM','ASSESSMENT']), selectedField:z.enum(ACTIVE_STUDENT_FIELDS).optional(),
  experimentalRanking:z.boolean().default(false)
}).strict().refine(r=>r.mode!=='CUSTOM'||r.selectedField, 'Choose a field.');
const generateInput = z.object({format:z.literal(version), request:requestSchema}).strict();
const id = z.number().int().positive();
const saveInput = generateInput.extend({
  revision:z.string().regex(/^[a-f0-9]{64}$/),
  preference:z.object({programmeId:id,offeringId:id}).strict().nullable().default(null)
});
const stale = () => Object.assign(new Error('Evidence changed. Generate the roadmap again.'),{status:409});

// Use the same reviewed field identities as degrees. National routes have a
// provider, not a university campus. Broad category tags alone are insufficient.
function postProgrammes(rows,field) {
  const groups=new Map();
  for(const row of rows) {
    const p=row.programme;
    if(!types.includes(p.level)||row.programmeId!==p.id||!isReferenceVisible(row)||
       programmeSubfield(p)!==field||!roadmapOfferingVisible(row))continue;
    if(!groups.has(p.id))groups.set(p.id,{
      programmeId:p.id,level:p.level,field,name:p.name,officialCode:p.officialCode,
      university:p.university?{code:p.university.universityCode,name:p.university.name}:null,
      provider:p.provider?{code:p.provider.code,name:p.provider.name}:null,offerings:[]
    });
    groups.get(p.id).offerings.push(offeringReference(row));
  }
  return [...groups.values()];
}

function alternatives(programmes,degrees) {
  const routes=new Map();
  for(const p of degrees)for(const o of p.offerings){
    for(const evidence of recordedQualificationRoutes(o,p.university.code,p.officialCode)){
      if(!types.includes(evidence.route)||routes.has(evidence.route))continue;
      routes.set(evidence.route,{level:evidence.route,routeOnly:true,reference:{
        programmeId:p.programmeId,offeringId:o.offeringId,verified:evidence.fullyVerified,
        requirementIds:evidence.requirements.map(r=>r.id),sources:evidence.sources
      }});
    }
  }
  // Prefer different documented programme types, then a qualification mentioned
  // by a displayed degree, then distinct additional programmes. Not a score.
  const choices=types.map(type=>programmes.find(p=>p.level===type)).filter(Boolean);
  for(const [type,route] of routes)if(!choices.some(c=>c.level===type))choices.push(route);
  return [...choices,...programmes.filter(p=>!choices.includes(p))].slice(0,3);
}

export async function generateUnifiedRoadmap(db,userId,input) {
  const {request}=generateInput.parse(input);
  const selection=await resolveSelection(db,userId,request);
  if(!selection.field)return {status:selection.status,selection};
  const [grades,rows]=await Promise.all([
    db.academicResult.findMany({where:{userId},orderBy:{id:'asc'},include:{subject:true}}),
    db.programmeOffering.findMany({where:{...referenceOfferingWhere,programme:{
      ...referenceOfferingWhere.programme,level:{in:['BACHELOR_DEGREE',...types]}}},
      include:{source:offeringInclude.source,requirements:offeringInclude.requirements,programme:offeringInclude.programme},orderBy:{id:'asc'}})
  ]);
  const academic=academicEvidence(grades);
  const {courses}=courseCandidateCatalogue(rows,{targetQualificationLevel:'BACHELOR_DEGREE'},selection.field,true);
  const post=postProgrammes(rows,selection.field);
  const enabled=courseRankingEnabled()&&process.env.COURSE_RECOMMENDATION_MODEL==='five-field-v1';
  const ranked=request.experimentalRanking&&enabled?await rankCourseOptions(courses,academic):null;
  const ranking=ranked?.ranking??(request.experimentalRanking?{modelInvoked:false,status:'MODEL_UNAVAILABLE'}:null);
  const degrees=ranked?.courses.length?ranked.courses:courses.slice(0,3);
  const postSpm=alternatives(post,degrees);
  const shown=[...postSpm.filter(p=>!p.routeOnly),...degrees];
  const explore=[...post,...courses].filter(p=>!shown.some(s=>s.programmeId===p.programmeId));
  const preparation=[],careers=[];
  for(const p of shown){
    const provider=p.university?.code||p.provider?.code;
    for(const o of p.offerings){
      for(const e of preparationEvidence(o,provider,p.officialCode)){
        if(e.subjects.length)preparation.push({programmeId:p.programmeId,offeringId:o.offeringId,
          requirementId:e.requirement.id,subjects:e.subjects,sourceUrl:e.requirement.sourceUrl});
      }
    }
    if(p.level==='BACHELOR_DEGREE'){
      const row=rows.find(r=>r.programmeId===p.programmeId);
      for(const c of recordedCareerExamples({programme:p,careers:courseCareers(row)}))
        careers.push({...c,programmeId:p.programmeId,programmeName:p.name});
    }
  }
  // Use the same JSON representation for API, hashing and Prisma JSON fields.
  const snapshot=JSON.parse(JSON.stringify({version,request,selection,academicEvidence:academic,preparation,postSpm,degrees,
    ranking,careers,preference:null,explorerRevision:hash(explore)}));
  snapshot.revision=hash(snapshot);
  return {status:'READY',snapshot,explore};
}

export function saveUnifiedRoadmap(db,userId,input) {
  const {format,request,revision,preference}=saveInput.parse(input);
  const key=hash({format,request,revision,preference});
  return withCourseSave(db,userId,key,async(tx,previous)=>{
    if(previous?.decisionTrace.unifiedRoadmap)return {id:previous.id,snapshot:previous.decisionTrace.unifiedRoadmap,reused:true};
    const {snapshot,explore}=await generateUnifiedRoadmap(tx,userId,{format,request}).catch(error=>{
      if(error.code==='COURSE_PREVIEW_FIELD_NOT_TOP_INTEREST')throw stale();
      throw error;
    });
    if(!snapshot||snapshot.revision!==revision)throw stale();
    if(preference){
      const p=[...snapshot.postSpm,...snapshot.degrees,...explore].find(c=>c.programmeId===preference.programmeId);
      const o=p?.offerings.find(o=>o.offeringId===preference.offeringId&&o.programmeId===p.programmeId);
      if(!o)throw stale();
      snapshot.preference={...preference};
      // The explorer is not a recommendation layer. Freeze only the chosen extra.
      if(explore.includes(p))snapshot.preferredExtra={...p,offerings:[o]};
    }
    const saved=await tx.recommendation.create({data:{userId,programmeId:preference?.programmeId??null,
      matchPercentage:0,academicPerformance:'Recorded Form 3 evidence; not admission eligibility',
      interestAreas:[snapshot.selection.field],careers:[...new Set(snapshot.careers.map(c=>c.name))],
      decisionTrace:{courseSaveKey:key,unifiedRoadmap:snapshot,inputSnapshot:{academicResults:snapshot.academicEvidence.results},
        scoreMeaning:'No match percentage or admission probability.'}}});
    return {id:saved.id,snapshot,reused:false};
  });
}
