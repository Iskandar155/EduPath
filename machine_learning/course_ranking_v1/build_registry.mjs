// All current in-scope courses are audited. Only source-backed candidate mappings
// can provide experimental features. Never infer from names or admission grades.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {readFile,writeFile} from 'node:fs/promises';
import {courseCandidateCatalogue} from '../../server/courseRecommendation.js';
import {rankingFingerprint} from '../../server/courseRanking.js';
import {offeringInclude} from '../../server/catalogue.js';
import {referenceOfferingWhere} from '../../server/catalogueVisibility.js';
import {ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
const base=new URL('./',import.meta.url), db=new PrismaClient();
const pilot=JSON.parse(await readFile(new URL('../course_evidence_pilot_v1/review-2026-12-08/proposed-mapping.json',base),'utf8'));
const inventory=JSON.parse(await readFile(new URL('../course_ranking_v1_catalogue_2026-12-08/mapping.json',base),'utf8'));
try {
 const rows=await db.programmeOffering.findMany({where:referenceOfferingWhere,include:offeringInclude,orderBy:{id:'asc'}});
 const mappings=[],coverage=[];
 for(const field of ACTIVE_STUDENT_FIELDS) for(const level of ['BACHELOR_DEGREE','DIPLOMA']) {
  const catalogue=courseCandidateCatalogue(rows,{targetQualificationLevel:level},field,true);
  for(const course of catalogue.courses) for(const offering of course.offerings){
   const key=`${course.programmeId}:${offering.offeringId}`;
   const p=pilot.mappings.find(m=>m.mappingKey===key);
   if(p && inventory.mappings.find(m=>m.mappingKey===key)?.evidenceHash!==p.originalEvidenceHash) throw Error('Pilot catalogue evidence changed; review a new revision before constructing features.');
   const candidates=p?.subjects.filter(s=>s.evidenceStatus==='EVIDENCE_SUPPORTED_CANDIDATE')||[];
   const subjects=candidates.map(s=>s.subjectCode);
   const blocker=subjects.includes('CS')?'SUBJECT_IDENTITY_UNCONFIRMED':null;
   coverage.push({programmeId:course.programmeId,offeringId:offering.offeringId,field,level,officialCode:course.officialCode,
     status:subjects.length?(blocker||'DRAFT_CANDIDATE_FEATURES'):'UNKNOWN_NO_SUPPORTED_MAPPING'});
   if(subjects.length) mappings.push({key,fingerprint:rankingFingerprint(course,offering),subjects,blocker,
    identity:p.identity,mappingStatus:'DRAFT_PENDING_HUMAN_REVIEW',
    sources:[...new Set(candidates.flatMap(s=>s.sourceRefs))].map(id=>{const s=pilot.sources.find(s=>s.id===id);return {id,url:s.requestedUrl,sha256:s.sha256,locator:s.locator,status:s.verification};}),
    limitations:[...new Set(candidates.flatMap(s=>s.missingEvidence))]});
  }
 }
 await writeFile(new URL('registry-v1.json',base),JSON.stringify({version:'draft-experimental-registry-v1',mappings},null,2),{flag:'wx'});
 await writeFile(new URL('coverage-v1.json',base),JSON.stringify({readOnly:true,offeringsRead:rows.length,coverage,
  warning:'Visibility rules preserved. Missing curriculum evidence is not an admission rejection. No mapping was propagated to other campuses.'},null,2),{flag:'wx'});
 console.log(JSON.stringify({visibleProgrammes:new Set(coverage.map(c=>c.programmeId)).size,visibleOfferings:coverage.length,mappings:mappings.map(m=>({key:m.key,subjects:m.subjects,blocker:m.blocker}))}));
}finally{await db.$disconnect();}
