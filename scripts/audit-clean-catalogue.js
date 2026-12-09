import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {offeringInclude,hash} from '../server/catalogue.js';
import {auditCatalogue,protectedState} from './catalogue-audit-lib.js';
import {programmeCompleteness,catalogueFacts} from '../shared/catalogueCompleteness.js';
import {legacyReference} from '../server/catalogueVisibility.js';
const db=new PrismaClient(),dir='docs/catalogue-finalisation-2026-11-17';
try{
 await fs.mkdir(dir,{recursive:true});const audit=await auditCatalogue(db);
 const all=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}),ps=await db.degreeProgramme.findMany({include:{provider:true,university:true},orderBy:{id:'asc'}});
 const baseline=process.argv.includes('--before')?null:JSON.parse(await fs.readFile(dir+'/before.json','utf8'));
 const baselineReq=baseline?JSON.parse(await fs.readFile(dir+'/baseline-requirements.json','utf8')):[];
 const programmes=ps.filter(p=>['UiTM','UPSI','UTHM','UTM'].includes(p.university?.universityCode)).map(p=>{
  const rows=all.filter(o=>o.programmeId===p.id),offerings=(rows.length?rows:[legacyReference(p)]).map(o=>({id:o.id,facts:catalogueFacts(o),...programmeCompleteness(o)}));
  const visible=offerings.some(o=>o.visibility==='VISIBLE'),complete=offerings.some(o=>o.complete);
  const offeringGaps=[...new Set(offerings.flatMap(o=>o.missing))],missing=offeringGaps.filter(k=>offerings.every(o=>o.missing.includes(k)));
  const original=baseline?.programmes.find(x=>x.id===p.id);
  const beforeComplete=original?.offerings.some(old=>{const raw=rows.find(o=>o.id===old.id)||legacyReference(p);return programmeCompleteness({...raw,facts:old.facts,requirements:baselineReq.filter(r=>r.offeringId===old.id)}).complete;})||false;
  const visibility=visible?'VISIBLE':offerings.every(o=>o.visibility==='ARCHIVED')?'ARCHIVED':offerings.every(o=>o.visibility==='HIDDEN')?'HIDDEN':'INCOMPLETE';
  return {id:p.id,university:p.university.universityCode,code:p.officialCode,name:p.name,level:p.level,complete,visible,visibility,missing,offeringGaps,beforeComplete,repaired:!!baseline&&complete&&!beforeComplete,
   exclusionReason:visible?'':visibility==='ARCHIVED'?'Archived / confirmed duplicate':visibility==='HIDDEN'?'Previously manually hidden':missing.length?'Missing '+missing.join(', '):'No single offering has all required fields matched to its own programme / qualification route',
   offerings,programmeVersion:hash(p)};
 });
 const summary=['UiTM','UPSI','UTHM','UTM'].map(university=>{const rows=programmes.filter(p=>p.university===university);return {university,total:rows.length,complete:rows.filter(p=>p.complete).length,incomplete:rows.filter(p=>!p.complete).length,visible:rows.filter(p=>p.visible).length,archived:rows.filter(p=>p.visibility==='ARCHIVED').length,hiddenCampus:rows.filter(p=>!p.visible&&p.missing.includes('campus')).length,hiddenDuration:rows.filter(p=>!p.visible&&p.missing.includes('duration')).length,hiddenRequirements:rows.filter(p=>!p.visible&&p.missing.includes('requirements')).length};});
 for(const row of summary){const entries=programmes.filter(p=>p.university===row.university);row.repaired=entries.filter(p=>p.repaired).length;row.manuallyHidden=entries.filter(p=>p.visibility==='HIDDEN').length;row.confirmedDuplicates=audit.duplicateCandidates.filter(d=>d.classification.startsWith('CONFIRMED')&&entries.some(p=>p.id===d.programmeId)).length;}
 const report={generatedAt:new Date().toISOString(),summary,programmes,duplicates:audit.duplicateCandidates,protected:await protectedState(db),method:'Unique programmes; complete means at least one complete matched offering. Missing-field totals overlap and mean no offering has that field. Repaired compares original facts and requirements with the FINAL shared validator; baseline draft counts are not used.'};
 const name=process.argv.includes('--before')?'before':'after';
 await fs.writeFile(dir+'/'+name+'.json',JSON.stringify(report,null,2),name==='before'?{flag:'wx'}:{});
 if(name==='before')await fs.writeFile(dir+'/baseline-requirements.json',JSON.stringify(await db.programmeEntryRequirement.findMany({orderBy:{id:'asc'}}),null,2),{flag:'wx'});
 console.log(JSON.stringify(summary,null,2));
}finally{await db.$disconnect();}
