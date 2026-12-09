import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse} from '../server/courseDetails.js';
import {isReferenceVisible,legacyReference} from '../server/catalogueVisibility.js';
import {hasProgrammeEvidence} from '../server/recommendationEvidence.js';
export const universities=['UiTM','UPSI','UTHM','UTM'];
export const protectedModels=['user','studentProfile','subject','academicResult','careerQuestion','careerAnswer','assessmentAttempt','favorite','recommendation','report'];
export async function protectedState(db){const rows={};for(const m of protectedModels)rows[m]=await db[m].findMany({orderBy:{id:'asc'}});return {hash:hash(rows),counts:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length]))};}
export const normalLevel=v=>({Foundation:'FOUNDATION',Asasi:'FOUNDATION',Diploma:'DIPLOMA',Degree:'BACHELOR_DEGREE',Bachelor:'BACHELOR_DEGREE','Bachelor Degree':'BACHELOR_DEGREE'}[v]||v);
const normalName=v=>String(v||'').toLowerCase().replace(/\(hons\)|with honours|dengan kepujian/g,'').replace(/[^a-z0-9]/g,'');
export function snapshotReferences(value,programmeId,path='',found=[]){
  if(!value||typeof value!=='object')return found;
  for(const [k,v] of Object.entries(value)){
    const next=path?`${path}.${k}`:k;
    if((k==='programmeId'||k==='id'&&/programme$/i.test(path))&&Number(v)===programmeId)found.push(next);
    if(v&&typeof v==='object')snapshotReferences(v,programmeId,next,found);
  }return found;
}
export async function auditCatalogue(db){
  const ps=await db.degreeProgramme.findMany({where:{OR:[{university:{universityCode:{in:universities}}},{provider:{code:{in:universities}}}]},include:{provider:true,university:true},orderBy:{id:'asc'}});
  const os=await db.programmeOffering.findMany({where:{programmeId:{in:ps.map(p=>p.id)}},include:offeringInclude,orderBy:{id:'asc'}});
  const recs=await db.recommendation.findMany({select:{id:true,programmeId:true,decisionTrace:true}});
  const links=await db.pathwayProgrammeRelation.findMany(),favs=await db.favorite.findMany({select:{id:true,universityId:true}});
  const offerings=os.map(o=>{const c=publicCourse(o);return {id:o.id,programmeId:o.programmeId,university:o.programme.provider?.code||o.programme.university?.universityCode,identityKey:o.identityKey,academicSession:o.academicSession,intake:o.intake,studyMode:o.studyMode,status:o.verificationStatus,visible:isReferenceVisible(o),recommendable:hasProgrammeEvidence(o)&&isReferenceVisible(o),facts:c.facts,provenance:c.provenance,source:o.source,requirements:o.requirements,nextStepIds:links.filter(l=>l.fromOfferingId===o.id||l.toOfferingId===o.id).map(l=>l.id)};});
  const programmes=ps.map(p=>{
    const rows=offerings.filter(o=>o.programmeId===p.id),reqs=rows.flatMap(o=>o.requirements),mismatches=reqs.filter(r=>r.conditions?.programmeCode&&r.conditions.programmeCode!==p.officialCode).map(r=>r.id);
    const gaps=[];
    if(!p.officialCode)gaps.push('OFFICIAL_CODE_NOT_ESTABLISHED');
    if(!rows.length)gaps.push('NO_SOURCE_BACKED_OFFERING');
    if(!rows.length||rows.some(o=>!o.facts.campus))gaps.push('CAMPUS_MISSING');
    if(!rows.length||rows.some(o=>!o.facts.duration))gaps.push('DURATION_MISSING');
    if(!reqs.length)gaps.push('NO_REQUIREMENTS');
    else if(rows.some(o=>!o.requirements.length))gaps.push('SOME_OFFERINGS_WITHOUT_REQUIREMENTS');
    // COMPLETE on individual rows cannot prove every accepted route was found.
    if(!p.catalogueMetadata?.requirementCoverage?.allAcceptedRoutesReviewed)gaps.push('ACCEPTED_ROUTE_COVERAGE_NOT_PROVEN');
    if(reqs.some(r=>r.conditions?.completeness!=='COMPLETE'))gaps.push('PARTIAL_REQUIREMENT_TEXT_OR_RULES');
    if(mismatches.length)gaps.push('REQUIREMENT_CODE_MISMATCH');
    if(p.provider?.code&&p.university?.universityCode&&p.provider.code!==p.university.universityCode)gaps.push('UNIVERSITY_PROVIDER_MISMATCH');
    const sourceBacked=rows.some(o=>o.recommendable),archived=p.status!=='ACTIVE'||!isReferenceVisible(legacyReference(p));
    return {id:p.id,internalCode:p.programmeCode,officialCode:p.officialCode,name:p.name,nameBm:p.nameBm,nameEn:p.nameEn,university:p.university?.universityCode||p.provider?.code,universityId:p.universityId,providerId:p.providerId,level:normalLevel(p.level),originalLevel:p.level,status:p.status,verificationStatus:p.verificationStatus,version:hash(p),sourceIdentity:p.catalogueMetadata?.sourceIdentity||null,identityEvidence:p.catalogueMetadata?.officialIdentityEvidence||null,classification:archived?(p.catalogueMetadata?.catalogueReview?.classification==='DUPLICATE'?'ARCHIVED_DUPLICATE':'ARCHIVED_EXISTING'):sourceBacked?'OFFICIAL_SOURCE_LINKED_CURRENTNESS_NOT_INFERRED':'IDENTITY_UNRESOLVED',visible:!archived,recommendable:sourceBacked,offeringIds:rows.map(o=>o.id),requirementCount:reqs.length,requirementCoverage:!reqs.length?'NONE':gaps.includes('ACCEPTED_ROUTE_COVERAGE_NOT_PROVEN')||gaps.includes('PARTIAL_REQUIREMENT_TEXT_OR_RULES')?'PARTIAL':'COMPLETE',routes:[...new Set(reqs.map(r=>r.qualificationRoute))],requirementCodeMismatchIds:mismatches,gaps,
      relationships:{recommendationIds:recs.filter(r=>r.programmeId===p.id).map(r=>r.id),snapshotReferences:recs.map(r=>({recommendationId:r.id,paths:snapshotReferences(r.decisionTrace,p.id)})).filter(r=>r.paths.length),pathwayId:p.pathwayId,offeringRelationIds:rows.flatMap(o=>o.nextStepIds),universityFavoriteCount:favs.filter(f=>f.universityId===p.universityId).length,favoriteNote:'Favorites reference the university, not the programme. No favorite migration needed.'}};
  });
  const duplicateCandidates=[];
  for(let i=0;i<programmes.length;i++)for(let j=i+1;j<programmes.length;j++){
    const a=programmes[i],b=programmes[j];if(a.university!==b.university||a.level!==b.level)continue;
    const code=a.officialCode&&a.officialCode===b.officialCode;
    const names=[a.name,a.nameBm,a.nameEn].filter(Boolean).map(normalName),sameName=[b.name,b.nameBm,b.nameEn].filter(Boolean).some(n=>names.includes(normalName(n)));
    if(code||sameName)duplicateCandidates.push({programmeId:a.id,candidateRetainedId:b.id,classification:'MANUAL_REVIEW',reason:code?'Shared code; compare awards and historical identity before archival.':'Name similarity alone is insufficient; do not merge specialisations or campuses.',sourceUrl:b.identityEvidence?.url||b.sourceIdentity});
  }
  // Reviewed bilingual UTHM detail page and official UB6526001 identity.
  const old=programmes.find(p=>p.id===22),keep=programmes.find(p=>p.id===326);
  if(old?.university==='UTHM'&&keep?.officialCode==='UB6526001'&&old.level===keep.level&&old.name==='Bachelor of Civil Engineering (Hons)'&&keep.sourceIdentity?.includes('id=27:bachelor-of-civil-engineering-with-honours')){
    const d=duplicateCandidates.find(d=>d.programmeId===22&&d.candidateRetainedId===326)||{};
    Object.assign(d,{programmeId:22,candidateRetainedId:326,classification:old.classification==='ARCHIVED_DUPLICATE'?'CONFIRMED_DUPLICATE_ARCHIVED':'CONFIRMED_IDENTITY_ARCHIVE_PROPOSED',reason:'Same university and bachelor award. Official bilingual page identifies Civil Engineering / Kejuruteraan Awam; retained record has official UB6526001 code. Engineering Technology specialisations are distinct and excluded.',sourceUrl:keep.sourceIdentity});
    if(!duplicateCandidates.includes(d))duplicateCandidates.push(d);
  }
  const byUniversity=Object.fromEntries(universities.map(u=>{const r=programmes.filter(p=>p.university===u);return [u,{programmes:r.length,offerings:offerings.filter(o=>o.university===u).length,levels:Object.fromEntries(['FOUNDATION','DIPLOMA','BACHELOR_DEGREE'].map(l=>[l,r.filter(p=>p.level===l).length])),sourceLinked:r.filter(p=>p.recommendable).length,identityUnresolved:r.filter(p=>p.classification==='IDENTITY_UNRESOLVED').length,requirements:Object.fromEntries(['COMPLETE','PARTIAL','NONE'].map(c=>[c,r.filter(p=>p.requirementCoverage===c).length])),programmesWithDataGaps:r.filter(p=>p.gaps.length).length}];}));
  return {generatedAt:new Date().toISOString(),scope:'ALL local records, all statuses; source-linked does NOT prove current intake or full official completeness.',totals:{programmes:ps.length,offerings:os.length,requirements:offerings.reduce((n,o)=>n+o.requirements.length,0)},byUniversity,protectedState:await protectedState(db),programmes,offerings,duplicateCandidates};
}
