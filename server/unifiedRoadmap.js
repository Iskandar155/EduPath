import { z } from 'zod';
import { ACTIVE_STUDENT_FIELDS, scopeParent } from '../shared/studentScope.js';
import { PACKAGE_FIELDS } from '../shared/roadmap.js';
import { recordedCareerExamples, recordedQualificationRoutes } from '../shared/courseRoadmapPresentation.js';
import { preparationEvidence } from '../src/coursePreparation.js';
import { academicEvidence, resolveSelection } from './courseRecommendation.js';
import { collectCandidates, types, levels } from './roadmapCandidates.js';
import { courseCareers, withCourseSave } from './courseRoadmap.js';
import { hash, offeringInclude } from './catalogue.js';
import { referenceOfferingWhere, referenceProgrammeWhere } from './catalogueVisibility.js';

import {planOffering} from './planningEvidence.js';

const version = 'unified-v1';
const requestSchema = z.object({
  mode:z.enum(['CUSTOM','ASSESSMENT']), selectedField:z.enum(ACTIVE_STUDENT_FIELDS).optional(),
  // A client cannot select the retired classifier or authorize external access.
  experimentalRanking:z.literal(false).optional(),
  referenceOnly:z.literal(true).optional(),
  degreePage:z.number().int().min(0).max(10000).optional(),
  postPage:z.number().int().min(0).max(10000).optional()
}).strict().refine(r=>r.mode!=='CUSTOM'||r.selectedField, 'Choose a field.');
const generateInput = z.object({format:z.literal(version), request:requestSchema}).strict();
const id = z.number().int().positive();
const saveInput = generateInput.extend({
  revision:z.string().regex(/^[a-f0-9]{64}$/),
  preference:z.object({programmeId:id,offeringId:id}).strict().nullable().default(null)
});
const stale = () => Object.assign(new Error('Evidence changed. Generate the roadmap again.'),{status:409});

function pageOf(items,page=0){
  if(page && page*3>=items.length)throw stale();
  return items.slice(page*3,page*3+3);
}

function alternatives(programmes,degrees,national,general) {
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
  // Broad KPM streams are context, not reviewed field-specific programmes.
  if(national.length)routes.set('STPM',{level:'STPM',routeOnly:true,...routes.get('STPM'),national});
  for(const item of general){
    const level=item.level;
    const route=routes.get(level)||{level,routeOnly:true};
    (route.general??=[]).push(item);
    routes.set(level,route);
  }
  // Predictions first, then unranked options across pathway types. References
  // never receive an academic rank, including on subsequent catalogue pages.
  const choices=programmes.filter(p=>p.experimental?.ranked);
  for(const type of types){
    const option=programmes.find(p=>p.level===type)||routes.get(type);
    if(option&&!choices.some(p=>p.level===type))choices.push(option);
  }
  // A broad stream is never promoted to a named programme. Keep it
  // reachable even when a specific programme already represents the level.
  const context=[...routes.values()].filter(p=>(p.general||p.national)&&!choices.includes(p));
  return [...choices,...context,...programmes.filter(p=>!choices.includes(p))]
    .map(p=>p.routeOnly?{...p,routeId:'route:'+p.level}:p);
}

