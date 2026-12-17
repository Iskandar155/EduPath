import {officialCourseSource,sourceBackedRequirements} from './courseRoadmapPresentation.js';
import {spaceNotes} from './spaceNotes.js';

// An exact database ID and an official domain cannot resolve a conflicting
// award code. Keep the saved warning/guide, not disputed admission clauses.
// Older snapshots without a review still use their own source-backed rows.
export function admissionRecords(offering,provider,officialCode){
  const review=offering.planning?.admission??offering.admission;
  return review?.status==='NOT_VERIFIED'?[]:sourceBackedRequirements(offering,provider,officialCode);
}

export function admissionLabel(review,t){
  return review.status==='PARTIALLY_VERIFIED'?
    t('Syarat disahkan sebahagian sahaja','Requirements only partially verified'):
    t('Syarat belum disahkan','Requirements not yet verified');
}

function guideNotes(ref,t){
  const {url,kind,code,links}=ref;
  const pdf=(n,label)=>({url:url+'#page='+n,label:label+' · PDF '+n});
  if(!officialCourseSource(url,ref.provider))return [];
  if(kind==='UITM_AC120')return [pdf(1,t('AC120 · PDF Januari 2026: syarat Matematik berbeza daripada rekod fakulti. Sahkan dengan UiTM; jangan gabungkan kedua-duanya.',
    'AC120 · January 2026 PDF: Mathematics conditions differ from the faculty record. Check with UiTM; do not combine them.')),
    {label:t('SPM: tiga kredit termasuk BM, lulus Sejarah mulai 2013. Khas PDF: kredit Matematik atau Matematik Tambahan, BI minimum B. Semak kumpulan pemohon.',
      'SPM: three credits including BM, History pass from 2013. PDF specifics: Mathematics or Additional Mathematics credit, English B or above. Check applicant groups.')},
    {label:t('Atau sijil perakaunan yang diiktiraf: HPNG 3.50, empat kredit SPM termasuk BI minimum B dan Matematik atau Matematik Tambahan. Semak nota dalam PDF.',
      'Or recognised accounting certificate: CGPA 3.50, four SPM credits including English B or above and Mathematics or Additional Mathematics. See the PDF notes.')}];
  if(kind==='UTM_FOUNDATION')return [{url,label:t('Asasi UTM · Laluan SPM tempatan: warganegara Malaysia, lima kredit termasuk BM, lulus Sejarah. Sahkan sesi dan kampus.',
    'UTM Foundation · Local SPM route: Malaysian citizen, five credits including BM, History pass. Check intake and campus.')},
    {label:t('Sains Fizikal: kredit Matematik, Kimia, Fizik dan Matematik Tambahan. Sains Hayat: Matematik, Kimia/Fizik, Biologi dan Matematik Tambahan. Sains Sosial: empat kredit termasuk Matematik dan BI. Semak alternatif O-Level secara berasingan.',
      'Physical Science: credits in Mathematics, Chemistry, Physics and Additional Mathematics. Life Science: Mathematics, Chemistry/Physics, Biology and Additional Mathematics. Social Science: four credits including Mathematics and English. Check O-Level alternatives separately.')}];
  if(kind==='UTHM_IOT')return [{url,label:t('Risalah IoT mengesahkan program, bukan syarat kemasukan. Sahkan laluan dengan FKEE.',
    'The IoT brochure documents the programme, not its entry requirements. Confirm routes with FKEE.')}];
  if(kind==='UTHM_FSKTM')return [{url,label:t('Rujukan FSKTM UB6481002/BIP · Tajuk sepadan, tetapi kod rekod dan sesi belum disahkan. Semak semua syarat am dan khas.',
    'FSKTM UB6481002/BIP reference · Title matches but catalogue code and intake are unconfirmed. Check all general and specific conditions.')},
    {label:t('STPM: kredit BM dan lulus Sejarah (SPM mulai 2013), C dalam Pengajian Am dan dua subjek lain. Sains: C dalam Matematik T serta satu daripada Fizik, Kimia, Biologi atau ICT. Sastera: syarat SPM tambahan.',
      'STPM: BM credit, History pass (SPM from 2013), C in General Studies and two more subjects. Science: C in Mathematics T and one of Physics, Chemistry, Biology or ICT. Arts: additional SPM conditions.')},
    {label:t('Atau Matrikulasi/Asasi PNGK 2.00; atau STAM Jayyid dalam dua subjek. Semak pilihan Matematik Tambahan atau gabungan Matematik dan sains di SPM.',
      'Or Matriculation/Foundation CGPA 2.00; or STAM Jayyid in two subjects. Check the SPM Additional Mathematics or Mathematics plus science combinations.')},
    {label:t('Atau Diploma Pengkomputeran diiktiraf PNGK 2.50. Semak pengecualian, penilaian dalaman, MUET Band 2, syarat amali serta nota pengukuhan Matematik mengikut laluan.',
      'Or recognised Computing diploma CGPA 2.50. Check exceptions, internal assessment, MUET Band 2, practical conditions and mathematics reinforcement notes for your route.')}];
  if(kind==='UTM_CONFLICT')return [
    pdf(15,t('Senarai UTM: UT6481007.','UTM listing: UT6481007.')),
    pdf(141,t('Kod bercanggah: UT6214001 pada halaman syarat AI. Sahkan dengan UTM sebelum menggunakan rekod ini.',
      'Conflicting code: UT6214001 on the AI requirements page. Check with UTM before using these conditions.'))];
  if(kind==='SPACE_BBA')return [{url,label:t('FAQ 3 UTMSPACE · Pemohon tempatan. Sahkan sesi dan mod. Semak syarat am serta satu laluan.',
    'UTMSPACE FAQ 3 · Malaysian applicants. Check intake and mode. Review general conditions and one route.')},
    {label:t('Khas: Matematik SPM C, lulus Bahasa Inggeris atau setara, MUET Band 2.0. Semak pilihan kursus pemulihan dan syarat APEL secara berasingan.',
      'Programme: SPM Mathematics C, English pass or equivalent, MUET Band 2.0. Check remedial options and separate APEL conditions.')}];
  if(kind==='KPM_GUIDE'){
    const n=links.SPM[0];
    const details={
      2:t('Sains: bandingkan syarat dua atau empat semester secara berasingan.','Science: compare two- and four-semester requirements separately.'),
      3:t('Sains Komputer: semak lima subjek gred C, lulus Sejarah dan satu lagi C daripada pilihan.','Computer Science: check five C subjects, History pass and one more C from the options.'),
      4:t('Kejuruteraan: Matematik B, Fizik C. Semak juga subjek wajib dan pilihan lain.','Engineering: Mathematics B, Physics C. Check remaining compulsory and elective subjects.'),
      5:t('Perakaunan Profesional: selain gred, lulus ujian aptitud dan temu duga.','Professional Accounting: pass the aptitude test and interview in addition to grade conditions.'),
      6:t('Perakaunan: C dalam BM, BI, Matematik dan tiga pilihan tersenarai; lulus Sejarah.','Accounting: C in BM, English, Mathematics and three listed options; pass History.')
    };
    return [pdf(n,t('Risalah KPM 2025, bukan pengesahan sesi semasa. ','KPM 2025 brochure, not current intake confirmation. ')+details[n])];
  }
  if(kind==='UPSI_LOCAL')return [pdf(links.STPM[0],code+t(' · Salinan FKMT 2026. Pautan tidak lagi memberikan PDF semasa semakan. Sahkan tajuk, sesi dan syarat am.',
    ' · Archived FKMT 2026. The link did not return a PDF when checked. Confirm title, intake and general conditions.')),
    {label:t('Semak lajur laluan anda. Temu duga dan MUET minimum Band ','Check your pathway column. Interview and minimum MUET Band ')+(code==='UA6481001'?'2.5':'3.0')}];
  const notes=[];
  if(kind==='UTHM_LOCAL'){
    notes.push(pdf(15,t('Am STPM: kredit BM, lulus Sejarah (SPM mulai 2013), C dalam Pengajian Am dan dua lagi subjek, MUET Band 2.0 yang sah. Semak pilihan setara.',
      'General STPM: BM credit, History pass (SPM from 2013), C in General Studies and two further subjects, valid MUET Band 2.0. Check equivalents.')));
    if(code==='UB6526001')notes.push({label:t('Contoh STPM Sains: C dalam Matematik (T) dan Fizik. Semak juga alternatif serta syarat seterusnya.',
      'STPM Science example: C in Mathematics (T) and Physics. Check alternatives and continued conditions too.')});
  }else if(kind==='UTM_LOCAL'){
    notes.push(pdf(18,t('Syarat am UTM 2026/2027, hlm. 18–19.','UTM general conditions 2026/2027, pp. 18–19.')));
    if(code==='UT6341002')notes.push({label:t('STPM atau Matrikulasi/Asasi: PNGK 2.75, dua B- daripada senarai laluan, Matematik SPM C dan MUET Band 2.0. Semak tempoh sah.',
      'STPM or Matriculation/Foundation: CGPA 2.75, two B- from the route list, SPM Mathematics C and MUET Band 2.0. Check validity.')});
    if(['UT6526001','UT6526002'].includes(code))notes.push({label:t('STPM atau Matrikulasi/Asasi: PNGK 3.00, dua B- daripada senarai laluan, Matematik SPM C dan MUET Band 2.0. Semak tempoh sah.',
      'STPM or Matriculation/Foundation: CGPA 3.00, two B- from the route list, SPM Mathematics C and MUET Band 2.0. Check validity.')});
    if(code==='UT6344001')notes.push({label:t('STPM atau Matrikulasi/Asasi: PNGK 2.80. Semak kombinasi B mengikut laluan, C dalam Matematik dan BI SPM, MUET Band 3.0 serta tempoh sah.',
      'STPM or Matriculation/Foundation: CGPA 2.80. Check the route-specific B combination, C in SPM Mathematics and English, MUET Band 3.0 and validity.')});
  }else return [];
  notes.unshift({label:ref.provider+' '+code+t(' · Syarat am dan khas bagi satu laluan. Semak halaman sambungan, sesi, kampus dan mod.',
    ' · General and specific conditions for one route. Check continuation pages, intake, campus and mode.')});
  const labels={MATRICULATION:t('Matrikulasi','Matriculation'),FOUNDATION:t('Asasi','Foundation'),OTHER:t('Lain-lain','Other'),DIPLOMA:'Diploma'};
  const groups=new Map();
  for(const [route,pages] of Object.entries(links)){
    const key=pages.join(', ');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(labels[route]||route);
  }
  for(const [pages,routes] of groups)notes.push(pdf(parseInt(pages),routes.join(' / ')+
    (pages.includes(',')?' ('+pages+')':'')));
  return notes;
}

