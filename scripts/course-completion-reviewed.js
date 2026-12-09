// Reviewed source facts, not training data or invented admissions rules.
// UTM PDF pages 5-9,11-20 and UPSI FKMT pages 2-4 were visually reviewed.
export const all=(...children)=>({type:'ALL',children});
export const any=(...children)=>({type:'ANY',children});
export const manual=text=>({type:'MANUAL',text});
export const grade=(subject,minimum='C',qualification='SPM')=>({type:'GRADE',qualification,subject,minimum});
export const credits=count=>({type:'CREDITS',qualification:'SPM',count,minimum:'C'});
const english=()=>grade('Bahasa Inggeris','E');
const other=text=>manual(text);
const practical=()=>manual('Sumber menetapkan keupayaan melaksanakan kerja amali dan menyenaraikan ketidakupayaan yang boleh menyukarkannya. Semak penilaian keupayaan dan sokongan dengan universiti; EduPath tidak membuat penilaian perubatan.');
const engineering=()=>all(any(
 all(grade('Matematik'),manual('Satu kepujian (C) dalam mata pelajaran Sains Tulen / Sains Gunaan / Teknikal.')),
 all(grade('Matematik','E'),manual('Dua kepujian (C) dalam mata pelajaran Sains Tulen / Sains Gunaan / Teknikal. Jika Matematik hanya lulus, wajib mengambil dan lulus Matematik Pengukuhan.'))
),english(),practical());
const mathsOther=()=>all(grade('Matematik'),other('Satu lagi mata pelajaran minimum C, berasingan daripada Matematik.'),english());
// Explicit printed durations; no semester/year conversion or part-time copying.
export const utmDiplomas=[
 ['Civil Engineering',5,'2.5 years',engineering()],
 ['Electrical Engineering',6,'2.5 years',engineering()],
 ['Electronic Engineering',7,'2.5 years',engineering()],
 ['Mechanical Engineering',8,'2.5 years',engineering()],
 ['Chemical Engineering',9,'2.5 years',engineering()],
 ['Computer Science',11,'2.5 years',all(mathsOther(),manual('Nota sumber: calon yang hanya lulus Matematik tanpa sijil berkaitan perlu mengambil dan lulus Matematik Pengukuhan. Matematik setara dalam sijil berkaitan boleh dipertimbangkan oleh universiti. Keutamaan boleh diberikan bagi kepujian subjek pengkomputeran. Semakan manual diperlukan untuk pengecualian ini.'))],
 ['Technology Management',12,'2 years',all(other('Dua mata pelajaran minimum C yang belum dikira bagi kepujian syarat am.'),english())],
 ['Accounting',13,'2 years',mathsOther()],
 ['Islamic Studies Education',14,'3 years',all(other('Empat mata pelajaran minimum C; baca bersama syarat am lima kepujian termasuk Bahasa Melayu.'),manual('Jika tidak mendapat kepujian Bahasa Arab atau tidak mengambilnya di SPM, wajib mengambil dan lulus Pengukuhan Bahasa Arab.'))],
 ['Sport and Fitness',15,'2.5 years',all(credits(3),grade('Bahasa Melayu'),english(),manual('Lulus temu duga dan ujian kecergasan. Pengecualian ujian kecergasan boleh diberi kepada wakil negara/negeri/persatuan/kelab peringkat kebangsaan, tertakluk kelulusan universiti.'))],
 ['Architecture',16,'2.5 years',all(other('Minimum C dalam dua mata pelajaran.'),english(),manual('Lulus ujian dan temu duga universiti.'))],
 ['Urban and Regional Planning',17,'2.5 years',all(other('Dua mata pelajaran minimum C yang belum dikira bagi kepujian syarat am.'),english())],
 ['Land Surveying',18,'3 years',all(mathsOther(),manual('Tidak rabun warna dan tiada ketidakupayaan fizikal yang menyukarkan kerja amali; penilaian oleh universiti.'))],
 ['Quantity Surveying',19,'2.5 years',mathsOther()],
 ['Property Management',20,'2.5 years',all(other('Dua mata pelajaran minimum C yang belum dikira bagi kepujian syarat am.'),english())]
].map(([suffix,page,duration,rules])=>({name:'Diploma in '+suffix,page,duration,rules,
 general:all(...(suffix==='Islamic Studies Education'?[credits(5)]:['Technology Management','Accounting'].includes(suffix)?[credits(3)]:[]),grade('Bahasa Melayu'),grade('Sejarah','E'))}));

