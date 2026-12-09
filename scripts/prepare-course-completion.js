// Fill-only preview. Existing nonempty fields and requirement rows are held.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {previewRequirements} from '../server/requirements.js';
import {utmDiplomas,uitmCS110,upsiComputing} from './course-completion-reviewed.js';
const db=new PrismaClient(),at=new Date().toISOString();
const sources=JSON.parse(await fs.readFile('docs/course-completion/sources.json','utf8')).sources;
const digest=b=>createHash('sha256').update(b).digest('hex');
async function source(key,expected){const s=sources.find(s=>s.key===key);assert.ok(s?.file);assert.equal(digest(await fs.readFile(s.file)),s.sha256);if(expected)assert.equal(s.sha256,expected,'Reviewed source changed: '+key);return s;}
const facts=[],requirements=[],held=[];
function fact(o,values,s,pages,evidence){
 const current=publicCourse(o).facts,missing=Object.fromEntries(Object.entries(values).filter(([k])=>!current[k]));
 if(!Object.keys(missing).length)return;
 const r={offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,facts:missing,provenance:{sourceUrl:s.url,sourceTitle:s.title?.slice(0,300)||'Official programme detail',sourceHash:s.sha256,verifiedAt:at,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence:`${pages?`Reviewed page(s) ${pages}. `:''}${evidence} Not evidence of a current intake.`}};
 detailsManifestSchema.parse({version:1,records:[r]});facts.push({...r,expectedOfferingVersion:hash(o)});
}
function req(o,route,scope,rules,s,pages,additional=[]){
 requirements.push({offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,requirement:{qualificationRoute:route,scope,verificationStatus:'VERIFIED',sourceUrl:s.url,academicSession:o.academicSession,verifiedAt:at,conditions:{
 officialText:`${scope==='GENERAL'?'Syarat am':'Syarat khusus'} ${o.programme.name}, laluan ${route}. Syarat dan alternatif yang disemak ditunjukkan dalam struktur peraturan; rujuk sumber rasmi untuk teks asal dan keputusan kemasukan.`,
 sourceTitle:s.title||'Official entry requirements',sourceHash:s.sha256,sourcePages:String(pages),sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules,
 additional:['Maklumat rujukan yang disemak; bukan pengesahan pengambilan sesi semasa. Liputan semua laluan kemasukan belum lengkap.',...additional]
 }}});
}
try{
 const os=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
 const utm=await source('utm-diploma-requirements','de79a399fd726ef6293e979139bb4b6614999d5e7a52ee6f5dfceb416fdc4dd2');utm.title='SPACE UTM Diploma entry requirements — local applicants';
 for(const r of utmDiplomas){
  const matches=os.filter(o=>o.programme.provider?.code==='UTM'&&o.programme.level==='DIPLOMA'&&o.programme.name===r.name&&o.source.url==='https://space.utm.my/diploma/'&&o.studyMode!=='Part-time'&&o.academicSession===null);
  assert.equal(matches.length,1,'Ambiguous UTM directory identity: '+r.name);const o=matches[0];
  assert.equal(o.programme.catalogueMetadata.sourceIdentity,'https://space.utm.my/diploma/#'+r.name);
  fact(o,{duration:r.duration},utm,r.page,'Bilingual programme directory matched to this existing source-linked award. Local-applicant page heading gives the duration. Not applied to separate part-time offerings.');
  req(o,'SPM','GENERAL',r.general,utm,r.page);
  req(o,'SPM','PROGRAMME_SPECIFIC',r.rules,utm,r.page,['Only the SPM column and its general/footnote conditions are represented here. Other local and international routes are not inferred.']);
 }
 const cs=await source('uitm-CS110-1.jpg','bd032dca56f633b5a3a7052c81d8de8d5c9bfe0fb9ef81fbe367bda10cf3d455');cs.title='UiTM FSKM CS110 entry requirements — updated January 2026';
 const cs2=await source('uitm-CS110-2.jpg','f160a6e93f394d564e2f2db982d6b81d53f7fcd34f395e2af97f33c60035ffe9');
 for(const o of os.filter(o=>o.programme.provider?.code==='UiTM'&&o.programme.officialCode==='CS110')){
  assert.equal(o.programme.level,'DIPLOMA');
  fact(o,{duration:uitmCS110.duration},cs,'1','Exact code CS110 / UE4481001 and diploma award printed on programme sheet.');
  req(o,'SPM','GENERAL',uitmCS110.general,cs,'1');req(o,'SPM','PROGRAMME_SPECIFIC',uitmCS110.specific,cs,'1');
  req(o,'OTHER','PROGRAMME_SPECIFIC',uitmCS110.other,cs,'1–2',['Continuation: '+cs2.url,'Continuation SHA256: '+cs2.sha256]);
  held.push({offeringId:o.id,field:'campus',reason:'Faculty programme image and HTML location list differ (including Sabah). Multiple campuses require separately evidenced offerings, not assigning a random campus.'});
 }
 const upsi=await source('upsi-FKMT','6812fe4579e3c32d2fca5dc9107b7eb8025b546254e71c8a8cdac25a1350cb4e');upsi.title='UPSI FKMT official bachelor programme requirements';
 for(const r of upsiComputing){const matches=os.filter(o=>o.programmeId===r.id&&o.programme.provider?.code==='UPSI'&&o.academicSession===null);assert.equal(matches.length,1);
  const o=matches[0];assert.ok(o.programme.catalogueMetadata.sourceIdentity.includes('meta.upsi.edu.my/'+r.sourcePath+'/'));assert.equal(o.programme.level,'BACHELOR_DEGREE');
  fact(o,{duration:r.duration},upsi,r.page,`Exact faculty programme identity and printed code ${r.localCode} / ${r.code} reviewed. Existing name and internal IDs retained.`);
  for(const [route,rules] of Object.entries(r.routes))req(o,route,'PROGRAMME_SPECIFIC',rules,upsi,r.page,['Printed programme identifiers: '+r.localCode+' / '+r.code,'Faculty admission sheet linked by UPSI central admissions; matches existing programme-specific faculty URL.']);
 }
 const uthm=JSON.parse(await fs.readFile('docs/course-completion/uthm-sources.json','utf8'));
 const reviewed={346:['UB6400001','Sarjana Muda Teknologi Multimedia Kreatif dengan Pendidikan dengan Kepujian','UTHM Main Campus Parit Raja','4 Years'],350:['UB6521005','Sarjana Muda Teknologi Pemesinan Industri Dengan Kepujian','UTHM Main Campus Parit Raja',null],365:['UB6441001','Sarjana Muda Sains (Fizik Gunaan) Dengan Kepujian','UTHM Pagoh Campus','3 Years'],373:['UB6526002','SARJANA MUDA TEKNOLOGI KEJURUTERAAN AWAM (PEMBINAAN) DENGAN KEPUJIAN','UTHM Pagoh Campus, Muar','4 Years'],381:['UB6543001','SARJANA MUDA TEKNOLOGI REKA BENTUK DAN PEMBUATAN PERABOT DENGAN KEPUJIAN','UTHM Pagoh Campus, Muar','3.5 Years']};
 for(const [id,[code,bm,campus,duration]] of Object.entries(reviewed)){
  const s=uthm.find(s=>s.programmeId===Number(id));assert.equal(digest(await fs.readFile(s.file)),s.sha256);assert.ok(s.headings.includes(bm));assert.ok(s.facts.includes('Campus '+campus));if(duration)assert.ok(s.facts.includes('Duration '+duration));
  for(const o of os.filter(o=>o.programmeId===Number(id))){assert.equal(o.programme.officialCode,code);assert.equal(o.programme.catalogueMetadata.sourceIdentity,s.url);
   fact(o,{campus,...(duration?{duration}:{})},{...s,title:'UTHM '+bm},null,'Official Malay award heading, existing official programme code and exact programme-detail URL matched. Explicit local student quick-info fields; English heading discrepancies are not used to merge awards.');
  }
 }
 held.push({programmeId:350,field:'duration',reason:'Official page states 4 years but 2026 admission book lists 7 semesters. No conversion or choice between conflicting statements.'});
 const preview=await previewRequirements(db,{version:1,records:requirements});
 const report={generatedAt:at,scope:'Source-reviewed missing campus/duration/requirements only; no overwrites, deletes, schema changes or intake approval changes.',facts,identities:[],requirements:preview.rows.filter(r=>r.action==='NEW').map(({offeringId,provider,programmeName,requirement})=>({offeringId,provider,programmeName,requirement})),held:[...held,...preview.rows.filter(r=>r.action!=='NEW').map(r=>({offeringId:r.offeringId,scope:r.requirement.scope,route:r.requirement.qualificationRoute,action:r.action,reason:'Existing requirement retained.'}))],programmesToInsert:[],deletions:[],relationshipMigrations:[]};
 // Applied previews are immutable audit evidence; choose a new preview script/file
 // for a later batch rather than replacing a manifest referenced by import logs.
 report.manifestHash=hash(report);await fs.writeFile('docs/course-completion/dry-run.json',JSON.stringify(report,null,2),{flag:'wx'});
 console.log(JSON.stringify({hash:report.manifestHash,facts:facts.length,requirements:report.requirements.length,byUniversity:Object.fromEntries(['UiTM','UTM','UTHM','UPSI'].map(u=>[u,{facts:facts.filter(r=>r.provider===u).length,requirements:report.requirements.filter(r=>r.provider===u).length}])),held:report.held},null,2));
}finally{await db.$disconnect();}
