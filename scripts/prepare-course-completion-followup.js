// Independent second preview: never replaces the already-applied first preview.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {previewRequirements} from '../server/requirements.js';
import {upsiArts} from './course-completion-arts-reviewed.js';
const db=new PrismaClient(),at=new Date().toISOString(),facts=[],requirements=[],held=[];
const digest=b=>createHash('sha256').update(b).digest('hex');
function fact(o,values,s,evidence){
 const current=publicCourse(o).facts,missing=Object.fromEntries(Object.entries(values).filter(([k])=>!current[k]));
 if(!Object.keys(missing).length)return;
 const r={offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,facts:missing,provenance:{sourceUrl:s.url,sourceTitle:s.title.slice(0,300),sourceHash:s.sha256,verifiedAt:at,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence:evidence+' Not evidence of current intake, campus allocation or all delivery modes.'}};
 detailsManifestSchema.parse({version:1,records:[r]});facts.push({...r,expectedOfferingVersion:hash(o)});
}
try{
 const os=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
 const sources=JSON.parse(await fs.readFile('docs/course-completion/uitm-campus-sources.json','utf8')).sources;
 // Exact codes and equivalent award headings reviewed. Renamed business degrees
 // and old/replaced codes are deliberately excluded pending equivalence evidence.
 const reviewed={AC110:5,AS124:5,BA114:5,BA132:5,CS264:7,CS267:7,CS270:7,EE111:6,EE112:6,HM110:5,HM111:5,HM112:5,HM115:5};
 for(const [code,semesters] of Object.entries(reviewed)){
  const s=sources.find(s=>s.code===code);assert.ok(s);const bytes=await fs.readFile(s.file);assert.equal(digest(bytes),s.sha256);
  const $=load(bytes.toString()),rows=$('tr').map((i,e)=>$(e).text().replace(/\s+/g,' ').trim()).get();
  assert.ok(s.headings[0].startsWith(code));assert.ok(rows.some(r=>r.match(new RegExp('^(Duration of [Ss]tudy|Tempoh Program) : '+semesters+' semester$'))));assert.ok(rows.some(r=>/^(Mode : Full-time|Mod Pengajian : Sepenuh Masa)$/.test(r)));
  const matches=os.filter(o=>o.programme.provider?.code==='UiTM'&&o.programme.officialCode===code);assert.equal(matches.length,1,'Ambiguous code: '+code);
  const o=matches[0];assert.ok(!o.studyMode||o.studyMode==='Full-time');
  fact(o,{duration:semesters+' semesters (full-time)'},{...s,title:'UiTM Terengganu '+s.headings[0]},'Programme-specific full-time duration explicitly stated; code and award matched. Semester units retained.');
  held.push({offeringId:o.id,field:'campus',sourceUrl:s.url,reason:'This page documents one regional campus, whereas the existing offering is a university-wide intake with no campus allocation. Do not turn a partial campus list into an exclusive campus or infer current-session allocation.'});
 }
 const s=JSON.parse(await fs.readFile('docs/course-completion/sources.json','utf8')).sources.find(s=>s.key==='upsi-FMSP');assert.ok(s);assert.equal(digest(await fs.readFile(s.file)),s.sha256);s.title='UPSI FMSP official undergraduate entry requirements';
 // Pin the exact reviewed PDF independently of a later source collection.
 assert.equal(s.sha256,'923698c0faa256bd37bc0fcee3c387376974a8eb3530e7e618b448081782c5f7','Reviewed FMSP PDF changed');
 for(const r of upsiArts){
  const matches=os.filter(o=>o.programmeId===r.id&&o.programme.provider?.code==='UPSI'&&o.academicSession===null);assert.equal(matches.length,1);
  const o=matches[0];assert.equal(o.programme.name,r.name);assert.ok(o.programme.catalogueMetadata.sourceIdentity.startsWith('https://fmsp.upsi.edu.my/'+r.path+'/#'));
  fact(o,{duration:r.duration},s,`Reviewed PDF pages ${r.page} and 3 (footnotes); ${r.localCode} / ${r.code}, award and existing faculty source identity matched.`);
  for(const [route,rules] of Object.entries(r.routes))requirements.push({offeringId:o.id,provider:'UPSI',programmeName:o.programme.name,requirement:{qualificationRoute:route,scope:'PROGRAMME_SPECIFIC',verificationStatus:'VERIFIED',sourceUrl:s.url,academicSession:null,verifiedAt:at,conditions:{officialText:`Syarat khusus ${r.localCode} / ${r.code}, laluan ${route}. Peraturan yang disemak dipaparkan di bawah; rujuk sumber rasmi bagi teks asal.`,sourceTitle:s.title,sourceHash:s.sha256,sourcePages:r.page===2?'2–3':'3',sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules,additional:['Syarat am universiti belum diwakili sepenuhnya. Maklumat rujukan, bukan pengesahan pengambilan sesi semasa.','Nota pengecualian ujian khas untuk diploma UPSI berkaitan dikekalkan; tiada pengecualian temu duga diandaikan.']}}});
 }
 const checked=await previewRequirements(db,{version:1,records:requirements});
 const report={generatedAt:at,scope:'Fill-only source-reviewed durations and new UPSI FMSP requirements. No campus allocation inferred, no overwrites or identity/status changes.',facts,identities:[],requirements:checked.rows.filter(r=>r.action==='NEW').map(({offeringId,provider,programmeName,requirement})=>({offeringId,provider,programmeName,requirement})),held:[...held,...checked.rows.filter(r=>r.action!=='NEW').map(r=>({offeringId:r.offeringId,action:r.action}))],programmesToInsert:[],deletions:[],relationshipMigrations:[]};
 report.manifestHash=hash(report);await fs.writeFile('docs/course-completion/followup-dry-run.json',JSON.stringify(report,null,2),{flag:'wx'});
 console.log(JSON.stringify({hash:report.manifestHash,facts:facts.length,requirements:report.requirements.length},null,2));
}finally{await db.$disconnect();}
