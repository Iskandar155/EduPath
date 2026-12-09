// Transcribed from visually reviewed official tables. These are future-planning
// references, not Form 3 eligibility rules, training data or current-intake claims.
import {all,any,manual,grade,credits} from './course-completion-reviewed.js';
const cgpa=(qualification,minimum)=>({type:'CGPA',qualification,minimum});
const muet=minimum=>({type:'MUET',scale:'CEFR',minimum});
const maths=(minimum='C')=>any(grade('Matematik',minimum),grade('Matematik Tambahan',minimum));
const sciences=(minimum='C',subjects=['Sains','Fizik','Kimia','Biologi','Sains Tambahan'])=>any(...subjects.map(s=>grade(s,minimum)));
export const utmGroups=[
 {page:24,codes:['UT6526003'],kind:'civil'},
 {page:28,codes:['UT6523001','UT6522002','UT6523002','UT6523003'],kind:'electrical'},
 {page:32,codes:['UT6521001','UT6525003','UT6521003','UT6525001'],kind:'mechanical'},
 {page:36,codes:['UT6524001','UT6524002','UT6524003','UT6544001','UT6522001'],kind:'chemical'}
];
export function utmRules(kind,route){
 const g=(subject,min)=>grade(subject,min,route),math=route==='STPM'?'Matematik (T)':'Matematik';
 let subjects;
 if(kind==='civil')subjects=all(g(math,'B-'),any(g('Fizik','B-'),g('Kimia','B-'),g('Biologi','B-')),grade('Matematik'),grade('Fizik'));
 else if(kind==='electrical')subjects=any(
  all(g(math,'B'),g('Fizik','B'),grade('Matematik'),grade('Fizik')),
  all(g(math,'B'),g('Kimia','B'),g('Biologi','B'),grade('Matematik'),grade('Fizik','B')));
 else if(kind==='mechanical')subjects=all(g(math,'B-'),g('Fizik','B-'));
 else if(kind==='chemical')subjects=all(g(math,'B-'),any(g('Kimia','B-'),all(any(g('Fizik','B-'),g('Biologi','B-')),grade('Kimia','B'))),grade('Matematik','B'),grade('Fizik','B'));
 else throw new Error('Unknown reviewed UTM group');
 return all(cgpa(route,2.8),subjects,muet(2),manual('MUET mulai Sesi 1 tahun 2021 (CEFR), sah lima tahun. Wajib memenuhi syarat am universiti bagi laluan ini; syarat am dan semua laluan lain belum disalin sepenuhnya. Semak institusi/jenis Asasi yang diterima dalam buku rasmi.'));
}
const upsiGeneral=()=>manual('Wajib memenuhi syarat am UPSI; rujuk universiti untuk kelayakan institusi, kesetaraan dan syarat am yang belum disalin sepenuhnya.');
export const upsiFpm=[
 {id:272,code:'UA6145002',page:2,kind:'counselling',diploma:'bidang bersesuaian',special:true},
 {id:273,code:'UA6145008',page:2,kind:'special',diploma:'mana-mana bidang',special:false},
 {id:271,code:'UA6143001',page:3,kind:'early',diploma:'mana-mana bidang',special:true},
 {id:274,code:'UA6311001',page:3,kind:'psychology',diploma:'Psikologi atau Sains',special:false}
];
export function upsiFpmRoutes(r){
 const output={};
 const common=r.kind==='psychology'?[muet(3),upsiGeneral()]:[muet(2),upsiGeneral(),manual('Melepasi tahap minimum MEdSI dan lulus temu duga.'),...(r.special?[manual('Lulus ujian khas yang ditetapkan.')]:[])];
 const school=r.kind==='counselling'?all(maths(),sciences()):r.kind==='special'?all(grade('Bahasa Melayu','B'),maths(),sciences('C',['Bahasa Inggeris','Sains','Fizik','Kimia','Biologi','Sains Tambahan'])):r.kind==='early'?all(grade('Bahasa Melayu','B'),grade('Bahasa Inggeris','C+'),maths('C+'),sciences('C+')):all(grade('Biologi'),grade('Matematik'),grade('Bahasa Inggeris'),sciences('C',['Fizik','Kimia','Sains','Sains Tambahan']));
 for(const route of ['STPM','MATRICULATION','FOUNDATION']){
  const extra=r.kind==='psychology'?[{type:'AT_LEAST',count:2,children:(route==='STPM'?['Biologi','Fizik','Kimia','Matematik (M)','Matematik (T)','Information and Communication Technology']:['Biologi','Fizik','Kimia','Matematik','Sains Komputer']).map(s=>grade(s,'C',route))}]:[];
  output[route]=all(cgpa(route,3),school,...extra,...(route==='FOUNDATION'?[manual('Laluan Asasi dan Foundation IPTS yang diterima oleh UPSI.')]:[]),...common);
 }
 if(r.kind!=='psychology')output.STAM=all(manual('STAM minimum Jayyid Jiddan.'),school,...common);
 output.DIPLOMA=all(cgpa('DIPLOMA',3),manual('Diploma institusi diiktiraf dalam '+r.diploma+'.'),...common);
 if(r.kind==='early')output.OTHER=all(manual('Diploma Vokasional Malaysia dalam Pendidikan Awal Kanak-Kanak, institusi diiktiraf, PNGK Akademik minimum 3.00. Wajib kursus bridging Matematik minimum C sebelum bergraduat.'),...common);
 return output;
}
export const ac110={
 general:all(credits(3),grade('Bahasa Melayu'),manual('Lulus Sejarah mulai SPM 2013. Terbuka kepada keturunan Melayu, Anak Negeri Sabah, Anak Negeri Sarawak dan Orang Asli sahaja.')),
 specific:all(grade('Bahasa Inggeris','B'),maths(),manual('Penempatan khas Shah Alam hanya untuk calon 7 A/A+ termasuk Bahasa Inggeris dan Matematik/Matematik Tambahan, tertakluk tempat; bukan kampus tanpa syarat.')),
 other:any(
  all(manual('Sijil Perakaunan Politeknik/IKM atau institusi diiktiraf, PNGK minimum 3.50. Hantar salinan sijil disahkan bersama permohonan kepada Dekan Fakulti Perakaunan UiTM Puncak Alam dalam seminggu selepas tarikh tutup.'),credits(4),grade('Bahasa Inggeris','B'),maths()),
  manual('Pra Diploma Perdagangan UiTM BA002/BA003: Lulus Naik Taraf dengan PNGK minimum 3.50.'),
  manual('APEL MQA: lulus ujian aptitud dan portfolio, umur minimum 20 tahun, minimum lima tahun pengalaman kerja berkaitan, lulus temu duga fakulti.'))
};
