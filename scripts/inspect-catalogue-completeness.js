import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {offeringInclude} from '../server/catalogue.js';
import {catalogueFacts,programmeCompleteness} from '../shared/catalogueCompleteness.js';
const db=new PrismaClient();
try {
 const rows=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
 const groups=[...new Set(rows.map(o=>o.programmeId))].map(id=>{
  const os=rows.filter(o=>o.programmeId===id),p=os[0].programme;
  return {id,code:p.officialCode,name:p.name,university:p.provider?.code,level:p.level,metadata:p.catalogueMetadata,
   offerings:os.map(o=>({id:o.id,identityKey:o.identityKey,mode:o.studyMode,session:o.academicSession,facts:catalogueFacts(o),source:o.source,completeness:programmeCompleteness(o),requirements:o.requirements}))};
 });
 await fs.writeFile('docs/catalogue-finalisation-2026-11-17/inspection.json',JSON.stringify(groups,null,2));
 console.log(JSON.stringify(groups.filter(p=>['PI005','CS110','UB6526001'].includes(p.code)),null,2));
 console.log('INCOMPLETE OUTSIDE UITM',JSON.stringify(groups.filter(p=>p.university!=='UiTM'&&!p.offerings.some(o=>o.completeness.complete)).map(p=>({id:p.id,code:p.code,name:p.name,university:p.university,offerings:p.offerings.map(o=>({id:o.id,facts:o.facts,missing:o.completeness.missing,source:o.source?.url,requirements:o.requirements.map(r=>({id:r.id,scope:r.scope,route:r.qualificationRoute,url:r.sourceUrl,text:r.conditions?.officialText?.slice(0,250)}))}))})),null,2));
}finally{await db.$disconnect();}
