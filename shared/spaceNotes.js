import {officialCourseSource} from './courseRoadmapPresentation.js';

// The IDP portal points local applicants to a separate, session-specific guide.
// Summaries are route examples, not a substitute for its full conditions.
function stpmExample(page,t){
  if(page===24)return t('B− Matematik T dan satu daripada Fizik/Kimia/Biologi; C Matematik dan Fizik SPM.',
    'B− in Mathematics T and one of Physics/Chemistry/Biology; SPM Mathematics and Physics C.');
  if(page===28)return t('Semak pilihan B Matematik T dan Fizik, syarat SPM serta alternatif mengikut program.',
    'Check the Mathematics T and Physics B option, SPM conditions and programme alternatives.');
  if(page===32)return t('B− Matematik T dan Fizik.','Mathematics T and Physics B−.');
  if(page===36)return t('B− Matematik T dan satu daripada Kimia/Fizik/Biologi; B Matematik dan Fizik SPM. Semak juga syarat Kimia.',
    'Mathematics T and one of Chemistry/Physics/Biology at B−; SPM Mathematics and Physics B. Check the Chemistry condition too.');
  if([40,44,45].includes(page))return t('B− Matematik T dan satu daripada Fizik/Kimia/Biologi/ICT; C Matematik dan Matematik Tambahan SPM.',
    'Mathematics T and one of Physics/Chemistry/Biology/ICT at B−; SPM Mathematics and Additional Mathematics C.');
  if([68,72,76,79,82,85].includes(page))return t('Dua subjek B− daripada senarai program; C Matematik SPM.',
    'Two B− subjects from the programme list; SPM Mathematics C.');
  if(page===89)return t('Semak gabungan B daripada senarai dan satu lagi subjek selain Pengajian Am; C Matematik SPM.',
    'Check the B combination from the list and another subject excluding General Studies; SPM Mathematics C.');
  if(page===94)return t('Semak gabungan B yang dibenarkan; C Matematik dan BI SPM.',
    'Check allowed B combinations; SPM Mathematics and English C.');
  if([132,134,136].includes(page))return page===134?
    t('C+ Matematik T dan satu daripada Kimia/Fizik/Biologi.','Mathematics T and one of Chemistry/Physics/Biology at C+.'):
    t('C+ Matematik T dan Fizik.','Mathematics T and Physics C+.');
  return '';
}

export function spaceNotes(ref,t){
  if(!officialCourseSource(ref.url,'UTM'))return [];
  const url=ref.url+'#page=2';
  if(ref.kind==='SPACE_PT_5I')return [
    {url,label:t('UTMSPACE separuh masa · Syarat am sahaja. Sahkan sesi, kampus dan syarat khas; jadual 2023/2024 ialah arkib.',
      'UTMSPACE part-time · General conditions only. Confirm intake, campus and specific conditions; the 2023/2024 tables are archival.')},
    {label:t('BM SPM C atau setara (semak pilihan sebelum tamat pengajian). MUET Band 2.0 dalam empat semester pertama.',
      'SPM BM C or equivalent (check alternatives before graduation). MUET Band 2.0 within the first four semesters.')},
    {label:t('STPM: PNGK 2.00, tiga C termasuk Pengajian Am. Atau Matrikulasi/Asasi: PNGK 2.00. Atau STAM: Jayyid. Atau DVM: PNGK 2.70 dan SVM setara tiga kredit SPM. Semak syarat pengalaman dua tahun mengikut program.',
      'STPM: CGPA 2.00, three Cs including General Studies. Or Matriculation/Foundation: CGPA 2.00. Or STAM: Jayyid. Or DVM: CGPA 2.70 and SVM equivalent to three SPM credits. Check programme-specific two-year work conditions.')},
    {label:t('Atau diploma berkaitan diiktiraf: PNGK 2.00 tertakluk pada program; semak pengalaman melebihi dua tahun jika bawah 2.50. Atau APEL.A Tahap 6 berkaitan. Semak kursus pengukuhan Matematik/Fizik.',
      'Or recognised related diploma: CGPA 2.00 subject to programme; check over two years of experience if below 2.50. Or related APEL.A Level 6. Check Mathematics/Physics bridging.')}
  ];
  const notes=[
    {url,label:t('IDP UTM sepenuh masa · Pemohon tempatan. Sahkan pengambilan, nama program dan kampus. Semak syarat am DAN syarat khas satu laluan.',
      'UTM full-time IDP · Local applicants. Confirm intake, award title and site. Check general AND specific conditions for one route.')},
    {label:t('Am: BM SPM C, Sejarah E mulai 2013 (semak pengecualian TVET), MUET sah Band 1.0. Syarat khas mungkin lebih tinggi.',
      'General: SPM BM C, History E from 2013 (check TVET exception), valid MUET Band 1.0. Specific thresholds may be higher.')},
    {label:t('STPM: PNGK 2.00, C Pengajian Am dan dua lagi C. Atau Matrikulasi/Asasi diiktiraf: PNGK 2.00. Atau STAM: Jayyid. Atau diploma diiktiraf kerajaan dan diluluskan Senat. Semak laluan TVET/setaraf dan ketersediaan setiap pilihan.',
      'STPM: CGPA 2.00, General Studies C and two further Cs. Or recognised Matriculation/Foundation: CGPA 2.00. Or STAM: Jayyid. Or government-recognised, Senate-approved diploma. Check TVET/equivalents and which routes apply.')}
  ];
  if(!officialCourseSource(ref.guide,'UTM'))return notes;
  const {STPM,DIPLOMA=[]}=ref.links;
  const page=STPM[0],link=n=>ref.guide+'#page='+n;
  const minimum=ref.cgpa?t('PNGK ','CGPA ')+ref.cgpa+' · ':'';
  notes.push({url:link(page),label:ref.code+' · '+t('Rujukan khas 2026/2027 melalui portal IDP, bukan pengesahan sesi ini. STPM atau Matrikulasi/Asasi: ',
    '2026/2027 specific guide linked by IDP, not confirmation of this intake. STPM or Matriculation/Foundation: ')+minimum+'MUET '+ref.muet+' · PDF '+STPM.join(', ')},
    {label:t('Contoh STPM sahaja: ','STPM example only: ')+stpmExample(page,t)+' '+t('Rujuk lajur lain untuk Matrikulasi/Asasi dan semak semua nota.',
      'Use the separate Matriculation/Foundation column and check all notes.')});
  if(DIPLOMA.length)notes.push({url:link(DIPLOMA[0]),label:t('Atau diploma/setaraf: semak bidang, PNGK, MUET dan syarat tambahan · PDF ',
    'Or diploma/equivalent: check discipline, CGPA, MUET and additional conditions · PDF ')+DIPLOMA.join(', ')});
  else if(ref.diplomaRestrictionPage)notes.push({url:link(ref.diplomaRestrictionPage),
    label:t('Buku 2026/2027 menyatakan Kejuruteraan Nuklear tidak dibuka kepada lepasan diploma/setaraf. Semak dengan IDP.',
      'The 2026/2027 guide excludes diploma/equivalent entry to Nuclear Engineering. Confirm with IDP.')});
  else notes.push({label:t('Jangan andaikan laluan diploma tersedia.','Do not assume a diploma route is available.')});
  return notes;
}
