// Read-only: assemble one fill-only import from pinned official evidence.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {load} from 'cheerio';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {requirementSchema} from '../server/requirementSchema.js';
const root='docs/bulk-completion-2026-11-07',cache='tmp/bulk-completion-2026-11-07';
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const db=new PrismaClient(),now=new Date().toISOString();
const sources=[],facts=[],identities=[],requirements=[],campusOfferings=[],mapping=[],preserved=[];
async function source(file,url,title){const sha256=createHash('sha256').update(await fs.readFile(file)).digest('hex');const s={file,url,title,sha256,checkedAt:now};if(!sources.some(x=>x.file===file&&x.url===url))sources.push(s);return s;}
try{
 const ps=await db.degreeProgramme.findMany({where:{provider:{code:{in:['UiTM','UPSI','UTHM','UTM']}}},include:{provider:true,university:true},orderBy:{id:'asc'}});
 const os=await db.programmeOffering.findMany({where:{programmeId:{in:ps.map(p=>p.id)}},include:offeringInclude,orderBy:{id:'asc'}});
 const offers=p=>os.filter(o=>o.programmeId===p.id),pById=id=>{const p=ps.find(p=>p.id===id);assert.ok(p,`Programme ${id} missing`);return p;};
 const futureCode=p=>identities.find(i=>i.programmeId===p.id)?.officialCode||p.officialCode;
 const addFact=(o,field,value,s,evidence)=>{
  if(!value||publicCourse(o).facts[field])return;
  assert.ok(!facts.some(f=>f.offeringId===o.id&&field in f.facts),'Duplicate field');
  const row={offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,facts:{[field]:value},provenance:{sourceUrl:s.url,sourceTitle:s.title,sourceHash:s.sha256,verifiedAt:now,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence},expectedOfferingVersion:hash(o)};
  const {expectedOfferingVersion,...r}=row;detailsManifestSchema.parse({version:1,records:[r]});facts.push(row);
 };
 function req(p,session,route,scope,text,s,pages,note=''){
  return requirementSchema.parse({qualificationRoute:route,scope,verificationStatus:'UNVERIFIED',sourceUrl:s.url,academicSession:session,verifiedAt:now,conditions:{officialText:text,programmeCode:futureCode(p),sourceTitle:s.title,sourcePages:String(pages),sourceHash:s.sha256,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules:null,additional:[...(note?[note]:[]),'Published educational reference; original AND/OR wording retained. No automated admission eligibility decision is asserted.']}});
 }
 function addReq(o,route,scope,text,s,pages,note=''){
  if(o.requirements.some(r=>r.qualificationRoute===route&&r.scope===scope)){preserved.push({offeringId:o.id,route,scope,reason:'Existing requirement preserved without replacement'});return;}
  assert.ok(!requirements.some(r=>r.offeringId===o.id&&r.requirement.qualificationRoute===route&&r.requirement.scope===scope),'Duplicate requirement');
  requirements.push({offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,requirement:req(o.programme,o.academicSession,route,scope,text,s,pages,note)});
 }
 function newCampus(p,campus,studyMode,s,evidence,duration=null,reqs=[]){
  if(offers(p).some(o=>publicCourse(o).facts.campus===campus&&o.studyMode===studyMode))return;
  const academicSession=null,intake=null,managingUnit=p.provider.code==='UTM'?'UTMSPACE':p.faculty||null;
  campusOfferings.push({programmeId:p.id,provider:p.provider.code,programmeName:p.name,expectedProgrammeVersion:hash(p),campus,studyMode,academicSession,intake,managingUnit,identityKey:hash([p.catalogueKey,campus,studyMode,academicSession,intake,managingUnit]),source:s,duration,evidence,requirements:reqs});
 }
 const additional=await read(root+'/additional-sources.json');
 const src=async key=>{const s=additional.find(s=>s.key===key);assert.ok(s?.file,key);return source(s.file,s.url,s.title);};
 const indexedFile=root+'/indexed-source-extracts.json',indexed=(await read(indexedFile)).sources;
 const indexSource=async item=>source(indexedFile,item.url,item.title+'; SHA256 identifies extraction snapshot');
 const utm=await read(cache+'/utm-route-blocks.json'),upsi=await read(cache+'/upsi-route-blocks.json'),upsiIds=await read(cache+'/upsi-programme-identities.json');
 const utmSource=await source('tmp/pdfs/utm-requirements.pdf','https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf','UTM undergraduate entry requirements 2026/2027');
 const upsiSources=new Map();for(const b of upsi){if(!upsiSources.has(b.sourceFile)){const faculty=/upsi-(F\w+)\.pdf/.exec(b.sourceFile)[1];upsiSources.set(b.sourceFile,await source(b.sourceFile,`https://kemasukan.upsi.edu.my/wp-content/uploads/2026/06/${faculty}.pdf`,`UPSI ${faculty} official undergraduate requirements, June 2026`));}}
 const aliases={271:'UA6143001',283:'UA6145025',289:'UA6481001',290:'UA6481002',295:'UA6212002',306:'UA6145029',307:'UA6145033',313:'UA6813001',314:'UA6145028',315:'UA6145032',316:'UA6145005',317:'UA6145007',318:'UA6621001'};
 for(const [id,code]of Object.entries(aliases)){
  const p=pById(Number(id)),match=upsiIds.find(i=>i.codes.includes(code));assert.equal(p.provider.code,'UPSI');assert.ok(match);assert.ok(/BACHELOR|Degree/i.test(p.level));
  if(!p.officialCode){assert.ok(!ps.some(p=>p.provider.code==='UPSI'&&p.officialCode===code));const s=upsiSources.get(match.file);identities.push({programmeId:p.id,provider:'UPSI',programmeName:p.name,officialCode:code,expectedVersion:hash(p),evidence:{url:s.url,page:match.page,sourceHash:s.sha256,verifiedAt:now,pdfIdentity:match.text,existingProgrammeSource:p.catalogueMetadata?.sourceIdentity,reason:'Reviewed bilingual award and faculty/source-endpoint match; not title similarity alone.'}});}
  else assert.equal(p.officialCode,code);
 }
 const uGeneral=(await read(cache+'/utm-requirements-extracted.json')).pages.find(p=>p.page===18).tables[0].rows;
 const uOther=(await read(cache+'/utm-requirements-extracted.json')).pages.find(p=>p.page===19).tables[0].rows.at(-1);
 const pamphlet=indexed.find(s=>s.key==='upsi-pamphlet'),pamphletSource=await indexSource(pamphlet);
 for(const [provider,blocks]of [['UTM',utm],['UPSI',upsi]])for(const p of ps.filter(p=>p.provider.code===provider)){
  const code=futureCode(p),rows=blocks.filter(r=>r.code===code);if(!rows.length)continue;
  assert.ok(/BACHELOR|Degree/i.test(p.level),`Wrong qualification level ${p.id}`);
  const s=provider==='UTM'?utmSource:upsiSources.get(rows[0].sourceFile);
  assert.ok(rows.every(r=>r.sourceHash===s.sha256),'Source mismatch');
  mapping.push({provider,programmeId:p.id,code,name:p.name,source:s.url,pdfIdentity:rows[0].identity,pages:[...new Set(rows.map(r=>r.page))],offeringIds:offers(p).map(o=>o.id),routes:[...new Set(rows.map(r=>r.route))]});
  const semester=/(\d+)\s*Semester/i.exec(rows[0].identity)?.[1];
  for(const o of offers(p)){
   if(semester&&o.studyMode!=='Part-time')addFact(o,'duration',`${semester} semesters`,s,`Programme ${code}, PDF page ${rows[0].page}: ${rows[0].identity}. Semester count preserved without assumed years conversion; full-time reference, not a part-time duration.`);
   // UTM's central admission book is not evidence of UTMSPACE part-time or
   // alternative-channel criteria. Store it on the matching published cohort;
   // other offerings can display the clearly labelled sibling reference.
   if(provider==='UTM'&&o.academicSession!=='2026/2027')continue;
   for(const route of new Set(rows.map(r=>r.route))){
    const selected=rows.filter(r=>r.route===route),labels=[...new Set(selected.map(r=>r.label.replace(/\s+/g,' ').trim()))];
    const body=labels.map(label=>`${label}\n${selected.filter(r=>r.label.replace(/\s+/g,' ').trim()===label).map(r=>`[PDF page ${r.page}]\n${r.text}`).join('\n\n')}`).join('\n\nATAU / OR — laluan kelayakan alternatif, bukan syarat serentak:\n\n');
    const pages=[...new Set(selected.map(r=>r.page))].join(', ');
    addReq(o,route,'PROGRAMME_SPECIFIC',body,s,pages,code==='UT6481007'?'AI page headings 141–143 print UT6214001 in error. The same book programme list on page 15 identifies AI as UT6481007; Industrial Design remains UT6214001.':'Full published route text including continuation and shared cells. Source edition is stated in the title, not inferred as a current offer.');
    let general=null,gs=s,gpages='18';
    if(provider==='UTM'){
     general={STPM:uGeneral[2][0],MATRICULATION:uGeneral[2][1],FOUNDATION:uGeneral[2][1],STAM:uGeneral[2][2],DIPLOMA:uGeneral[6][0]}[route];
     if(route==='OTHER'){
      const parts=[];if(selected.some(r=>/DVM|VOKASIONAL|DKM|DLKM/i.test(r.label)))parts.push('TVET sahaja:\n'+uGeneral[6][1]);
      if(selected.some(r=>/LEVEL|IBD|AUSMAT|SETARAF/i.test(r.label)))parts.push('Kelayakan setaraf (bukan APEL):\n'+uOther[0]);
      if(parts.length){general=parts.join('\n\nATAU — ikut laluan berkenaan:\n\n');gpages='18–19';}
     }
     if(general&&/Pendidikan/i.test(p.name)){general+='\n\nSyarat tambahan bagi permohonan pendidikan untuk perkhidmatan KPM (bukan jaminan lantikan):\n'+uOther[1];gpages='18–19';}
    }else if(pamphlet.routes[route]){general=pamphlet.general+'\n\n'+pamphlet.routes[route]+(/Pendidikan|UA614/.test(p.name+' '+code)?'\n\n'+pamphlet.education:'');gs=pamphletSource;gpages=pamphlet.pages;}
    if(general)addReq(o,route,'GENERAL',general,gs,gpages,gs===pamphletSource?'Indexed official pamphlet extraction; hash identifies the preserved text snapshot, not original PDF bytes.':'Apply the general conditions together with this programme route’s specific conditions.');
   }
  }
 }
 // Official UPSI campus listing places faculties at these campuses. This is a
 // faculty/programme location reference, not an allocation for a future intake.
 const campusSource=await src('upsi-campus');
 for(const p of ps.filter(p=>p.provider.code==='UPSI')){
  const faculty=p.id===529?'Fakulti Bahasa & Komunikasi':p.catalogueMetadata?.sourceIdentity?.split('#')[1]?.split('/')[0];if(!faculty)continue;
  const azlan=/Pembangunan Manusia|Pengurusan dan Ekonomi|Sains (?:&|dan) Matematik|Sains Sukan/i.test(faculty);
  const jalil=/Bahasa|Komputeran|Muzik|Teknikal|Industri Kreatif|Sains Kemanusiaan/i.test(faculty);
  assert.ok(azlan||jalil,`Unmapped faculty ${faculty}`);
  for(const o of offers(p))addFact(o,'campus',azlan?'Kampus Sultan Azlan Shah, Proton City':'Kampus Sultan Abdul Jalil Shah, Tanjung Malim',campusSource,`${faculty}: programme’s official faculty identity matched to the university campus listing. Faculty teaching-campus reference; future intake allocation is not inferred.`);
 }
 for(const [id,name,sem]of pamphlet.diplomas){const p=pById(id);assert.equal(p.provider.code,'UPSI');assert.ok(/DIPLOMA/i.test(p.level));for(const o of offers(p))addFact(o,'duration',sem===7?'2.5 years / 7 semesters':'2 years / 6 semesters',pamphletSource,`Pamplet 2026 programme duration row: ${name}, ${sem} semesters. Indexed extraction snapshot; not a binary PDF hash.`);}
 for(const item of indexed.filter(s=>s.key.startsWith('uitm-'))){const s=await indexSource(item),p=ps.find(p=>p.provider.code==='UiTM'&&p.officialCode===item.code);assert.ok(p,item.code);for(const o of offers(p)){addFact(o,'duration',item.duration,s,item.note);addReq(o,'SPM','GENERAL',item.general,s,item.pages,item.note);for(const r of item.requirements)addReq(o,r.route,'PROGRAMME_SPECIFIC',r.text,s,item.pages,item.note+' Hash identifies the indexed extraction snapshot, not original source bytes.');}}
 for(const [id,key,duration]of [[332,'uthm-iot-brochure','3.5 years'],[341,'programme-341','4 years'],[361,'uthm-software','3.5 years'],[350,'programme-350','7 semesters (2026/2027 handbook); programme webpage: 4 years']]){const s=await src(key);for(const o of offers(pById(id)))addFact(o,'duration',duration,s,id===350?'The 2026/2027 official handbook (UB6521005, PDF pp. 82,101,113,134) states 7 semesters, while the official programme webpage states 4 years. Both are retained explicitly; no false conversion.':'Duration explicitly stated on this programme-specific official source.');}
 // Pin the secondary evidence behind the UTHM duration discrepancy as well.
 await source('tmp/pdfs/uthm-book-2026.pdf','https://ppa.uthm.edu.my/images/UPKP/2026/BUKU%20-%20Syarat%20Kemasukan%20Penuh%20V3_.pdf','UTHM 2026/2027 entry requirements handbook');
 for(const id of [527,528]){
  const p=pById(id),s=await src('programme-'+id),dom=load(await fs.readFile(s.file,'utf8'));
  const faq=dom('.et_pb_toggle').filter((i,e)=>/entry requirement/i.test(dom(e).find('h5').text())).find('.et_pb_toggle_content').text().trim();assert.ok(faq.length>500);
  for(const o of offers(p)){
   addFact(o,'campus','UTM Johor Bahru',s,'Programme-specific campus FAQ explicitly identifies UTM Johor Bahru.');
   if(id===527)addFact(o,'duration',o.studyMode==='Part-time'?'Varies with academic load per semester (part-time)':'4 years / 8 semesters',s,'Duration FAQ explicitly distinguishes full-time and variable part-time study.');
   else if(o.studyMode==='Full-time')addFact(o,'duration','4 years / 8 semesters (2U2H)',s,'Duration FAQ: two years at home and two years at university. No fixed part-time duration inferred.');
   if(id===527){
    const general=faq.split('General University Requirements')[1].split('Applicants must also meet')[0].trim();
    const specific=faq.split('Programme-Specific Requirements')[2]?.split('Accreditation of Prior Experiential Learning')[0]?.trim()||faq.slice(faq.lastIndexOf('Programme-Specific Requirements')+'Programme-Specific Requirements'.length).split('Accreditation of Prior Experiential Learning')[0].trim();
    assert.ok(specific.includes('Mathematics')&&specific.includes('remedial'));
    const routes={STPM:'STPM: minimum CGPA 2.00 AND Grade C General Studies AND Grade C in two other subjects.',MATRICULATION:'Matriculation: minimum CGPA 2.00.',FOUNDATION:'Foundation: minimum CGPA 2.00.',STAM:'STAM: minimum Jayyid.',DIPLOMA:'Diploma recognised by the Malaysian Government and approved by the University Senate.'};
    for(const [route,entry]of Object.entries(routes)){addReq(o,route,'GENERAL',general+'\n\n'+entry,s,'Entry requirements FAQ');addReq(o,route,'PROGRAMME_SPECIFIC',specific,s,'Entry requirements FAQ');}
    addReq(o,'OTHER','PROGRAMME_SPECIFIC','ALTERNATIVE ROUTES (not cumulative):\nTVET DKM/DLKM/DVM recognised by the Government and Senate; OR recognised A-Level/IB/AUSMAT/equivalent. For these formal routes: '+general+'\n'+specific+'\n\nOR APEL(A): relevant working experience without formal academic qualifications, subject to MOHE, MQA and University Senate approval.',s,'Entry requirements FAQ');
   }else{
    const common='SPM: credit in Bahasa Melayu/Bahasa Malaysia (including July paper) AND minimum MUET Band 2.';
    const routes={STPM:'Grade C (NGMP 2.00) in General Studies AND Grade C in two other subjects.',MATRICULATION:'MOE Matriculation: CGPA at least 2.00.',FOUNDATION:'UA/US Foundation or equivalent: CGPA at least 2.00.',DIPLOMA:'Diploma/equivalent recognised by the Government and approved by the University Senate.',STAM:'The FAQ states Jayyid, whereas the main entry section states Jayyid Jiddan. These conflicting official statements require clarification from UTM; no eligibility decision is made.'};
    for(const [route,entry]of Object.entries(routes)){addReq(o,route,'GENERAL',common,s,'Entry requirements FAQ');addReq(o,route,'PROGRAMME_SPECIFIC',entry,s,'Entry requirements FAQ / main entry section');}
   }
  }
 }
 const foundation=await src('utm-foundation');for(const c of ['UTM Johor Bahru','UTM Kuala Lumpur'])newCampus(pById(398),c,'Full-time',foundation,'Foundation FAQ explicitly identifies both teaching campuses.','1 year / 2 semesters');
 const offshore=await src('upsi-offshore-english');newCampus(pById(260),'The Ship Campus, Batu Kawan, Penang',null,offshore,'Official FBK offshore Diploma in English programme: The Ship Campus, two years / six semesters. No part-time classification inferred.','2 years / 6 semesters');
 const pt=await src('utm-diploma-pt-brochure');
 for(const id of [386,393,392,385,389,396,390,384,391,383]){
  const p=pById(id);let specific;
  if([386,393,392].includes(id))specific='3 kepujian termasuk Matematik DAN 1 mata pelajaran Sains Tulen/Sains Gunaan/Teknikal; DAN lulus Bahasa Inggeris. Tidak rabun warna atau mempunyai ketidakupayaan yang menyukarkan kerja amali. Nota rasmi: calon yang lulus Matematik tetapi tidak mendapat kepujian perlu mengikuti program bridging.';
  else if([385,384,390].includes(id))specific='3 kepujian termasuk Bahasa Melayu, Matematik DAN 1 mata pelajaran lain; DAN lulus Bahasa Inggeris.'+(id===385?' Calon yang lulus Matematik SPM tanpa sijil berkaitan perlu mengambil Matematik Pengukuhan.':id===384?' Tidak rabun warna atau mempunyai ketidakupayaan fizikal yang menyukarkan kerja amali.':'');
  else if(id===391)specific='5 kepujian termasuk Bahasa Melayu DAN 4 mata pelajaran lain.';
  else specific='3 kepujian termasuk Bahasa Melayu DAN 2 mata pelajaran lain; DAN lulus Bahasa Inggeris.'+(id===383?' DAN lulus temu duga dan ujian kecergasan.':'');
  const rs=[req(p,null,'SPM','GENERAL','SPM/setaraf: kepujian Bahasa Melayu DAN lulus Sejarah.',pt,'2'),req(p,null,'SPM','PROGRAMME_SPECIFIC',specific,pt,'2','Part-time diploma brochure. Other qualification routes are mentioned but their complete programme criteria are not stated here.')];
  for(const c of ['UTM Kuala Lumpur','UTM Johor Bahru'])newCampus(p,c,'Part-time',pt,'Part-time brochure programme list and campus fee table explicitly identify Kuala Lumpur and Johor Bahru. This does not identify the full-time teaching location.',null,rs);
 }
 const payload={generatedAt:now,sources,facts,identities,requirements,campusOfferings,mapping,preserved};
 const preview={...payload,manifestHash:hash(payload)};
 await fs.writeFile(root+'/bulk-preview.json',JSON.stringify(preview,null,2));
 console.log(JSON.stringify({manifestHash:preview.manifestHash,facts:facts.length,campus:facts.filter(f=>f.facts.campus).length,duration:facts.filter(f=>f.facts.duration).length,codes:identities.length,requirements:requirements.length,newOfferings:campusOfferings.length,newOfferingRequirements:campusOfferings.reduce((n,o)=>n+o.requirements.length,0),sourceMappedProgrammes:mapping.length,byProvider:Object.fromEntries(['UiTM','UPSI','UTHM','UTM'].map(u=>[u,{facts:facts.filter(f=>f.provider===u).length,requirements:requirements.filter(r=>r.provider===u).length}]))},null,2));
}finally{await db.$disconnect();}
