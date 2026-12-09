// Explicit bilingual identity review. Does not write to MySQL or approve sessions.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {manifestSchema,previewImport} from '../server/catalogue.js';
const db=new PrismaClient();
// Exact English directory labels mapped to already-reviewed official BM codes.
// Changed Software Engineering award nomenclature is deliberately withheld.
const codes={
 'civil engineering':'UT6526003','electrical engineering':'UT6522002','electronic engineering':'UT6523001',
 'engineering (electrical–mechatronics)':'UT6523002','biomedical engineering':'UT6523003','mechanical engineering':'UT6521001',
 'chemical engineering':'UT6524001','chemical engineering (bioprocess)':'UT6524002','chemical engineering (gas)':'UT6524003',
 'petroleum engineering':'UT6544001','nuclear engineering':'UT6522001',
 'chemical process engineering':'UT6524004','electronic systems engineering':'UT6523004','mechanical precision engineering':'UT6521005',
 'software engineering':'UT6481006','computer science (data engineering)':'UT6481002',
 'computer science (computer networks and security)':'UT6481004','computer science (computer network and security)':'UT6481004',
 'computer science (graphics and multimedia software)':'UT6481005','science in architecture':'UT6581001',
 'landscape architecture':'UT6581002','urban and regional planning':'UT6581003','quantity surveying':'UT6526001',
 'science in construction':'UT6526002','geomatics engineering':'UT6581004','real estate':'UT6341003',
 'science in land administration and development':'UT6341002','science geoinformatics':'UT6520001',
 'science (industrial physics)':'UT6440001','science (industrial chemistry)':'UT6442001','science (industrial mathematics)':'UT6440002',
 'science in biotechnology':'UT6421003','science biology':'UT6421001','science (industrial design)':'UT6214001',
 'technology with education (electric and electronic engineering)':'UT6146004',
 'technology with education (mechanical engineering)':'UT6146001','technology with education (design and technology)':'UT6146006',
 'education (islamic studies)':'UT6145007',
 'psychology with human resource development':'UT6311001','management':'UT6345003','management (marketing)':'UT6342001','accounting':'UT6344001'
};
try {
 const discovery=JSON.parse(await fs.readFile('docs/catalogue-expansion-discovery-batch2.json','utf8'));
 const programmes=await db.degreeProgramme.findMany({where:{provider:{code:'UTM'},catalogueKey:{not:null}}});
 const records=[],held=[],mapping=[];
 for(const r of discovery.discovered.filter(r=>r.provider==='UTM')) {
  const label=r.nameEn.replace(/ – Kuala Lumpur$/,'').replace(/^Bachelor (?:of|in) /i,'').replace(/ with honours$/i,'').toLowerCase();
  const code=codes[label];
  const p=code?programmes.find(p=>p.officialCode===code):r.level==='DIPLOMA'?programmes.find(p=>p.nameEn?.toLowerCase()===r.nameEn.toLowerCase()):null;
  if(!p) {
   if(['business administration (international business)','general studies'].includes(label)) {
    const nameEn=label==='general studies'?'Bachelor of General Studies with Honours':'Bachelor of Business Administration (International Business) with Honours';
    records.push({...r,nameEn,sourceIdentity:'UTMSPACE reviewed award: '+nameEn,managingUnit:'UTMSPACE',campus:null});
    mapping.push({sourceName:r.nameEn,targetName:nameEn,action:'NEW_IDENTITY',source:r.source.url});
   }else held.push({name:r.nameEn,mode:r.studyMode,source:r.source.url,reason:'Award wording differs or bilingual identity needs further evidence; not imported.'});
   continue;
  }
  const campus=r.nameEn.endsWith(' – Kuala Lumpur')?'Kuala Lumpur':null;
  records.push({...r,sourceIdentity:p.catalogueMetadata.sourceIdentity,officialCode:p.officialCode,nameBm:p.nameBm,nameEn:p.nameEn,faculty:p.faculty,
    duration:p.duration,categories:p.categories||[],categoryEvidence:p.catalogueMetadata.categoryEvidence,fieldOfStudy:p.fieldOfStudy,careers:p.careers,
    campus,managingUnit:'UTMSPACE'});
  mapping.push({sourceName:r.nameEn,targetId:p.id,targetName:p.name,code:p.officialCode,mode:r.studyMode,campus,source:r.source.url});
 }
 const manifest=manifestSchema.parse({version:1,records}),preview=await previewImport(db,manifest);
 await fs.writeFile('prisma/data/utm-offerings-reviewed.json',JSON.stringify(manifest,null,2));
 await fs.writeFile('docs/utm-offerings-expansion-preview.json',JSON.stringify({mapping,held,preview},null,2));
 console.log(JSON.stringify({records:records.length,held,counts:preview.counts,duplicates:preview.possibleDuplicates,manifestHash:preview.manifestHash},null,2));
}finally{await db.$disconnect();}
