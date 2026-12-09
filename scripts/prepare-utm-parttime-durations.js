import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {catalogueFacts} from '../shared/catalogueCompleteness.js';
const db=new PrismaClient(),now=new Date().toISOString();
try{
 const doc=JSON.parse(await fs.readFile('tmp/bulk-completion-2026-11-07/utm-guidebook-2025-extracted.json','utf8'));
 const sha256=createHash('sha256').update(await fs.readFile(doc.file)).digest('hex');assert.equal(sha256,doc.sha256);
 const s={file:doc.file,url:'https://studentdiploma.utmspace.edu.my/wp-content/uploads/2025/07/buku-akademik-2025-_compressed.pdf',title:'UTM Diploma Academic Guidebook 2025/2026 — programme specifications',sha256,checkedAt:now};
 const all=await db.programmeOffering.findMany({where:{programme:{provider:{code:'UTM'},level:'DIPLOMA'},studyMode:'Part-time'},include:offeringInclude});
 const facts=[],mapping=[];
 for(const o of all){
  if(catalogueFacts(o).duration)continue;
  const pages=doc.pages.filter(p=>p.tables&&p.text.includes('Programme Name '+o.programme.name+' \n'));
  assert.equal(pages.length,1,'Exact award ambiguity '+o.programme.name);
  const page=pages[0],durationText=page.text.split('11. Study Duration')[1]?.split('Type of Semester')[0],part=durationText?.split(/Part[- ]Time\s*:*/i)[1];
  assert.ok(part,'Part-time duration section missing');
  const years=[...part.matchAll(/\((\d+(?:\.\d+)?(?:\s*½)?)\s*Years\)/gi)].map(m=>m[1].includes('½')?Number(m[1].replace('½','').trim())+0.5:Number(m[1]));
  assert.equal(years.length,2,part);assert.ok(years[0]>0&&years[1]>=years[0]);
  const value=`${years[0]}–${years[1]} years (part-time)`;
  const evidence=`PDF page ${page.page}, ${o.programme.name}. ${durationText.trim()}\nOnly the explicitly labelled part-time minimum/maximum years are used. Semester table discrepancies are retained in this evidence, not silently resolved. Historical 2025/2026 reference; not current intake confirmation.`;
  facts.push({offeringId:o.id,provider:'UTM',programmeName:o.programme.name,expectedOfferingVersion:hash(o),facts:{duration:value},provenance:{sourceUrl:s.url,sourceTitle:s.title,sourceHash:sha256,verifiedAt:now,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence}});
  mapping.push({programmeId:o.programmeId,offeringId:o.id,name:o.programme.name,page:page.page,duration:value});
 }
 const payload={generatedAt:now,scope:'UTM_PARTTIME_DURATION_FILL_ONLY',sources:[s],facts,identities:[],requirements:[],campusOfferings:[],mapping};
 const manifestHash=hash(payload);await fs.writeFile('docs/catalogue-finalisation-2026-11-17/utm-duration-preview.json',JSON.stringify({...payload,manifestHash},null,2));
 console.log(JSON.stringify({manifestHash,facts:facts.length,programmes:new Set(mapping.map(m=>m.programmeId)).size,mapping},null,2));
}finally{await db.$disconnect();}
