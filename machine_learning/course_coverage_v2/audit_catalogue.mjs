// SELECT-only inventory. No student tables, mutations, seeds or migrations.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {programmeSubfield,ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
import {courseCandidateCatalogue} from '../../server/courseRecommendation.js';
import {offeringInclude} from '../../server/catalogue.js';
import {storedFacts} from '../../server/courseDetails.js';
const out=process.argv[2];if(!out)throw Error('Specify a NEW output directory');
const db=new PrismaClient();
try {
 const rows=await db.programmeOffering.findMany({where:{programme:{university:{universityCode:{in:['UiTM','UTM','UTHM','UPSI']}}}},include:offeringInclude,orderBy:{id:'asc'}});
 const scoped=rows.filter(o=>programmeSubfield(o.programme)&&['BACHELOR_DEGREE','DIPLOMA'].includes(o.programme.level));
 const visible=ACTIVE_STUDENT_FIELDS.flatMap(field=>['BACHELOR_DEGREE','DIPLOMA'].flatMap(targetQualificationLevel=>courseCandidateCatalogue(rows,{targetQualificationLevel},field,true).courses));
 const visibleIds=new Set(visible.flatMap(c=>c.offerings.map(o=>o.offeringId)));
 const catalogue=scoped.map(o=>({programmeId:o.programmeId,offeringId:o.id,identityKey:o.identityKey,name:o.programme.name,
  officialCode:o.programme.officialCode,field:programmeSubfield(o.programme),level:o.programme.level,university:o.programme.university.universityCode,
  visible:visibleIds.has(o.id),categories:o.programme.categories,fieldOfStudy:o.programme.fieldOfStudy,
  description:storedFacts(o).description??null,structure:storedFacts(o).structure??null,
  otherMetadataKeys:Object.keys(o.programme.catalogueMetadata||{}),
  campus:o.campus,studyMode:o.studyMode,academicSession:o.academicSession,
  requirementCount:o.requirements.length,requirementsInformationalOnly:true}));
 const report={generatedAt:new Date().toISOString(),readOnly:true,programmeCount:new Set(scoped.map(o=>o.programmeId)).size,offeringCount:scoped.length,
  visibleProgrammeCount:new Set(visible.map(c=>c.programmeId)).size,visibleOfferingCount:visibleIds.size,
  fields:ACTIVE_STUDENT_FIELDS.map(field=>{const items=catalogue.filter(c=>c.visible&&c.field===field);return {field,programmes:new Set(items.map(c=>c.programmeId)).size,offerings:items.length,
   programmesWithDescriptions:new Set(items.filter(c=>c.description?.value).map(c=>c.programmeId)).size,
   programmesWithStructure:new Set(items.filter(c=>c.structure?.value).map(c=>c.programmeId)).size,
   programmesWithCategories:new Set(items.filter(c=>c.categories?.length).map(c=>c.programmeId)).size};})};
 await mkdir(resolve(out));
 for(const [name,data] of Object.entries({'audit.json':report,'attributes.json':catalogue,'visible-courses.json':visible,'catalogue-rows.json':scoped}))await writeFile(resolve(out,name),JSON.stringify(data,null,2),{flag:'wx'});
 console.log(JSON.stringify(report));
 console.log(JSON.stringify(catalogue.filter(c=>c.description?.value||c.structure?.value).map(c=>({id:c.programmeId,offering:c.offeringId,name:c.name,field:c.field,description:c.description,structure:c.structure}))));
} finally { await db.$disconnect(); }
