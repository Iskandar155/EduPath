// Read only catalogue tables. Public projection: no accounts, answers, contacts,
// raw documents, URL parameters, notes, environment values or training profiles.
import 'dotenv/config';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {PrismaClient} from '@prisma/client';
import {offeringInclude} from '../server/catalogue.js';
import {candidateDecision,collectCandidates,levels} from '../server/roadmapCandidates.js';
import {catalogueConfiguration} from '../server/catalogueTree.js';
import {ACTIVE_STUDENT_FIELDS,programmeSubfield} from '../shared/studentScope.js';
import {catalogueFacts,programmeCompleteness} from '../shared/catalogueCompleteness.js';
import {isReferenceVisible} from '../server/catalogueVisibility.js';
import {offeringReference} from '../server/courseRecommendation.js';

const db=new PrismaClient();
const [ps,rows,relations]=await Promise.all([
  db.degreeProgramme.findMany({include:{university:true,provider:true},orderBy:{id:'asc'}}),
  db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}),
  db.pathwayProgrammeRelation.count()
]).finally(()=>db.$disconnect());
const provider=p=>p.provider?.code||p.university?.universityCode;
const count=(a,key)=>a.reduce((out,item)=>{const k=key(item);out[k]=(out[k]||0)+1;return out;},{});
function duplicates(items,key){
  const buckets=new Map();
  for(const item of items){
    const id=JSON.stringify(key(item)).normalize('NFKC').toUpperCase().replace(/\s+/g,' ');
    if(!buckets.has(id))buckets.set(id,[]);
    buckets.get(id).push(item.id);
  }
  return [...buckets.values()].filter(ids=>ids.length>1);
}
const host=url=>{try{return new URL(url).hostname;}catch{return null;}};
const config=await catalogueConfiguration();
const eligible=new Map(),byField={};
for(const field of ACTIVE_STUDENT_FIELDS){
  const {post,degrees,national}=collectCandidates(rows,field);
  byField[field]={nationalRoutes:national.map(n=>n.programmeId)};
  for(const level of levels){
    const group=[...degrees,...post].filter(p=>p.level===level);
    const codes=new Set();
    let offerings=0,model=0;
    for(const p of group)for(const o of p.offerings){
      const m=config.registry.mappings.find(m=>m.key===p.programmeId+':'+o.offeringId);
      const status=!m?'NO_EXACT_ACADEMIC_PROFILE':m.fingerprint!==config.fingerprint(p,o)?'EVIDENCE_CHANGED':'PROFILE_MATCH';
      if(status==='PROFILE_MATCH'){codes.add(p.programmeId);model++;}
      eligible.set(o.offeringId,status);
      offerings++;
    }
    byField[field][level]=[group.length,offerings,codes.size,model];
  }
}
const offerings=rows.map(o=>{
  const d=candidateDecision(o),facts=catalogueFacts(o),state=programmeCompleteness(o);
  if(eligible.has(o.id)!==(d.status==='CANDIDATE'))throw Error('Candidate drift: '+o.id);
  const ref=offeringReference(o);
  return {id:o.id,programmeId:o.programmeId,status:d.status,reasons:d.reasons,
    ml:eligible.get(o.id)||'NOT_A_CANDIDATE',missing:state.missing,
    campus:facts.campus,campusStatus:ref.factEvidence.campus.status,mode:facts.studyMode,
    session:o.academicSession,verification:o.verificationStatus,
    sourceId:o.sourceId,sourceDomain:host(o.source?.url),hashed:!!o.source?.contentHash,
    requirements:o.requirements.length,applicable:state.applicableRequirementIds.length,
    routes:[...new Set(ref.requirements.map(r=>r.qualificationRoute))],
    requirementDomains:[...new Set(ref.requirements.map(r=>host(r.sourceUrl)))],
    verifiedRequirements:ref.requirements.filter(r=>r.verificationStatus==='VERIFIED').length};
});
const programmes=ps.map(p=>{
  const group=offerings.filter(o=>o.programmeId===p.id);
  const field=programmeSubfield(p);
  const status=['CANDIDATE','GENERAL_ROUTE','BROWSE_ONLY'].find(k=>group.some(o=>o.status===k))||
    (!group.length&&field&&isReferenceVisible({programme:p})?'BROWSE_ONLY':'EXCLUDED');
  return {id:p.id,name:p.name,provider:provider(p),officialCode:p.officialCode,level:p.level,
    fieldOfStudy:p.fieldOfStudy,categories:p.categories,field,active:p.status==='ACTIVE',
    legacyPathwayId:p.pathwayId,status,reason:group.length?null:'NO_OFFERING',
    offerings:group.map(o=>o.id),matched:group.filter(o=>o.ml==='PROFILE_MATCH').map(o=>o.id)};
});
const candidates=offerings.filter(o=>o.status==='CANDIDATE');
const summary={
  programmes:ps.length,offerings:rows.length,relations,legacyPathwayIds:ps.filter(p=>p.pathwayId).length,
  providers:count(ps,provider),levels:count(ps,p=>p.level),offeringLevels:count(rows,o=>o.programme.level),
  fields:count(programmes,p=>p.field||'NO_EXACT_FIELD'),missingCodes:ps.filter(p=>!p.officialCode).length,
  programmeStatus:count(programmes,p=>p.status),offeringStatus:count(offerings,o=>o.status),
  missing:count(offerings.flatMap(o=>o.missing),v=>v),campusEvidence:count(candidates,o=>o.campusStatus),
  requirements:offerings.reduce((a,o)=>a+o.requirements,0),applicable:offerings.reduce((a,o)=>a+o.applicable,0),
  verification:count(offerings,o=>o.verification),hashedSources:offerings.filter(o=>o.hashed).length,
  duplicateCodeGroups:duplicates(ps.filter(p=>p.officialCode),p=>[provider(p),p.level,p.officialCode]),
  duplicateNameGroups:duplicates(ps,p=>[provider(p),p.level,p.name]),
  repeatedOfferingFacts:duplicates(rows,o=>[o.programmeId,o.campus,o.studyMode,o.academicSession,o.intake,o.applicationRoute]),
  matchedProgrammes:programmes.filter(p=>p.matched.length).length,ml:count(candidates,o=>o.ml),
  columns:['candidate programmes','candidate offerings','matched programmes','matched offerings'],byField
};
console.log(JSON.stringify(summary));
if(process.argv[2]){
  const out=process.argv[2];
  mkdirSync(out,{recursive:true});
  for(const [name,data] of Object.entries({summary,programmes,offerings})){
    const text=Array.isArray(data)?'[\n'+data.map(o=>JSON.stringify(o)).join(',\n')+'\n]':JSON.stringify(data,null,2);
    writeFileSync(join(out,name+'.json'),text+'\n',{flag:'wx'});
  }
}