export const uitmCS110={
 duration:'2.5 years / 5 semesters',
 general:all(credits(3),grade('Bahasa Melayu'),grade('Sejarah','E'),manual('Terbuka kepada keturunan Melayu, Anak Negeri Sabah, Anak Negeri Sarawak dan Orang Asli sahaja. Syarat lulus Sejarah terpakai mulai SPM 2013.')),
 specific:all(grade('Matematik'),grade('Bahasa Inggeris'),any(...[
 'Matematik Tambahan','Fizik','Kimia','Biologi','Sains Tambahan','Sains','Fundamentals of Programming','Programming & Development Tools','Information and Communication Technology','Sains Komputer','Grafik Komunikasi Teknikal','Reka Cipta','Pengajian Kejuruteraan Awam','Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Elektrik dan Elektronik','Lukisan Kejuruteraan','Rekabentuk Grafik','Produksi Multimedia'
 ].map(s=>grade(s))),manual('Dua kepujian dalam mata pelajaran lain, berasingan daripada Matematik, Bahasa Inggeris dan satu mata pelajaran pilihan yang telah dikira.')),
 other:any(
 all(manual('Sijil Pengaturcaraan Komputer atau Sijil Teknologi Maklumat UiTM, CGPA sekurang-kurangnya 2.70, dan satu tahun pengalaman kerja pengkomputeran.'),english()),
 manual('Lulus Naik Taraf (LNT) Pra Diploma Sains UiTM AS007/AS008 atau Pra Diploma Sains (STEM C & Sastera) AS002/AS003.'),
 manual('APEL: lulus penilaian aptitud dan portfolio MQA; umur sekurang-kurangnya 20 pada tahun permohonan; pengalaman kerja Sains dan Teknologi minimum lima tahun; lulus temu duga fakulti.')
 )
};

const computingSubjects=['Matematik Tambahan','Sains Komputer','Produksi Multimedia','Sains','Kimia','Fizik','Biologi','Prinsip Perakaunan','Ekonomi','Lukisan Kejuruteraan','Grafik Komunikasi Teknikal','Perniagaan','Pengajian Keusahawanan','Reka Cipta','Asas Kelestarian'];
const engineeringSubjects=['Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Awam','Pengajian Kejuruteraan Elektrik dan Elektronik'];
const two=subjects=>({type:'AT_LEAST',count:2,children:subjects.map(s=>grade(s))});
const upsiCommon=()=>[manual('Memenuhi syarat am UPSI; syarat am tidak digantikan oleh syarat khusus ini.'),manual('Melepasi tahap minimum MEdSI dan lulus temu duga.'),{type:'MUET',scale:'CEFR',minimum:2}];
export const upsiComputing=[
 {id:286,code:'UA6145015',localCode:'AT20',page:2,duration:'8 semesters',sourcePath:'bachelor-of-education-information-technology-with-honours',
  school:all(grade('Matematik','B'),manual('Minimum C dalam mana-mana dua subjek: '+computingSubjects.join(' / ')+'. Sumber juga memberi alternatif satu subjek kejuruteraan: '+engineeringSubjects.join(' / ')+'. Struktur alternatif ini perlu disahkan dengan UPSI sebelum keputusan kelayakan.'),english()),
  diplomaFields:'Sains Komputer; Teknologi Maklumat; Kejuruteraan Perisian; Kejuruteraan; Sains; Sains (Matematik); Teknologi Makmal atau setara',dvmFields:'Sains Komputer; Teknologi Maklumat; Kejuruteraan Perisian atau setara'},
 {id:287,code:'UA6145023',localCode:'AT46',page:3,duration:'8 semesters',sourcePath:'bachelor-of-education-multimedia-with-honours',
  school:all(grade('Matematik'),two([...computingSubjects,...engineeringSubjects]),english()),
  diplomaFields:'Multimedia; Teknologi Maklumat; Reka Bentuk dan Pembangunan Permainan; Multimedia Kreatif; Sains; Sains (Matematik); Teknologi Makmal; Keusahawanan; Pendidikan Awal Kanak-kanak (UPSI)',dvmFields:'Multimedia; Teknologi Maklumat; Reka Bentuk dan Pembangunan Permainan; Multimedia Kreatif'}
].map(row=>({...row,routes:{
 STPM:all({type:'CGPA',qualification:'STPM',minimum:2.5},row.school,...upsiCommon()),
 MATRICULATION:all({type:'CGPA',qualification:'MATRICULATION',minimum:2.5},row.school,...upsiCommon()),
 FOUNDATION:all(manual('Asasi atau Foundation IPTS: minimum PNGK 2.50.'),row.school,...upsiCommon()),
 STAM:all(manual('Minimum Jayyid di peringkat STAM.'),row.school,...upsiCommon()),
 DIPLOMA:all({type:'CGPA',qualification:'DIPLOMA',minimum:2.5},manual('Diploma institusi diiktiraf dalam salah satu bidang: '+row.diplomaFields),...upsiCommon()),
 OTHER:all(manual('Laluan DVM sahaja: Diploma Vokasional Malaysia institusi diiktiraf, PNGK Akademik minimum 3.00 dalam bidang '+row.dvmFields+'. Wajib kursus bridging Matematik sebelum bergraduat bagi kesetaraan SPM.'),...upsiCommon())
}}));
