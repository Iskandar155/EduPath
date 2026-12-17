import {evidenceFor} from '../shared/coverageEvidence.js';
import {programmeFields,planningLink,programmeSubfield,scopeParent,ACTIVE_STUDENT_FIELDS} from '../shared/studentScope.js';
import {programmeCompleteness,catalogueFacts} from '../shared/catalogueCompleteness.js';
import {isReferenceVisible} from './catalogueVisibility.js';
import {hasProgrammeEvidence} from './recommendationEvidence.js';

import {courseCandidateCatalogue,offeringReference} from './courseRecommendation.js';
import {rankCourseOptions,courseRankingEnabled} from './courseRanking.js';
import {catalogueConfiguration} from './catalogueTree.js';

export const types=['DIPLOMA','STPM','MATRICULATION','FOUNDATION'];
export const levels=['BACHELOR_DEGREE',...types];

export function candidateDecision(o){
  const p=o.programme, field=programmeSubfield(p);
  const state=programmeCompleteness(o);
  const reasons=[];
  if(!isReferenceVisible(o)||['HIDDEN','ARCHIVED'].includes(state.visibility))reasons.push('WITHDRAWN');
  const general=!field && p.level==='STPM' && p.provider?.code==='KPM' && p.universityId==null && Array.isArray(p.categories);
  const routeFields=general?ACTIVE_STUDENT_FIELDS.filter(f=>p.categories.includes(scopeParent(f))):(evidenceFor(p)?.routes||[]);
  if(!field&&!routeFields.length)reasons.push('NO_REVIEWED_FIELD');
  if(!levels.includes(p.level))reasons.push('LEVEL_NOT_SUPPORTED');
  if(o.programmeId!==p.id||!Number.isSafeInteger(o.id))reasons.push('INVALID_IDENTITY');
  if(reasons.length)return {status:'EXCLUDED',field,reasons};
  if(!hasProgrammeEvidence(o))reasons.push('IDENTITY_EVIDENCE');
  // Missing intake facts are not admission decisions. Identity remains mandatory.

  reasons.push(...state.missing.filter(k=>!['duration','campus','requirements'].includes(k)));
  if(routeFields.length)return {status:reasons.length?'BROWSE_ONLY':'GENERAL_ROUTE',field,routeFields,reasons};
  return {status:reasons.length?'BROWSE_ONLY':'CANDIDATE',field,reasons};
}

export function collectCandidates(rows,field,withoutOffers=[]){
  const eligible=[],browseOnly=[],national=[],general=[],references={};
  for(const row of rows){
    const link=planningLink(row.programme);
    const ref=link?.field===field?link:evidenceFor(row.programme);
    if(row.programme.level==='STPM'||ref?.routes){
      const decision=candidateDecision(row);
      if(decision.status==='GENERAL_ROUTE'&&decision.routeFields.includes(field)){
        const p=row.programme;
        const context=ref?.routes?general:national;
        context.push({programmeId:p.id,name:p.name,provider:{code:p.provider.code,name:p.provider.name},
          ...(ref?{guidance:ref,officialCode:p.officialCode}:{}),
          level:p.level,offerings:[offeringReference(row)]});
      }
    }
    if(!programmeFields(row.programme).includes(field)&&!ref?.routes?.includes(field))continue;
    const {status,reasons}=candidateDecision(row),p=row.programme;
    if(status==='CANDIDATE'){eligible.push(row);if(ref)references[p.id]=ref;}
    if(status==='BROWSE_ONLY')browseOnly.push({programmeId:p.id,offeringId:row.id,level:p.level,
      name:p.name,provider:p.provider?.code||p.university?.universityCode,campus:catalogueFacts(row).campus,reasons});
  }
  for(const p of withoutOffers){
    if(programmeFields(p).includes(field)&&isReferenceVisible({programme:p})&&
      !['ARCHIVED','HIDDEN'].includes(p.catalogueMetadata?.studentVisibility?.state))
      browseOnly.push({programmeId:p.id,name:p.name,level:p.level,provider:p.university?.universityCode,reasons:['NO_OFFERING']});
  }
  // Keep the frozen public-course shape intact until fingerprint validation.
  const at=targetQualificationLevel=>courseCandidateCatalogue(eligible,{targetQualificationLevel},field,true,true).courses;
  const other=new Map();
  for(const row of eligible){
    const p=row.programme;
    if(['DIPLOMA','BACHELOR_DEGREE'].includes(p.level))continue;
    if(!other.has(p.id))other.set(p.id,{programmeId:p.id,level:p.level,field,name:p.name,officialCode:p.officialCode,
      university:p.university?{code:p.university.universityCode,name:p.university.name}:null,
      provider:p.provider?{code:p.provider.code,name:p.provider.name}:null,offerings:[]});
    other.get(p.id).offerings.push(offeringReference(row));
  }
  return {national,general,references,degrees:at('BACHELOR_DEGREE'),post:[...at('DIPLOMA'),...other.values()],browseOnly};
}

export function expandedEnabled(env=process.env){
  return courseRankingEnabled(env)&&env.COURSE_RECOMMENDATION_MODEL==='five-field-v1'&&
    env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED==='true';
}

// The local launcher verifies private evidence before enabling these flags.
// Never fall through to a legacy pilot when v2 is disabled or unavailable.
export function automaticCatalogueRanking(env=process.env){
  return (!env.NODE_ENV || env.NODE_ENV==='development') &&
    env.COURSE_RECOMMENDATION_PREVIEW_ENABLED==='true' && expandedEnabled(env) &&
    env.COURSE_RECOMMENDATION_CATALOGUE_VERSION==='v2';
}

export async function rankGroups({degrees,post},academic,requested){
  if(!requested)return {degrees,post,ranking:null,postRanking:null};
  const enabled=courseRankingEnabled()&&process.env.COURSE_RECOMMENDATION_MODEL==='five-field-v1';
  const unavailable={modelInvoked:false,status:'MODEL_UNAVAILABLE'};
  if(!enabled)return {degrees,post,ranking:unavailable,postRanking:null};
  const expanded=expandedEnabled();
  let config;
  if(expanded){
    try{config=await catalogueConfiguration();}
    catch{return {degrees,post,ranking:unavailable,postRanking:unavailable};}
  }
  async function run(items){
    const {courses,browseCourses,ranking}=await rankCourseOptions(items,academic,config);
    const all=[...courses,...browseCourses];
    const ordered=[...all.filter(p=>p.experimental?.ranked).sort((a,b)=>b.experimental.provisionalPriority-a.experimental.provisionalPriority),
      ...all.filter(p=>!p.experimental?.ranked)].map(p=>{
      if(p.experimental?.ranked)return p;
      const {experimental,...reference}=p;
      return {...reference,abstention:experimental?.status||ranking.status};
    });
    return {ordered,ranking};
  }
  const d=await run(degrees);
  const a=expanded?await run(post):{ordered:post,ranking:null};
  return {degrees:d.ordered,post:a.ordered,ranking:d.ranking,postRanking:a.ranking};
}
