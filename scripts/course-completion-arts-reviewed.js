// UPSI FMSP admission sheet, visually checked pages 2-3 including footnotes.
import {all,any,manual,grade} from './course-completion-reviewed.js';
const cgpa=(qualification,minimum)=>({type:'CGPA',qualification,minimum});
const maths=()=>any(grade('Matematik','E'),grade('Matematik Tambahan','E'));
export const upsiArts=[
 {id:294,code:'UA6145017',localCode:'AT22',name:'Ijazah Sarjana Muda Pendidikan (Muzik) Dengan Kepujian',path:'bachelor-of-education-music-with-honours',duration:'8 semesters',page:2,music:true,exemption:'Muzik'},
 {id:295,code:'UA6212002',localCode:'AA56',name:'Ijazah Sarjana Muda Seni Persembahan (Tarian) Dengan Kepujian',path:'bachelor-of-performing-arts-dance-with-honours',duration:'6 semesters',page:3,exemption:'Tari'},
 {id:296,code:'UA6212001',localCode:'AA06',name:'Ijazah Sarjana Muda Seni Persembahan (Teater) Dengan Kepujian',path:'bachelor-of-performing-arts-theatre-with-honours',duration:'6 semesters',page:3,exemption:'Teater'}
].map(r=>{
 const common=()=>[
  manual('Memenuhi syarat am UPSI; syarat khusus ini tidak menggantikan syarat am universiti.'),
  ...(r.music?[manual('Berkemahiran bermain satu alat muzik atau nyanyian.'),manual('Melepasi tahap minimum ujian MEdSI.')]:[]),
  manual('Lulus ujian khas dan temu duga. Calon lepasan Diploma '+r.exemption+' UPSI dikecualikan daripada ujian khas bagi program ini; nota sumber tidak mengecualikan temu duga.'),
  {type:'MUET',scale:'CEFR',minimum:2}
 ];
 const school=()=>r.music?[maths()]:[];
 const min=r.music?2.5:2;
 return {...r,routes:{
  STPM:all(cgpa('STPM',min),...school(),...common()),
  MATRICULATION:all(cgpa('MATRICULATION',min),...school(),...common()),
  // Asasi and private Foundation have different minima/conditions; do not flatten.
  FOUNDATION:all(any(
   all(manual('Laluan Asasi: PNGK minimum '+min.toFixed(2)+'.'),...school()),
   manual('Laluan Foundation IPTS dari institusi diiktiraf: PNGK minimum 2.50.')
  ),...common()),
  STAM:all(manual('Minimum Jayyid di peringkat STAM.'),...school(),...common()),
  DIPLOMA:all(cgpa('DIPLOMA',2.5),manual('Diploma daripada institusi diiktiraf dalam mana-mana bidang.'),...common()),
  OTHER:all(any(
   manual('Diploma Vokasional Malaysia (DVM) daripada institusi diiktiraf, PNGK minimum 2.50 dalam mana-mana bidang.'+(r.music?' Calon DVM perlu kursus bridging Matematik sebelum bergraduat bagi kesetaraan SPM.':'')),
   all(manual('Laluan sekolah sukan: Pra Universiti KPM-KPT-MSN, PNGK minimum 2.50.'),...school()),
   manual('GCE A-Level: minimum gred B dalam mana-mana dua mata pelajaran.'),
   manual('International Baccalaureate Diploma (IBD) daripada institusi diiktiraf: PNGK minimum 2.50 seperti dinyatakan sumber; pengesahan kesetaraan oleh UPSI.'),
   manual('AUSMAT / SAM / CPU: minimum gred C bagi mana-mana tiga mata pelajaran.')
  ),...common())
 }};
});
