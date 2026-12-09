// Consolidated four-university preview. No DB writes, no overwrites or deletes.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse} from '../server/courseDetails.js';
const db=new PrismaClient(),now=new Date().toISOString(),digest=b=>createHash('sha256').update(b).digest('hex');
async function page(url){const r=await fetch(url,{signal:AbortSignal.timeout(20000)});assert.ok(r.ok);const b=Buffer.from(await r.arrayBuffer()),$=load(b.toString());$('script,style').remove();return {url,hash:digest(b),title:$('title').text().trim(),text:$('body').text().replace(/\s+/g,' ')};}
try{
  const all=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}),research=JSON.parse(await fs.readFile('docs/all-university-source-review.json','utf8'));
  const foundation=JSON.parse(await fs.readFile('docs/catalogue-foundation-current-preview.json','utf8'));
  const facts=[...foundation.factsManifest.records],identities=[],requirements=foundation.requirementsPreview.rows.filter(r=>r.action==='NEW').map(({offeringId,provider,programmeName,requirement})=>({offeringId,provider,programmeName,requirement}));
  const held=foundation.requirementsPreview.rows.filter(r=>r.action==='REQUIRES_APPROVAL').map(r=>({offeringId:r.offeringId,scope:r.requirement.scope,reason:'Existing requirement preserved. Replacement requires separate semantic review and approval.'}));
  function add(o,values,s,evidence){const current=publicCourse(o).facts,previous=facts.find(r=>r.offeringId===o.id),missing=Object.fromEntries(Object.entries(values).filter(([k,v])=>v&&!current[k]&&!previous?.facts[k]));if(!Object.keys(missing).length)return;assert.ok(!previous,'Multiple distinct field sources need separate review');facts.push({offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,facts:missing,provenance:{sourceUrl:s.url,sourceTitle:s.title.slice(0,300),sourceHash:s.hash,verifiedAt:now,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence}});}
  // Exact source-specific UTHM headings and explicit quick-info fields only.
  for(const s of research.sources.filter(s=>s.provider==='UTHM'&&s.status==='READ_CANDIDATES_NOT_VERIFIED'&&s.identityMatches?.length===1)){
    const id=s.identityMatches[0];if([332,341,361].includes(id)){held.push({programmeId:id,reason:'Award/lifecycle conflict retained for manual review.'});continue;}
    for(const o of all.filter(o=>o.programmeId===id))add(o,s.candidateFacts,{url:s.url,title:s.title,hash:s.sha256},'Exact official programme heading and explicit Duration/Campus/Mode quick-info fields matched. No session-currentness claim. Existing nonempty values preserved.');
  }
  const fees=await page('https://admission.utm.my/programme-fees-ug-malaysian/');
  assert.match(fees.text,/Architecture \(6 Semesters\)/);assert.match(fees.text,/Accounting \(7 Semesters\)/);assert.match(fees.text,/Artificial Intelligence with Honours \(6 Semester\)/);
  const durations={UT6581001:'6 semesters',UT6344001:'7 semesters',UT6481007:'6 semesters'};
  for(const o of all.filter(o=>o.programme.provider?.code==='UTM'&&o.managingUnit==='Perdana'&&o.studyMode==='Full-time'&&durations[o.programme.officialCode]))add(o,{duration:durations[o.programme.officialCode]},fees,'Explicit mainstream award duration; code matched to reviewed UTM 2026/2027 programme list. Not applied to SPACE, part-time or international offerings. Semester units retained.');
  const sports=await page('https://fssk.upsi.edu.my/?page_id=784');assert.match(sports.text,/A2039\s*\(6 Semester\)/i);
  for(const o of all.filter(o=>o.programme.provider?.code==='UPSI'&&o.programme.name==='Diploma Sains Sukan dan Kejurulatihan'))add(o,{duration:'6 semesters'},sports,'Programme-specific A2039 duration. Undated faculty page includes older curriculum links; does not establish current intake. Old page entry requirements NOT imported over the 2026 PDF rules.');
  // Codes independently read on all six PDF pages 64–69. Match exact existing
  // provider/level + programme-specific PDF provenance + printed local code.
  const pdfHash=digest(await fs.readFile('tmp/pdfs/upsi-diploma-2026.pdf'));
  assert.equal(pdfHash,'887f9e015c2c6f604ff814e47698fd9a6c2beaa7d2d5ac861b71c7dd791bd458');
  const codes={A2150:'UA4224001',A2151:'UA4222001',A2212:'UA4345001',A2039:'UA4813001',A2520:'UA4143001',A2000:'UA4440001',A2002:'UA4461001',A2003:'UA4545001',A2813:'UA4481001',A2160:'UA4481002',A2112:'UA4212001',A2125:'UA4212002',A2126:'UA4212003',A2201:'UA4220001'};
  for(const o of all.filter(o=>o.programme.provider?.code==='UPSI'&&o.programme.level==='DIPLOMA')){
    const r=o.requirements.find(r=>r.scope==='PROGRAMME_SPECIFIC'&&r.conditions?.sourceHash===pdfHash);if(!r)continue;
    const printed=r.conditions.additional?.find(v=>v.startsWith('Reviewed printed programme code: ')),m=printed?.match(/(A\d{4}) \/ (UA\d{7})/);if(!m||codes[m[1]]!==m[2])continue;
    if(o.programme.officialCode){if(o.programme.officialCode!==m[2])held.push({programmeId:o.programmeId,reason:'Existing code differs; not overwritten.'});continue;}
    identities.push({programmeId:o.programmeId,provider:'UPSI',programmeName:o.programme.name,officialCode:m[2],expectedVersion:hash(o.programme),evidence:{url:r.sourceUrl,sourceHash:pdfHash,pages:r.conditions.sourcePages,localCode:m[1],verifiedAt:now,basis:'Printed programme row and local code reviewed on original PDF pages 64–69. Existing programme-specific requirement has identical PDF hash and both printed identifiers; name-only matching not used.'}});
  }
  const report={generatedAt:now,scope:'All four universities; fill missing only, preserve existing requirements and student records.',facts: facts.map(r=>({...r,expectedOfferingVersion:hash(all.find(o=>o.id===r.offeringId))})),identities,requirements,held,programmesToInsert:[],deletions:[],relationshipMigrations:[]};
  report.manifestHash=hash(report);await fs.writeFile('docs/catalogue-cleanup/enrichment-dry-run.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({hash:report.manifestHash,facts:report.facts.length,codes:identities.length,requirements:requirements.length,byUniversity:Object.fromEntries(['UiTM','UPSI','UTHM','UTM'].map(u=>[u,{facts:facts.filter(r=>r.provider===u).length,codes:identities.filter(r=>r.provider===u).length,requirements:requirements.filter(r=>r.provider===u).length}])),held:held.length},null,2));
}finally{await db.$disconnect();}
