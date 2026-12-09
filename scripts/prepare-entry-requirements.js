// Read-only preparation of manually reviewed source facts. Never writes to MySQL.
// stdout is a review bundle; save/review the manifest before running the importer.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import * as cheerio from 'cheerio';
const db=new PrismaClient(),verifiedAt=new Date().toISOString();
const pins=JSON.parse(await fs.readFile('prisma/data/requirement-source-pins.json','utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const all=(children,label=null)=>({type:'ALL',children,label});
const any=(children,label=null)=>({type:'ANY',children,label});
const grade=(subject,minimum='C',qualification='SPM')=>({type:'GRADE',subject,minimum,qualification});
const count=(subjects,n,minimum='C',qualification='SPM')=>({type:'AT_LEAST',count:n,children:subjects.map(s=>grade(s,minimum,qualification)),label:null});
const manual=text=>({type:'MANUAL',text});
const cgpa=(minimum,qualification)=>({type:'CGPA',minimum,qualification});
const credits=n=>({type:'CREDITS',qualification:'SPM',minimum:'C',count:n});
const subjectCount=(n,minimum,exclude=[])=>({type:'SUBJECT_COUNT',qualification:'SPM',count:n,minimum,exclude});
const cache=new Map();
async function source(url,title,pdf){
  if(cache.has(url))return cache.get(url);
  const localHtml={'https://www.moe.gov.my/index.php/syarat-kemasukan':'tmp/pdfs/form6-source.html','https://space.utm.my/foundation/':'tmp/pdfs/utm-foundation-source.html'}[url];
  const bytes=pdf?await fs.readFile(pdf):localHtml?await fs.readFile(localHtml):Buffer.from(await (await fetch(url,{signal:AbortSignal.timeout(25000)})).arrayBuffer());
  if(pdf&&!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Source is not a PDF: '+pdf);
  const text=pdf?'':cheerio.load(bytes.toString())('body').text().replace(/\s+/g,' ').trim();
  if(!pdf&&text.length<100)throw new Error('Source unavailable: '+url);
  const s={url,title,hash:sha(bytes),text};
  if(pins[url]&&pins[url]!==s.hash)throw new Error('Official source changed since manual review. Recheck the document before preparing verified records: '+url);
  cache.set(url,s);return s;
}
function requirement(o,s,route,rules,{scope='PROGRAMME_SPECIFIC',status='VERIFIED',pages=null,excerpt='Memenuhi Syarat Am Universiti serta KEPERLUAN KHAS PROGRAM',basis=o.academicSession?'EXPLICIT_SESSION':'UNDATED_OFFICIAL_POLICY'}={}) {
  return {offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,requirement:{qualificationRoute:route,scope,verificationStatus:status,sourceUrl:s.url,academicSession:o.academicSession,verifiedAt:status==='VERIFIED'?verifiedAt:null,
    conditions:{officialText:excerpt,sourceTitle:s.title,sourceHash:s.hash,sourcePages:pages,programmeCode:o.programme.officialCode,sessionBasis:basis,completeness:'PARTIAL',rules}}};
}
try {
  const offerings=await db.programmeOffering.findMany({include:{programme:{include:{provider:true}},source:true}}),records=[];
  const utm=await source('https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf','UTM Buku Syarat Kemasukan Sarjana Muda 2026/2027','tmp/pdfs/utm-requirements.pdf');
  const codes={'UT6481006':'40','UT6481002':'44','UT6481003':'45','UT6481004':'45','UT6481005':'45'};
  for(const o of offerings.filter(o=>o.programme.provider?.code==='UTM'&&codes[o.programme.officialCode])){
    for(const route of ['STPM','MATRICULATION','FOUNDATION']){
      const alternatives=route==='STPM'?['Physics','Chemistry','Biology','Information and Communications Technology']:['Physics','Chemistry','Biology','Computer Science','Computing','Programming','Computer Programming','Database','Digital Technology'];
      records.push(requirement(o,utm,route,all([cgpa(2.8,route),grade(route==='STPM'?'Mathematics (T)':'Mathematics','B-',route),count(alternatives,1,'B-',route),grade('Matematik'),grade('Matematik Tambahan'),{type:'MUET',scale:'CEFR',minimum:2},
        manual('Syarat am universiti mesti dipenuhi. MUET bermula Sesi 1 2021, sah lima tahun dari tarikh keputusan. Semak jenis kelayakan Asasi yang diterima pada halaman 18.')]),{pages:codes[o.programme.officialCode]}));
    }
    if(o.programme.officialCode!=='UT6481002')records.push(requirement(o,utm,'DIPLOMA',all([cgpa(3,'DIPLOMA'),grade('Mathematics','B-','DIPLOMA'),{type:'MUET',scale:'CEFR',minimum:2},
      manual('Diploma Sains Komputer, Kejuruteraan Perisian, Teknologi Maklumat, Sistem Maklumat atau Sains dan Teknologi dari UTM/IPT/setaraf. Pengiktirafan bidang perlu disahkan.'),
      manual('Syarat am universiti, tempoh sah MUET lima tahun, transkrip semua semester dan Diploma/surat tamat pengajian melalui UPUOnline; pengecualian kredit ditentukan UTM.')]),{pages:o.programme.officialCode==='UT6481006'?'42':'46'}));
  }
  const foundation=await source('https://space.utm.my/foundation/','UTMSPACE Foundation: Malaysian entry requirements');
  const fo=offerings.find(o=>o.programme.provider?.code==='UTM'&&o.programme.level==='FOUNDATION');
  records.push(requirement(fo,foundation,'SPM',all([credits(5),grade('Bahasa Melayu'),grade('Sejarah','E'),manual('A Malaysian citizen'),
    any([all(['Mathematics','Chemistry','Physics','Additional Mathematics'].map(s=>grade(s)),'Physical Science'),all([grade('Mathematics'),any([grade('Chemistry'),grade('Physics')]),grade('Biology'),grade('Additional Mathematics')],'Life Science'),all([credits(4),grade('Mathematics'),grade('English')],'Social Science')])]),{excerpt:'5 credits including Bahasa Melayu at SPM Level; AND',basis:'UNDATED_OFFICIAL_POLICY'}));
  const uthmAlternatives=['Fizik','Kimia','Biologi','Matematik Tambahan','Sains','Sains Tambahan','Grafik Komunikasi Teknikal','Asas Kelestarian','Pertanian','Sains Rumah Tangga','Reka Cipta','Sains Komputer','Sains Sukan','Pengajian Kejuruteraan Elektrik dan Elektronik','Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Awam','Lukisan Kejuruteraan'];
  for(const o of offerings.filter(o=>o.programme.provider?.code==='UTHM'&&o.programme.level==='DIPLOMA')){
    const s=await source(o.programme.catalogueMetadata.sourceIdentity,'UTHM '+o.programme.name+' — specific entry requirements');
    if(!s.text.includes('Specific Program Requirements')||!s.text.includes('Lepasan SPM'))throw new Error('UTHM requirements changed; manual review required.');
    const name=o.programme.name;
    let rules;
    if(name==='Diploma Teknologi Maklumat')rules=[grade('Matematik'),subjectCount(2,'C',['Matematik','Bahasa Melayu','Sejarah'])];
    else if(name==='Diploma Teknologi Animasi')rules=[subjectCount(3,'C',['Bahasa Melayu','Sejarah']),manual('Lulus temuduga ATAU ujian ATAU sebarang penilaian yang ditentukan oleh pihak universiti.')];
    else if(name==='Diploma Teknologi Kejuruteraan Kimia')rules=[grade('Matematik'),grade('Kimia'),count(uthmAlternatives.filter(s=>s!=='Kimia'),1)];
    else if(name==='Diploma Sains Gunaan')rules=[count(['Matematik','Fizik','Kimia','Biologi','Matematik Tambahan','Sains','Sains Tambahan'],2),subjectCount(3,'C',['Bahasa Melayu','Sejarah'])];
    else rules=[grade('Matematik'),count(uthmAlternatives,2)];
    records.push(requirement(o,s,'SPM',all([...rules,grade('Bahasa Inggeris','E'),manual('Syarat am universiti dan keupayaan menjalankan kerja amali mesti disahkan.'),...(['Diploma Kejuruteraan Elektrik','Diploma Teknologi Animasi'].includes(name)?[manual('Calon TIDAK buta warna; semak syarat keupayaan amali dengan universiti.')]:[])]),{excerpt:'MEMENUHI SYARAT AM DAN SYARAT KHAS UNIVERSITI',basis:'UNDATED_OFFICIAL_POLICY'}));
  }
  const kpm=await source('https://www.moe.gov.my/storage/files/shares/Bahagian%20dan%20Unit/Bahagian%20Matrikulasi/Program%20Matrikulasi%2013022025.pdf','Program Matrikulasi KPM — brochure 13 February 2025','tmp/pdfs/kpm.pdf');
  const options=['Fizik','Kimia','Biologi','Matematik Tambahan','Sains Komputer','Sains','Sains Tambahan','Asas Kelestarian','Pertanian','Sains Rumah Tangga','Reka Cipta','Sains Sukan','Geografi','Prinsip Perakaunan','Ekonomi','Perniagaan','Pengajian Keusahawanan','Tasawwur Islam','Usul Al-Din','Pendidikan Syariah Islamiah','Pendidikan Al-Quran dan Al-Sunnah','Al-Syariah','Pendidikan Seni Visual','Grafik Komunikasi Teknikal','Lukisan Kejuruteraan','Pengajian Kejuruteraan Awam','Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Elektrik dan Elektronik'];
  const rulesByName={
    'Jurusan Sains':any([all([grade('Bahasa Melayu'),grade('Bahasa Inggeris'),grade('Matematik','B'),grade('Kimia'),grade('Matematik Tambahan'),count(['Fizik','Biologi'],1),grade('Sejarah','E')],'Sistem Dua Semester'),all([grade('Bahasa Melayu'),grade('Bahasa Inggeris'),grade('Matematik'),grade('Kimia','E'),grade('Matematik Tambahan','E'),count(['Fizik','Biologi','Sains Komputer'],1,'E'),grade('Sejarah','E')],'Sistem Empat Semester')]),
    'Jurusan Sains Komputer':all([grade('Bahasa Melayu'),grade('Bahasa Inggeris'),grade('Matematik'),grade('Matematik Tambahan'),grade('Sains Komputer'),grade('Sejarah','E'),count(['Fizik','Kimia','Biologi','Sains','Sains Tambahan','Teknologi Kejuruteraan','Asas Kelestarian','Pertanian','Reka Cipta','Sains Sukan','Perniagaan','Prinsip Perakaunan','Grafik Komunikasi Teknikal','Tasawwur Islam','Pendidikan Syariah Islamiah','Lukisan Kejuruteraan','Ekonomi','Pengajian Kejuruteraan Awam','Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Elektrik dan Elektronik'],1)]),
    'Jurusan Kejuruteraan':all([grade('Bahasa Melayu'),grade('Bahasa Inggeris'),grade('Matematik','B'),grade('Fizik'),grade('Matematik Tambahan'),grade('Kimia','E'),grade('Sejarah','E'),count(['Biologi','Kimia','Asas Kelestarian','Pertanian','Sains Rumah Tangga','Reka Cipta','Sains Komputer','Sains Sukan','Lukisan Kejuruteraan','Geografi','Grafik Komunikasi Teknikal','Pendidikan Seni Visual','Pendidikan Syariah Islamiah','Pendidikan Al-Quran dan Al-Sunnah','Prinsip Perakaunan','Ekonomi','Pengajian Keusahawanan','Perniagaan','Pengajian Kejuruteraan Awam','Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Elektrik dan Elektronik'],1)]),
    'Jurusan Perakaunan Profesional':all([grade('Bahasa Melayu'),grade('Bahasa Inggeris','A-'),grade('Matematik','A'),grade('Matematik Tambahan'),grade('Sejarah','E'),count(options,3,'A'),manual('LULUS ujian aptitud dan temuduga yang dilaksanakan oleh Bahagian Matrikulasi')]),
    'Jurusan Perakaunan':all([grade('Bahasa Melayu'),grade('Bahasa Inggeris'),grade('Matematik'),grade('Sejarah','E'),count([...options,'Lukisan','Rekabentuk Kraf','Reka Bentuk Industri','Reka Bentuk Grafik','Multimedia Kreatif','Hifz Al-Quran','Maharat Al-Quran'],3)])
  };
  for(const o of offerings.filter(o=>o.programme.provider?.code==='KPM'&&o.programme.level==='MATRICULATION'))records.push(requirement(o,kpm,'SPM',rulesByName[o.programme.name],{status:'PENDING_VERIFICATION',pages:String(Object.keys(rulesByName).indexOf(o.programme.name)+2),basis:'HISTORICAL_SOURCE',excerpt:'Syarat Minimum'}));
  // Web research returned the official page, but local download timed out.
  // Keep this reviewed excerpt pending, without pretending to have a file hash.
  const law={url:'https://asasi.uitm.edu.my/index.php/about-us/law-foundation',title:'UiTM Pusat Asasi: Law Foundation (PI005)',hash:null};
  const lo=offerings.find(o=>o.programme.provider?.code==='UiTM'&&o.programme.officialCode==='PI005');
  records.push(requirement(lo,law,'SPM',all([grade('Bahasa Inggeris','A-'),any([grade('Matematik'),grade('Matematik Tambahan')]),subjectCount(3,'A-',['Matematik','Matematik Tambahan','Bahasa Inggeris']),manual('Malaysian citizen with Bumiputera status. Resolve differing exclusions in general/programme wording with UiTM; current intake verification pending.')]),{status:'PENDING_VERIFICATION',basis:'UNDATED_OFFICIAL_POLICY',excerpt:'Be Malaysian citizen with Bumiputera status.'}));
  const form6=await source('https://www.moe.gov.my/index.php/syarat-kemasukan','KPM Syarat Kemasukan ke Tingkatan 6');
  const form6Programmes={version:1,records:['STEM','Sains Sosial'].map(field=>({provider:'KPM',sourceIdentity:'kpm-form6/'+field,nameBm:'Tingkatan 6 (Bidang '+field+')',nameEn:null,officialCode:null,level:'STPM',faculty:null,fieldOfStudy:'Pending classification',categories:[],categoryEvidence:null,duration:null,careers:[],academicSession:null,intake:null,campus:null,studyMode:null,managingUnit:'KPM Tingkatan 6',applicationRoute:null,verificationStatus:'PENDING_VERIFICATION',source:{url:form6.url,title:form6.title,retrievedAt:verifiedAt,contentHash:form6.hash,scope:'Official Form 6 entry policy, session unspecified',evidence:'Bidang '+field+' named in the KPM Form 6 entry requirements. Subject packages depend on centre; no campus/session inferred.'},requirements:[]}))};
  const stpm=offerings.filter(o=>o.programme.provider?.code==='KPM'&&o.programme.level==='STPM');
  for(const o of stpm){
    const stem=o.programme.name.includes('STEM');
    records.push(requirement(o,form6,'SPM',all([grade('Bahasa Melayu'),manual('Lulus SPM. Berumur 17 hingga 20 tahun pada 1 Januari tahun semasa. Murid berkeperluan khas mempunyai syarat berbeza; rujuk sumber rasmi.')]),{scope:'GENERAL',excerpt:'Lulus SPM dengan mendapat sekurang-kurangnya kepujian bagi mata pelajaran Bahasa Melayu.'}));
    records.push(requirement(o,form6,'SPM',all([credits(3),manual(stem?'Tiga kepujian dengan jumlah mata gred tidak melebihi 18 unit bagi tiga mata pelajaran dalam kumpulan yang ditetapkan. Kumpulan subjek dan unit mesti disahkan oleh KPM/pusat.':'Sekolah Menengah Harian: tiga kepujian dan jumlah mata gred maksimum 12 unit bagi kumpulan ditetapkan. Sekolah agama dan murid berkeperluan khas mempunyai syarat berbeza; rujuk sumber.')]),{excerpt:stem?'Bidang STEM':'Bidang Sains Sosial'}));
    const mpm=await source('https://mpmweb.mpm.edu.my/images/dokumen/calon-peperiksaan/stpm/Peraturan_dan_skema/Peraturan_dan_Skema_STPM_2026_FINAL_752026.pdf','MPM Peraturan dan Skema STPM mulai 2026','tmp/pdfs/mpm-stpm-2026.pdf');
    records.push(requirement(o,mpm,'SPM',manual('Pakej subjek bergantung pada pusat. Subjek luar pakej dengan kertas alternatif bertulis memerlukan kebenaran MPM; jika tidak tersedia, calon perlu urus perpindahan pusat. Ini bukan syarat masuk ijazah.'),{scope:'SUBJECT_SELECTION',pages:'25, sections 25.4–25.5',excerpt:'Sekolah tidak dibenarkan meneruskan tawaran peperiksaan kertas alternatif bertulis ini sehingga mendapat kelulusan MPM.'}));
  }
  const bundle={form6Programmes,requirements:{version:1,records},coverage:{offeringsAudited:offerings.length,programmesAudited:new Set(offerings.map(o=>o.programmeId)).size,requirementsPrepared:records.length,verified:records.filter(r=>r.requirement.verificationStatus==='VERIFIED').length,pending:records.filter(r=>r.requirement.verificationStatus!=='VERIFIED').length,withoutPreparedRequirements:offerings.filter(o=>!records.some(r=>r.offeringId===o.id)).map(o=>({offeringId:o.id,provider:o.programme.provider?.code,name:o.programme.name,source:o.source.url})),limitations:['UPSI brochure download returned HTML rather than PDF; no requirements imported from it.','UiTM PI005 page has no session and contains differing subject exclusions; pending clarification.','KPM 2025 brochure does not verify 2026/2027 intake rules.','UTM computing reviewed only: 5 programmes; all remaining programme-specific rules still require review.','All prepared rows are partial, not a complete admission decision.']}};
  const section=process.argv.find(a=>a.startsWith('--section='))?.slice(10);
  const offset=Number(process.argv.find(a=>a.startsWith('--offset='))?.slice(9)||0);
  const output=section==='records'?records.slice(offset,offset+10):section?bundle[section]:bundle;
  console.log(JSON.stringify(output));
}finally{await db.$disconnect();}
