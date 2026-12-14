import {officialCourseSource} from './courseRoadmapPresentation.js';

export function admissionLabel(review,t){
  return review.status==='PARTIALLY_VERIFIED'?
    t('Syarat disahkan sebahagian sahaja','Requirements only partially verified'):
    t('Syarat belum disahkan','Requirements not yet verified');
}

export function bookNotes(ref,t){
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