export function bookNotes(ref,t){
  if(['SPACE_PT_5I','SPACE_IDP_5I'].includes(ref?.kind))return spaceNotes(ref,t);
  if(ref?.links&&ref.kind!=='SPACE_DIPLOMA')return guideNotes(ref,t);
  if(['UITM_PDF','UITM_OCTOBER'].includes(ref?.kind)&&officialCourseSource(ref.url,'UiTM')){
    const route={MATRICULATION:t('Matrikulasi','Matriculation'),FOUNDATION:t('Asasi','Foundation'),
      OTHER:t('Lain-lain','Other'),DIPLOMA:'Diploma'};
    const notes=[{url:ref.url,label:'UiTM '+ref.code+' · '+ref.checked+' · '+ref.routes.map(r=>route[r]||r).join(' / ')+
      t('. Semak syarat am dan khas bagi satu laluan. Sesi, kampus dan mod belum disahkan.',
        '. Check general and specific conditions for one route. Intake, campus and mode not confirmed.')}];
    if(ref.kind==='UITM_OCTOBER')notes.push(
      {label:t('PDF Oktober 2026, hlm. 1–2: APEL dalam rekod lama tidak disenaraikan. Jangan bergantung pada syarat APEL lama.',
        'October 2026 PDF, pp. 1–2: APEL in the older record is not listed. Do not rely on those older APEL terms.')},
      {label:t('Am: semak kumpulan pemohon, kredit BM, lulus Sejarah (SPM mulai 2013) dan kelayakan dalam PDF. Khas: MUET Band 2 dan keupayaan kerja amali.',
        'General: check applicant groups, BM credit, History pass (SPM from 2013) and qualifications in the PDF. Programme: MUET Band 2 and practical work capability.')},
      {label:t('STPM: PNGK 2.75, B- dalam dua subjek tersenarai selain Pengajian Am. Lulus SPM/setara dan Bahasa Inggeris.',
        'STPM: CGPA 2.75, B- in two listed subjects excluding General Studies. Pass SPM/equivalent and English.')},
      {label:t('Atau Matrikulasi/Asasi: PNGK 2.75, dua B- dan satu C daripada senarai. Lulus SPM/setara dan Bahasa Inggeris. Semak nota Asasi IPTA/IPTS di hlm. 2.',
        'Or Matriculation/Foundation: CGPA 2.75, two B- and one C from the list. Pass SPM/equivalent and English. See the IPTA/IPTS Foundation note on p. 2.')},
      {label:t('Atau Diploma UiTM: Kejuruteraan Elektrik 2.50 atau Kejuruteraan/Sains 2.75. Laluan diploma IPT diiktiraf: Kejuruteraan/Sains 3.00 serta lulus SPM/setara dan Bahasa Inggeris.',
        'Or UiTM diploma: Electrical Engineering 2.50 or Engineering/Science 2.75. Recognised institution diploma route: Engineering/Science 3.00 plus SPM/equivalent and English passes.')});
    if(ref.code==='CS110'&&ref.routes.includes('SPM'))notes.push(
      {label:t('Am SPM: tiga kredit termasuk BM, lulus Sejarah mulai 2013. Semak kumpulan pemohon dalam PDF.',
        'General SPM: three credits including BM, History pass from 2013. Check applicant groups in the PDF.')},
      {label:t('Khas SPM: kredit Matematik dan Bahasa Inggeris, satu subjek daripada senarai dan dua lagi subjek lain. Sijil UiTM ialah laluan berasingan.',
        'SPM programme conditions: credits in Mathematics and English, one listed subject and two other subjects. UiTM certificate is a separate route.')});
    return notes;
  }
  if(ref?.kind&&officialCourseSource(ref.url,'UTM')){
    const url=ref.url;
    if(ref.kind==='ARCHIVE_ONLY')return [{url,label:t('Arkib SPACE 2023/2024 sahaja. Semak syarat separuh masa terkini.',
      'SPACE 2023/2024 archive only. Confirm current part-time requirements.')}];
    if(ref.kind==='IDP_GENERAL')return [
      {url,label:t('UTM IDP · Syarat am tanpa sesi. Syarat khas program dan kampus belum disahkan.',
        'UTM IDP · Undated general conditions only. Programme and campus conditions not verified.')},
      {label:t('Contoh laluan STPM: SPM BM C (termasuk Kertas Julai), Sejarah E mulai 2013; STPM PNGK 2.00 serta C dalam Pengajian Am dan dua lagi subjek. Semak syarat MUET mengikut tahun peperiksaan dan laluan alternatif.',
        'STPM example: SPM BM C (including July paper), History E from 2013; STPM CGPA 2.00 and C in General Studies plus two other subjects. Check MUET by exam year and alternative routes.')}
    ];
    if(ref.kind!=='SPACE_DIPLOMA')return [];
    const specific=ref.group==='ENGINEERING'?
      t('Tiga kredit termasuk Matematik dan satu sains tulen, sains gunaan atau teknikal. Lulus Bahasa Inggeris. Semak syarat penglihatan warna, kerja amali dan nota program pengukuhan.',
        'Three credits including Mathematics and one pure science, applied science or technical subject. Pass English. Check colour vision, practical work and bridging notes.'):
      ref.group==='MANAGEMENT'?t('Tiga kredit termasuk BM dan dua subjek lain. Lulus Bahasa Inggeris.',
        'Three credits including BM and two other subjects. Pass English.'):
      t('Tiga kredit termasuk BM, Matematik dan satu subjek lain. Lulus Bahasa Inggeris.',
        'Three credits including BM, Mathematics and one other subject. Pass English.');
    return [{url,label:t('UTMSPACE · Diploma separuh masa, halaman 2. Sesi dan kampus belum disahkan.',
      'UTMSPACE · Part-time diploma, page 2. Intake and site not confirmed.')},
      {label:t('Am: SPM atau setaraf, kredit BM dan lulus Sejarah. Khas: ',
        'General: SPM or equivalent, BM credit and History pass. Programme: ')+specific},
      ...(ref.group==='COMPUTING'?[{label:t('Semak juga nota pengukuhan Matematik bagi Sains Komputer.',
        'Also check the Mathematics reinforcement note for Computer Science.')}]:[]),
      {label:t('Lihat risalah untuk kelayakan alternatif dan penjelasan syarat.','See brochure for alternative qualifications and clarifications.')}];
  }
  if(!ref||!officialCourseSource(ref.url,'UTHM'))return [];
  const [science,foundation,diploma]=ref.pages;
  const link=(page,label)=>({label:label+' · PDF '+page,url:ref.url+'#page='+page});
  return [
    {label:ref.code+t(' · Buku UTHM 2026. Sesi, kampus dan mod belum dipadankan. Semak syarat am DAN khas bagi satu laluan, termasuk halaman sambungan.',
      ' · UTHM 2026 guide. Intake, campus and mode not confirmed. Check general AND specific conditions for one route, including continuation pages.')},
    link(17,t('Am STPM: kredit BM, lulus Sejarah (SPM mulai 2013); sekurang-kurangnya C dalam Pengajian Am dan dua lagi subjek, MUET sah Band 2.0 atau lebih. Semak pilihan setara.',
      'General STPM: BM credit, History pass (SPM from 2013); C or higher in General Studies and two other subjects, valid MUET Band 2.0 or above. Check equivalents.')),
    link(science,t('Khas STPM Sains: satu pilihan melibatkan Matematik (T) dan Fizik, minimum C. Semak alternatif dan syarat lain.',
      'STPM Science: one option includes Mathematics (T) and Physics, minimum C. Check alternatives and further conditions.')),
    link(foundation,t('Atau: Matrikulasi / Asasi','Or: Matriculation / Foundation')),
    link(diploma,t('Atau: Diploma / setaraf. Semak bidang berkaitan, PNGK dan syarat tambahan.',
      'Or: Diploma / equivalent. Check discipline, CGPA and additional conditions.'))
  ];
}

