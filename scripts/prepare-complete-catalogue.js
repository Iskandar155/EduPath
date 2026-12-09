// Fill-only preview: reuse the actual, checksum-pinned official PDFs. No writes to MySQL.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {offeringInclude,hash} from '../server/catalogue.js';
import {requirementSchema} from '../server/requirementSchema.js';
import {catalogueFacts,programmeCompleteness} from '../shared/catalogueCompleteness.js';
import {normalLevel} from './catalogue-audit-lib.js';
const db=new PrismaClient(),dir='docs/catalogue-finalisation-2026-11-17',now=new Date().toISOString();
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
try{
 const os=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
 const docset=await read('tmp/uitm-esyarat-2026-11-08/structured.json');
 const old=await read('docs/uitm-esyarat-2026-11-08/preview.json');
 const sources=[],requirements=[],mapping=[],preserved=[];
 const add=(o,route,scope,text,s,pages,rules=null,additional=[])=>{
  if(o.requirements.some(r=>r.qualificationRoute===route&&r.scope===scope)){preserved.push({offeringId:o.id,route,scope});return;}
  const requirement=requirementSchema.parse({qualificationRoute:route,scope,verificationStatus:'UNVERIFIED',sourceUrl:s.url,academicSession:o.academicSession,verifiedAt:now,
   conditions:{officialText:text,programmeCode:o.programme.officialCode,sourceTitle:s.title,sourcePages:String(pages),sourceHash:s.sha256,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules,
    additional:[...additional,'Programme-level official educational reference matched to this campus offering by exact programme identity. No current-intake or admission eligibility claim.']}});
  requirements.push({offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,requirement});
 };
 for(const o of os.filter(o=>o.programme.provider?.code==='UiTM'&&catalogueFacts(o).campus&&!/part|separuh/i.test(o.studyMode||'')&&o.programme.status==='ACTIVE')){
  const p=o.programme,m=old.mapping.find(m=>m.programmeId===p.id&&m.code===p.officialCode&&m.level===normalLevel(p.level));
  if(!m)continue;
  const doc=docset.programmes.find(d=>d.url===m.source.url&&d.codes.includes(p.officialCode));
  assert.ok(doc&&new RegExp('\\b'+p.officialCode+'\\b').test(doc.identityText));
  const s={...m.source,checkedAt:now};
  assert.equal(createHash('sha256').update(await fs.readFile(s.file)).digest('hex'),s.sha256);
  if(!sources.some(x=>x.file===s.file))sources.push(s);
  // No cross-campus borrowing: use the same programme-wide e-Syarat document
  // paired with the campus distribution/faculty evidence already on this row.
  if(!o.source?.url?.includes('uitm.edu.my'))continue;
  const start=requirements.length;
  for(const route of [...new Set(doc.blocks.flatMap(b=>b.routes))]){
   const blocks=doc.blocks.filter(b=>b.routes.includes(route)),text=blocks.map(b=>`${b.label}\n[PDF halaman ${b.pages.join(', ')}]\n${b.text}`).join('\n\nLALUAN ALTERNATIF / ALTERNATIVE QUALIFICATION BRANCH:\n\n');
   add(o,route,'PROGRAMME_SPECIFIC',text,s,[...new Set(blocks.flatMap(b=>b.pages))].join(', '));
   const general=[...new Set(doc.general.map(g=>g.text))].join('\n\n');
   if(general)add(o,route,'GENERAL','Rujukan syarat am: gunakan hanya laluan kelayakan yang berkenaan, bukan semua kelayakan secara serentak.\n\n'+general,s,[...new Set(doc.general.map(g=>g.page))].join(', '));
  }
  mapping.push({programmeId:p.id,offeringId:o.id,code:p.officialCode,level:p.level,campus:catalogueFacts(o).campus,source:s.url,campusSource:o.source.url,insertedRequirements:requirements.length-start});
 }
 // UTM's foundation source explicitly describes the same full-time programme
 // at JB and KL. Retain the reviewed rules, not diploma/part-time conditions.
 const foundation=os.find(o=>o.id===360&&o.programmeId===398&&o.programme.provider.code==='UTM');
 if(foundation){
  const sourceFile='tmp/bulk-completion-2026-11-07/utm-foundation-finalisation.html';
  const url='https://space.utm.my/foundation/';
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});assert.equal(response.status,200);
  const bytes=Buffer.from(await response.arrayBuffer());await fs.writeFile(sourceFile,bytes);
  const html=bytes.toString();assert.match(html,/Johor Bahru/i);assert.match(html,/Kuala Lumpur/i);assert.match(html,/5 credits including Bahasa Melayu/i);
  const s={file:sourceFile,url,title:'UTM SPACE Foundation — official full-time programme, entry requirements and campuses',sha256:createHash('sha256').update(bytes).digest('hex'),checkedAt:now};sources.push(s);
  for(const o of os.filter(o=>o.programmeId===398&&o.studyMode==='Full-time'&&['UTM Johor Bahru','UTM Kuala Lumpur'].includes(o.campus))){
   for(const r of foundation.requirements.filter(r=>r.sourceUrl===url&&r.conditions?.sessionBasis==='UNDATED_OFFICIAL_POLICY'))add(o,r.qualificationRoute,r.scope,r.conditions.officialText,s,'HTML',r.conditions.rules,r.conditions.additional||[]);
   mapping.push({programmeId:398,offeringId:o.id,campus:o.campus,source:url,sourceRequirementIds:foundation.requirements.map(r=>r.id)});
  }
 }
 const payload={generatedAt:now,scope:'FOUR_UNIVERSITY_FILL_ONLY',facts:[],identities:[],campusOfferings:[],sources,requirements,mapping,preserved};
 const manifestHash=hash(payload);await fs.writeFile(dir+'/repair-preview.json',JSON.stringify({...payload,manifestHash},null,2));
 console.log(JSON.stringify({manifestHash,requirements:requirements.length,offerings:new Set(requirements.map(r=>r.offeringId)).size,programmes:new Set(mapping.filter(m=>m.insertedRequirements||m.sourceRequirementIds).map(m=>m.programmeId)).size,sources:sources.length}));
}finally{await db.$disconnect();}