export async function generateUnifiedRoadmap(db,userId,input,engine=null,cacheOnly=false) {
  const {request}=generateInput.parse(input);
  if(request.referenceOnly)engine=null;
  const selection=await resolveSelection(db,userId,request,!!engine);
  if(!selection.field)return {status:selection.status,selection};
  // School planning options, not programme admission evidence.
  const packages=Object.keys(PACKAGE_FIELDS).filter(id=>PACKAGE_FIELDS[id].includes(scopeParent(selection.field)));
  const [grades,rows,withoutOffers,rawPackages]=await Promise.all([
    db.academicResult.findMany({where:{userId},orderBy:{id:'asc'},include:{subject:true}}),
    db.programmeOffering.findMany({where:{...referenceOfferingWhere,programme:{
      ...referenceProgrammeWhere,level:{in:levels}}},
      include:{source:offeringInclude.source,requirements:offeringInclude.requirements,programme:offeringInclude.programme},orderBy:{id:'asc'}}),
    'degreeProgramme' in db ? db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,offerings:{none:{}}},
      include:offeringInclude.programme.include,orderBy:{id:'asc'}}) : [],
    'subjectPackage' in db ? db.subjectPackage.findMany({
      where:{status:'ACTIVE',packageId:{in:packages}},orderBy:{packageId:'asc'},
      select:{packageId:true,name:true,description:true,formLevel:true,subjects:true}}) : []
  ]);
  const parent=scopeParent(selection.field);
  let schoolPackages=[...rawPackages].sort((a,b)=>
    (PACKAGE_FIELDS[a.packageId]?.indexOf(parent)??99)-(PACKAGE_FIELDS[b.packageId]?.indexOf(parent)??99)||
    String(a.packageId).localeCompare(String(b.packageId)));
  const academic=academicEvidence(grades);
  const pool=collectCandidates(rows,selection.field,withoutOffers);
  const byId=new Map(rows.map(r=>[r.id,r]));
  for(const p of [...pool.post,...pool.degrees,...pool.general,...pool.national]){
    for(const o of p.offerings)o.planning=planOffering(byId.get(o.offeringId),o,academic);
    if(pool.references[p.programmeId])p.guidance=pool.references[p.programmeId];
  }
  // Broad pathways are context, not additional programme offerings. Degree-only
  // references stay tied to the degrees displayed on this page.
  const ranked=engine && await engine.rank({userId,selection,academic,packages:schoolPackages,
    degrees:pool.degrees,post:alternatives(pool.post,[],pool.national,pool.general),cacheOnly});
  const ranking=ranked?.ranking??null,postRanking=ranked?.postRanking??null;
  if(ranked)schoolPackages=ranked.packages;
  const ordered=ranked?.degrees??pool.degrees;
  const degrees=pageOf(ordered,request.degreePage);
  const options=alternatives(pool.post,degrees,pool.national,pool.general);
  if(ranked){
    const priority=new Map(ranked.post.map((p,i)=>[p.routeId??p.programmeId,i]));
    const index=p=>priority.get(p.routeId??p.programmeId)??Infinity;
    options.sort((a,b)=>index(a)-index(b));
    for(const option of options){
      const reason=ranked.post[index(option)]?.aiReason;
      if(reason)option.aiReason=reason;
    }
  }
  const postSpm=pageOf(options,request.postPage);
  const shown=[...postSpm.filter(p=>!p.routeOnly),...degrees];
  const explore=[...pool.post,...ordered].filter(p=>!shown.some(s=>s.programmeId===p.programmeId));
  const coverage={degrees:ordered.length,postProgrammes:pool.post.length,postOptions:options.length};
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
  const recommendationBasis=ranked?.basis??(ranked?'DEEPSEEK':'REFERENCE_ONLY');
  const snapshot=JSON.parse(JSON.stringify({version,request,selection,recommendationBasis,academicEvidence:academic,preparation,schoolPackages,postSpm,degrees,
    ranking,postRanking,coverage,careers,preference:null,explorerRevision:hash(explore)}));
  snapshot.revision=hash(snapshot);
  return {status:'READY',snapshot,explore,browseOnly:pool.browseOnly};
}

export function saveUnifiedRoadmap(db,userId,input,engine=null) {
  const {format,request,revision,preference}=saveInput.parse(input);
  const key=hash({format,request,revision,preference});
  return withCourseSave(db,userId,key,async(tx,previous)=>{
    if(previous?.decisionTrace.unifiedRoadmap)return {id:previous.id,snapshot:previous.decisionTrace.unifiedRoadmap,reused:true};
    const {snapshot,explore}=await generateUnifiedRoadmap(tx,userId,{format,request},engine,true).catch(error=>{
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
      if(explore.includes(p)){
        const {experimental,...rest}=p;
        const match=experimental?.recommendedOfferingId===o.offeringId?experimental:o.prediction;
        snapshot.preferredExtra={...rest,offerings:[o],...(match?{experimental:match}:{})};
      }
    }
    const saved=await tx.recommendation.create({data:{userId,programmeId:preference?.programmeId??null,
      matchPercentage:0,academicPerformance:'Recorded Form 3 evidence; not admission eligibility',
      interestAreas:[snapshot.selection.field],careers:[...new Set(snapshot.careers.map(c=>c.name))],
      decisionTrace:{courseSaveKey:key,unifiedRoadmap:snapshot,inputSnapshot:{academicResults:snapshot.academicEvidence.results},
        scoreMeaning:'No match percentage or admission probability.'}}});
    return {id:saved.id,snapshot,reused:false};
  });
}
