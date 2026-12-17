import {subjectKey} from './entryRequirements.js';
import {FIELD_SUBJECTS} from './roadmap.js';
import {GRADE_POINTS} from './academics.js';

// Display priorities only. Never supply a subject just because it is in this list.
// Each option must occur in a saved package or in the saved structured SPM evidence.
const options={
  COMPUTING:['Computer Science','Additional Mathematics','Fundamentals of Programming','Programming & Development Tools'],
  ICT:['Computer Science','Information and Communication Technology','Design and Technology'],
  BUSINESS_STUDIES:['Business','Economics','Entrepreneurship','Accounting'],
  ACCOUNTING:['Principles of Accounting','Accounting','Economics','Business'],
  ENGINEERING:['Additional Mathematics','Physics','Chemistry','Engineering Drawing','Engineering Technology']
};
const core=['Mathematics','Science','English','Bahasa Melayu','History'];
const names={
  Mathematics:'Matematik',Science:'Sains',English:'Bahasa Inggeris',History:'Sejarah',
  'Bahasa Melayu':'Bahasa Melayu','Additional Mathematics':'Matematik Tambahan',
  'Computer Science':'Sains Komputer','Design and Technology':'Reka Bentuk dan Teknologi',
  'Information and Communication Technology':'Teknologi Maklumat dan Komunikasi',
  'Fundamentals of Programming':'Asas Pengaturcaraan','Programming & Development Tools':'Alat Pengaturcaraan dan Pembangunan',
  'Graphic Design':'Reka Bentuk Grafik','Multimedia Production':'Produksi Multimedia',
  'Industrial Design':'Reka Bentuk Industri','Craft Design':'Rekabentuk Kraf','Creative Multimedia':'Multimedia Kreatif',
  Drawing:'Lukisan','Electrical Engineering Studies':'Pengajian Kejuruteraan Elektrik',
  Arabic:'Bahasa Arab','Communicative Arabic':'Bahasa Arab Komunikasi','Advanced Arabic':'Bahasa Arab Tinggi',
  'Islamic Education':'Pendidikan Islam',Business:'Perniagaan',Economics:'Ekonomi',Entrepreneurship:'Pengajian Keusahawanan',
  Accounting:'Perakaunan','Principles of Accounting':'Prinsip Perakaunan',
  Physics:'Fizik',Chemistry:'Kimia',Biology:'Biologi','Engineering Drawing':'Lukisan Kejuruteraan',
  'Engineering Technology':'Teknologi Kejuruteraan','Additional Science':'Sains Tambahan',
  Geography:'Geografi','Visual Arts':'Pendidikan Seni Visual','Sports Science':'Sains Sukan',
  'Technical Communication Graphics':'Grafik Komunikasi Teknikal','Home Science':'Sains Rumah Tangga',
  'Civil Engineering Studies':'Pengajian Kejuruteraan Awam','Mechanical Engineering Studies':'Pengajian Kejuruteraan Mekanikal',
  'Electrical and Electronic Engineering Studies':'Pengajian Kejuruteraan Elektrik dan Elektronik',
  Agriculture:'Pertanian','Fundamentals of Sustainability':'Asas Kelestarian',Invention:'Reka Cipta',
  'Islamic Sharia Studies':'Pendidikan Syariah Islamiah','Quran and Sunnah Studies':'Pendidikan Al-Quran dan Al-Sunnah'
};
const aliases=new Map(Object.entries(names).flatMap(([en,bm])=>[[subjectKey(en),en],[subjectKey(bm),en]]));
aliases.set('ict','Information and Communication Technology');
aliases.set('rekabentuk grafik','Graphic Design');
const label=name=>aliases.get(subjectKey(name))||name.trim();

export function preparationGroups(snapshot,t){
  const field=snapshot.selection.field;
  const subjects=new Set();
  for(const row of [...snapshot.preparation,...(snapshot.schoolPackages||[])]){
    if(Array.isArray(row.subjects))for(const value of row.subjects){
      if(typeof value==='string'&&value.trim())subjects.add(label(value));
    }
  }
  const translate=name=>Object.hasOwn(names,name)?t(names[name],name):name;
  const grades=snapshot.academicEvidence.results;
  const related=[];
  for(const code of FIELD_SUBJECTS[field]||[]){
    const matches=grades.filter(g=>g.subjectCode===code);
    if(matches.length!==1||!Object.hasOwn(GRADE_POINTS,matches[0].grade))continue;
    const name=label(({CS:'Computer Science',DT:'Design and Technology'})[code]||code);
    related.push({name:translate(name),grade:matches[0].grade});
  }
  const points=related.map(g=>GRADE_POINTS[g.grade]);
  const practice=related.filter(g=>GRADE_POINTS[g.grade]===Math.min(...points)&&Math.min(...points)<Math.max(...points));
  const take=order=>order.filter(s=>subjects.delete(s)).map(translate);
  return {core:take(core),relevant:take(options[field]||[]),other:[...subjects].map(translate),practice};
}
