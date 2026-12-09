// Read-only manifest: exact university/code/award matching, fill-only, pinned PDFs.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {requirementSchema} from '../server/requirementSchema.js';
import {normalLevel} from './catalogue-audit-lib.js';
import {uitmProtectedState} from './uitm-enrichment-safety.js';
const dir='docs/uitm-esyarat-2026-11-08',cache='tmp/uitm-esyarat-2026-11-08',db=new PrismaClient();
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const now=new Date().toISOString(),sources=[],facts=[],requirements=[],campusOfferings=[],mapping=[],preserved=[],exceptions=[];
const norm=s=>String(s||'').toUpperCase().replace(/\bUITM\b|CAWANGAN|SELANGOR|KAMPUS|CAMPUS|KEDAH|KELANTAN|JOHOR|PERAK|SARAWAK|PAHANG|MELAKA|SABAH|TERENGGANU|\bKOTA (?=SAMARAHAN)|\(CENDERING\)/g,'').replace(/\bSG\.? /g,'SUNGAI ').replace(/[^A-Z0-9]/g,'');
async function pin(file,url,title){
 const bytes=await fs.readFile(file),sha256=createHash('sha256').update(bytes).digest('hex');
 const prior=sources.find(s=>s.file===file&&s.url===url);if(prior)return prior;
 const s={file,url,title,sha256,checkedAt:now};sources.push(s);return s;
}
function addFact(o,field,value,s,evidence){
 if(!value||publicCourse(o).facts[field])return;
 const r={offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,facts:{[field]:value},provenance:{sourceUrl:s.url,sourceTitle:s.title,sourceHash:s.sha256,verifiedAt:now,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence},expectedOfferingVersion:hash(o)};
 const {expectedOfferingVersion,...row}=r;detailsManifestSchema.parse({version:1,records:[row]});facts.push(r);
}
function addRequirement(o,route,scope,text,s,pages){
 if(o.requirements.some(r=>r.qualificationRoute===route&&r.scope===scope)){preserved.push({offeringId:o.id,route,scope,sourceUrl:s.url,reason:'Existing text preserved; not overwritten by a newer PDF.'});return;}
 const requirement=requirementSchema.parse({qualificationRoute:route,scope,verificationStatus:'UNVERIFIED',sourceUrl:s.url,academicSession:o.academicSession,verifiedAt:now,conditions:{officialText:text,programmeCode:o.programme.officialCode,sourceTitle:s.title,sourcePages:pages.join(', '),sourceHash:s.sha256,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules:null,additional:['Educational reference from the cited official PDF; not an offer, current intake confirmation or automated eligibility decision.','Read the relevant qualification branch only. Separate table alternatives and their paired CGPA/MUET values are retained; they are not cumulative requirements.']}});
 requirements.push({offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,requirement});
}
try{
 const structured=await read(cache+'/structured.json'),inventory=await read(dir+'/source-inventory.json'),additional=await read(dir+'/additional-programmes.json');
 const ps=await db.degreeProgramme.findMany({where:{provider:{code:'UiTM'}},include:{provider:true,university:true},orderBy:{id:'asc'}});
 const os=await db.programmeOffering.findMany({where:{programmeId:{in:ps.map(p=>p.id)}},include:offeringInclude,orderBy:{id:'asc'}});
 const protectedState=await uitmProtectedState(db);assert.deepEqual(protectedState,await read(dir+'/protected.json'),'Protected data changed since baseline; investigate before importing');
 const programmeSources=new Map();
 for(const p of ps){
  const rows=os.filter(o=>o.programmeId===p.id),code=p.officialCode;
  // The document identity, NOT its filename, is authoritative. AD290/291 files
  // actually describe AD292/293 and must never enrich the older awards.
  const candidates=structured.programmes.filter(r=>r.codes.includes(code)&&new RegExp('\\b'+code+'\\b').test(r.identityText||''));
  assert.ok(candidates.length<=1,'Ambiguous PDF '+code);const doc=candidates[0];
  if(!doc){exceptions.push({programmeId:p.id,code,field:'requirements/duration',reason:code==='AD290'||code==='AD291'?'Downloaded filename contains a different official programme code; refused cross-award copy.':'No matching programme-specific PDF with this official code.'});continue;}
  const list=inventory.programmes.find(r=>r.code===code)||additional.find(r=>r.code===code);
  assert.ok(list,'Missing official HTML identity '+code);assert.equal(normalLevel(p.level),list.level,'Award level mismatch '+code);
  assert.ok(doc.blocks.length&&doc.duration,'PDF not completely parsed '+code);
  const s=await pin(doc.file,doc.url,`UiTM ${code} official programme requirements (${[...new Set(doc.updated)].join('; ')||'undated edition'})`);assert.equal(s.sha256,doc.sha256);
  programmeSources.set(p.id,{doc,source:s});
  const routes=[...new Set(doc.blocks.flatMap(b=>b.routes))];
  mapping.push({programmeId:p.id,code,level:normalLevel(p.level),name:p.name,officialListName:list.name,pdfIdentity:doc.identityText,source:s,offeringIds:rows.map(o=>o.id),duration:doc.duration,routes});
  for(const o of rows)if(!/part|separuh/i.test(o.studyMode||''))addFact(o,'duration',doc.duration,s,doc.identityText);
  // Store each published route once on the original mainstream offering.
  // Campus siblings display this labelled reference, not inherited eligibility.
  const canonical=rows.find(o=>!publicCourse(o).facts.campus&&!/part|separuh/i.test(o.studyMode||''))||rows.find(o=>! /part|separuh/i.test(o.studyMode||''));
  assert.ok(canonical,'No safe reference target '+code);
  const general=[...new Set(doc.general.map(g=>g.text))].join('\n\n');
  for(const route of routes){
   const blocks=doc.blocks.filter(b=>b.routes.includes(route));
   const text=blocks.map(b=>`${b.label}\n[PDF halaman ${b.pages.join(', ')}]\n${b.text}`).join('\n\nLALUAN ALTERNATIF / ALTERNATIVE QUALIFICATION BRANCH:\n\n');
   addRequirement(canonical,route,'PROGRAMME_SPECIFIC',text,s,[...new Set(blocks.flatMap(b=>b.pages))]);
   if(general)addRequirement(canonical,route,'GENERAL','Rujukan syarat am: gunakan hanya laluan kelayakan yang berkenaan, bukan semua kelayakan secara serentak. Nota kemajuan pengajian tidak semestinya syarat kemasukan.\n\n'+general,s,[...new Set(doc.general.map(g=>g.page))]);
  }
 }
 const campusMapping=[];
 async function campus(p,name,s,evidence){
  const rows=os.filter(o=>o.programmeId===p.id),match=rows.find(o=>norm(publicCourse(o).facts.campus)===norm(name));
  const planned=campusOfferings.find(o=>o.programmeId===p.id&&norm(o.campus)===norm(name));
  campusMapping.push({programmeId:p.id,code:p.officialCode,name,source:s.url,evidence,existingOfferingId:match?.id||null});
  if(match||planned)return;
  const campus=name,studyMode=null,academicSession=null,intake=null,managingUnit=p.faculty||null,d=programmeSources.get(p.id);
  campusOfferings.push({programmeId:p.id,provider:'UiTM',programmeName:p.name,expectedProgrammeVersion:hash(p),identityKey:hash([p.catalogueKey,campus,studyMode,academicSession,intake,managingUnit]),campus,studyMode,academicSession,intake,managingUnit,source:s,evidence,duration:d?.doc.duration||null,durationSource:d?.source||null,durationEvidence:d?.doc.identityText||null,requirements:[]});
 }
 for(const row of structured.campuses){
  const p=ps.find(p=>p.officialCode===row.code);if(!p)continue;
  const level=/SARJANA MUDA/i.test(row.name)?'BACHELOR_DEGREE':/^ASASI/i.test(row.name)?'FOUNDATION':/^DIPLOMA/i.test(row.name)?'DIPLOMA':null;
  assert.equal(normalLevel(p.level),level,'Campus award mismatch '+row.code);
  const s=await pin(row.sourceFile,row.sourceUrl,'UiTM official programme campus distribution, 2026 reference');assert.equal(s.sha256,row.sourceHash);
  for(const c of row.campusCodes){
   const legend=structured.legend[c];assert.ok(legend,'Unknown campus '+c);await pin(legend.sourceFile,legend.sourceUrl,'UiTM official campus code legend, 2026');
   const discrepancy=structured.issues.find(i=>i.kind==='CAMPUS_COUNT'&&i.code===row.code);
   const evidence=`${row.code}: ${row.name}, campus table page ${row.page}, marked campus code ${c}; legend page ${legend.page}: ${legend.name}, ${legend.state}. Reference campus, not a current intake allocation.`+(discrepancy?` Printed total ${discrepancy.count} disagrees with ${discrepancy.assigned.length} marked cells; marked assignments retained, discrepancy requires UiTM clarification.`:'');
   await campus(p,legend.name+', '+legend.state,s,evidence);
  }
 }
 const faculty=await read(dir+'/faculty-gap-sources.json');
 for(const f of faculty.filter(f=>f.status==='DOWNLOADED')){
  const p=ps.find(p=>p.officialCode===f.code);assert.ok(p);const s=await pin(f.file,f.url,'UiTM official faculty programme page '+f.code);
  if(f.code==='CS250'){
   const evidence=f.text.match(/This programme is offered at.*?\./)?.[0];assert.ok(evidence?.includes('Samarahan 2'));
   for(const c of ['B','A4','M3','T5','Q5']){const l=structured.legend[c];await campus(p,l.name+', '+l.state,s,evidence);}
  }else if(/^MC26[1-8]$/.test(f.code)){
   const location=f.text.match(/Location:\s*(.*?)\s*SEMESTER/)?.[1];
   assert.ok(f.text.includes(f.code)&&location?.startsWith('Shah Alam Campus'));
   const names=location.split(' and '),known={'Shah Alam Campus':'B','Alor Gajah Campus':'M','Rembau Campus':'N5'};
   for(const name of names){const c=known[name.trim()];assert.ok(c,'Unreviewed location '+name);const l=structured.legend[c];await campus(p,l.name+', '+l.state,s,`${f.code} programme-specific field: Location: ${location}`);}
  }
 }
 const payload={generatedAt:now,scope:'UITM_ONLY',protectedState,sources,facts,identities:[],requirements,campusOfferings,mapping,campusMapping,preserved,exceptions,sourceIssues:structured.issues};
 const preview={...payload,manifestHash:hash(payload)};await fs.writeFile(dir+'/preview.json',JSON.stringify(preview,null,2));
 console.log(JSON.stringify({hash:preview.manifestHash,programmePDFs:mapping.length,facts:facts.length,requirements:requirements.length,campusOfferings:campusOfferings.length,campusProgrammes:new Set(campusMapping.map(r=>r.programmeId)).size,exceptions},null,2));
}finally{await db.$disconnect();}