export function revisionAdvice(plan,t){
  if(!plan.subjects.length)return t('Tiada padanan subjek yang jelas. Semak pilihan dengan guru.',
    'No clear subject link. Review your options with a teacher.');
  const basis=plan.basis==='MODEL_PROFILE'?
    t('Subjek dalam profil kajian','Research profile subjects'):
    t('Subjek dalam rujukan SPM, termasuk alternatif','SPM references, including alternatives');
  const recorded=plan.subjects.filter(s=>s.grade);
  if(!recorded.length)return basis+'. '+t('Tiada gred sepadan. Semak pilihan subjek dengan guru.',
    'No matching grades. Check subject options with your teacher.');
  const grades=recorded.map(s=>s.name+': '+s.grade).join(' · ');
  return basis+' · '+t('Gred Tingkatan 3','Form 3 grades')+' — '+grades+'. '+
    (plan.priorities.length?t('Jika dipilih, beri lebih masa kepada subjek dengan gred relatif lebih rendah: ',
      'If chosen, spend extra practice time on your relatively lower grades: ')+plan.priorities.join(', ')+'.':
      t('Bincang latihan dan pilihan subjek dengan guru.','Discuss practice and subject choices with your teacher.'));
}

export const streamAdvice=t=>t('Bandingkan pakej Tingkatan 4 di sekolah dengan pilihan subjek bagi setiap laluan. Dalam Tingkatan 5, semak semula sasaran SPM mengikut sesi. Gred hari ini bukan keputusan kelayakan.',
  'Compare your school’s Form 4 streams with the subject alternatives for each route. Recheck SPM targets in Form 5 for your intake. Today’s grades do not decide admission.');
