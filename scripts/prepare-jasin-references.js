import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {requirementSchema} from '../server/requirementSchema.js';
const db=new PrismaClient(),now=new Date().toISOString();
try{
 const url='https://melaka.uitm.edu.my/index.php/en/component/content/category/12-en-gb/147-kampus-jasin/205-pengenalan-kampus?Itemid=102';
 const response=await fetch(url,{signal:AbortSignal.timeout(30000)});assert.equal(response.status,200);const bytes=Buffer.from(await response.arrayBuffer());
 const file='tmp/bulk-completion-2026-11-07/jasin-official.html';await fs.writeFile(file,bytes);
 const text=load(bytes.toString())('body').text().replace(/\s+/g,' ');assert.match(text,/CS231\/CS251/);assert.match(text,/CS233\/CS253/);assert.match(text,/Pengajian dijalankan secara sepenuh masa/);
 const s={file,url,title:'UiTM Melaka — Pengenalan Kampus Jasin (historical campus reference, no current intake claim)',sha256:createHash('sha256').update(bytes).digest('hex'),checkedAt:now};
 const old=JSON.parse(await fs.readFile('docs/uitm-esyarat-2026-11-08/preview.json','utf8')),sources=[s],campusOfferings=[];
 for(const code of ['CS251','CS253']){
  const p=await db.degreeProgramme.findFirst({where:{officialCode:code,provider:{code:'UiTM'}},include:{provider:true,university:true}});assert.equal(p.level,'BACHELOR_DEGREE');
  const mapping=old.mapping.find(m=>m.programmeId===p.id&&m.code===code);assert.ok(mapping);
  const ds=mapping.source;assert.equal(createHash('sha256').update(await fs.readFile(ds.file)).digest('hex'),ds.sha256);sources.push(ds);
  const requirements=old.requirements.filter(r=>r.offeringId===mapping.offeringIds[0]).map(r=>requirementSchema.parse({...r.requirement,academicSession:null,conditions:{...r.requirement.conditions,additional:[...r.requirement.conditions.additional,'Exact programme-code match. Campus reference is historical; does not establish current intake availability.']}}));
  assert.ok(requirements.some(r=>r.scope==='PROGRAMME_SPECIFIC'));
  const campus='UiTM Kampus Jasin, Melaka',studyMode='Full-time',academicSession=null,intake=null,managingUnit=p.faculty||null;
  const os=await db.programmeOffering.findMany({where:{programmeId:p.id},include:offeringInclude});assert.ok(!os.some(o=>/jasin/i.test(o.campus||'')));
  campusOfferings.push({programmeId:p.id,provider:'UiTM',programmeName:p.name,expectedProgrammeVersion:hash(p),identityKey:hash([p.catalogueKey,campus,studyMode,academicSession,intake,managingUnit]),campus,studyMode,academicSession,intake,managingUnit,source:s,duration:mapping.duration,durationSource:ds,durationEvidence:mapping.pdfIdentity,evidence:`Official page explicitly lists ${code} under full-time study at Kampus Jasin. Historical context retained; no current intake assertion.`,requirements});
 }
 const payload={generatedAt:now,scope:'UITM_JASIN_REFERENCE',sources,facts:[],identities:[],requirements:[],campusOfferings};
 const manifestHash=hash(payload);await fs.writeFile('docs/catalogue-finalisation-2026-11-17/jasin-preview.json',JSON.stringify({...payload,manifestHash},null,2));console.log(JSON.stringify({manifestHash,campusOfferings:campusOfferings.length,requirements:campusOfferings.reduce((n,o)=>n+o.requirements.length,0)}));
}finally{await db.$disconnect();}
