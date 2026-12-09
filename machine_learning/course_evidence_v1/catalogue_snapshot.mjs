// Research-only SELECTs. No student delegates, API calls, migrations or writes.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { programmeSubfield, STUDENT_SCOPE_VERSION } from '../../shared/studentScope.js';
const out = process.argv[2];
if (!out) throw Error('Provide a NEW output directory; existing directories are never reused.');
const db = new PrismaClient();
try {
 const data = await db.$transaction(async tx => ({
  subjects: await tx.subject.findMany({select:{code:true,name:true},orderBy:{code:'asc'}}),
  programmes: await tx.degreeProgramme.findMany({where:{university:{universityCode:{in:['UiTM','UTM','UTHM','UPSI']}}},
   select:{id:true,name:true,officialCode:true,level:true,fieldOfStudy:true,status:true,verificationStatus:true,catalogueMetadata:true,
    university:{select:{universityCode:true,name:true}},provider:{select:{code:true}},
    offerings:{select:{id:true,programmeId:true,identityKey:true,campus:true,studyMode:true,academicSession:true,verificationStatus:true,
     source:{select:{id:true,url:true,title:true,contentHash:true,retrievedAt:true}},
     requirements:{select:{id:true,offeringId:true,qualificationRoute:true,sourceUrl:true,verificationStatus:true,academicSession:true,conditions:true}}}}},orderBy:{id:'asc'}})
 }),{isolationLevel:'RepeatableRead'});
 const mappings=[], excluded=[];
 for(const p of data.programmes){
  const field=programmeSubfield(p);
  if(!field||!['BACHELOR_DEGREE','DIPLOMA'].includes(p.level)){excluded.push({programmeId:p.id,name:p.name,reason:!field?'NO_EXACT_REVIEWED_FIELD_IDENTITY':'OUTSIDE_DESTINATION_LEVELS'});continue;}
  for(const o of p.offerings){
   const {offerings,...programme}=p;
   const evidence={programme,offering:o};
   const evidenceHash=createHash('sha256').update(JSON.stringify(evidence)).digest('hex');
   mappings.push({mappingKey:`${p.id}:${o.id}`,identity:{programmeId:p.id,offeringId:o.id,officialCode:p.officialCode,university:p.university.universityCode,level:p.level,field,academicSession:o.academicSession,campus:o.campus},
    evidenceHash,evidence,humanReviewStatus:'PENDING',reviewRef:null,
    subjects:data.subjects.map(s=>({...s,relevance:'UNKNOWN',sourceRefs:[],rationale:'Stored admission or course metadata does not establish a reviewed link between this Form 3 subject and course learning demands.',missingEvidence:['COURSE_CURRICULUM_TO_FORM3_BRIDGE','GENUINE_MAPPING_REVIEW']}))});
  }
 }
 const audit={scopeVersion:STUDENT_SCOPE_VERSION,programmesRead:data.programmes.length,programmeCount:new Set(mappings.map(m=>m.identity.programmeId)).size,offeringCount:mappings.length,
  fields:Object.fromEntries(['COMPUTING','ICT','BUSINESS_STUDIES','ACCOUNTING','ENGINEERING'].map(f=>[f,mappings.filter(m=>m.identity.field===f).length])),
  universities:Object.fromEntries(['UPSI','UiTM','UTM','UTHM'].map(u=>[u,mappings.filter(m=>m.identity.university===u).length])),
  externallyVerifiedCurriculumMappings:0,humanApprovedMappings:0,unknownSubjectMappings:mappings.reduce((n,m)=>n+m.subjects.length,0),excluded,
  limitation:'Local stored-source audit only. No official documents re-fetched. Stored verification flags concern their original purpose, not Form 3 foundational relevance. No curriculum bridge or human approval asserted.'};
 await mkdir(resolve(out));
 await writeFile(resolve(out,'mapping.json'),JSON.stringify({version:'course-evidence-v1',generatedAt:new Date().toISOString(),subjects:data.subjects,mappings},null,2),{flag:'wx'});
 await writeFile(resolve(out,'source-audit.json'),JSON.stringify(audit,null,2),{flag:'wx'});
 console.log(JSON.stringify({...audit,excluded:excluded.length}));
} finally { await db.$disconnect(); }
