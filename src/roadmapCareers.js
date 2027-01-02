import {officialCourseSource} from '../shared/courseRoadmapPresentation.js';
import {careerDescription} from './pathwayLearning.js';

// Occupational examples, NOT a university's claims about graduate outcomes.
// Title terms only order examples within the already selected field.
const reference = {
  COMPUTING:'computer-and-information-technology', ICT:'computer-and-information-technology',
  ENGINEERING:'architecture-and-engineering', ACCOUNTING:'business-and-financial', BUSINESS_STUDIES:'business-and-financial'
};
const roles = {
  COMPUTING:[
    ['Software Developer','Pembangun Perisian',/software|perisian/],
    ['System Analyst','Penganalisis Sistem',/system|sistem/],
    ['Web Developer','Pembangun Web',/web|multimedia/],
    ['Cybersecurity Analyst','Penganalisis Keselamatan Siber',/security|keselamatan|siber|cyber/]
  ],
  ICT:[
    ['IT Support Specialist','Pakar Sokongan IT',/information technology|teknologi maklumat/],
    ['Network Engineer','Jurutera Rangkaian',/network|rangkaian|komunikasi/],
    ['System Analyst','Penganalisis Sistem',/system|sistem/],
    ['Web Developer','Pembangun Web',/web|multimedia/]
  ],
  ENGINEERING:[
    ['Civil Engineer','Jurutera Awam',/civil|awam/],
    ['Mechanical Engineer','Jurutera Mekanikal',/mechanical|mekanikal|automoti/,'Mereka bentuk dan menguji mesin serta peralatan.','Designs and tests machines and equipment.'],
    ['Electrical Engineer','Jurutera Elektrik',/electr|elektr|kuasa/,'Mereka bentuk dan menguji sistem elektrik.','Designs and tests electrical systems.'],
    ['Industrial Engineer','Jurutera Industri',/industr|pembuatan|manufactur/,'Menambah baik proses pengeluaran dan penggunaan sumber.','Improves production processes and resource use.']
  ],
  ACCOUNTING:[
    ['Accountant','Akauntan',/account|akaun/,'Menyediakan penyata dan menyemak rekod kewangan.','Prepares statements and checks financial records.'],
    ['Auditor','Juruaudit',/audit/,'Menilai ketepatan rekod dan kawalan kewangan.','Reviews financial records and internal controls.'],
    ['Budget Analyst','Penganalisis Belanjawan',/budget|belanjawan/,'Merancang belanjawan dan memantau perbelanjaan.','Plans budgets and monitors spending.'],
    ['Financial Analyst','Penganalisis Kewangan',/finance|kewangan/,'Menganalisis data kewangan untuk menilai pelaburan.','Studies financial data to evaluate investments.']
  ],
  BUSINESS_STUDIES:[
    ['Management Analyst','Penganalisis Pengurusan',/management|pengurusan/,'Mencadangkan cara menambah baik operasi organisasi.','Identifies ways to improve how an organisation operates.'],
    ['Market Research Analyst','Penganalisis Penyelidikan Pasaran',/marketing|pemasaran/,'Mengkaji keperluan pelanggan dan trend pasaran.','Studies customer needs and market trends.'],
    ['Logistician','Pakar Logistik',/logisti|supply|bekalan/,'Menyelaras pergerakan barangan dalam rantaian bekalan.','Coordinates the movement of goods through supply chains.'],
    ['Financial Analyst','Penganalisis Kewangan',/finance|kewangan/,'Menganalisis data kewangan untuk menilai pelaburan.','Studies financial data to evaluate investments.']
  ]
};

export function roadmapCareers({selection, degrees=[], careers=[]},t){
  const field=selection.field;
  const options=roles[field]??[];
  const shown=[];
  const seen=new Set();
  function add(name,role,source){
    const key=(role?.[0]||name).trim().toLowerCase();
    if(!key||seen.has(key)||shown.length===3)return;
    seen.add(key);
    const description=role?.[3]?t(role[3],role[4]):careerDescription(role?.[0]||name,t);
    shown.push({...source,name:role?t(role[1],role[0]):name,description});
  }
  for(const career of careers){
    const degree=degrees.find(d=>d.programmeId===career.programmeId);
    if(!degree||typeof career.name!=='string'||(career.verificationStatus&&career.verificationStatus!=='VERIFIED')||
       !officialCourseSource(career.sourceUrl,degree.university?.code))continue;
    const name=career.name.trim();
    const role=options.find(([en,bm])=>[en,bm].some(x=>x.toLowerCase()===name.toLowerCase()));
    add(name,role,{programmeName:degree.name,sourceUrl:career.sourceUrl});
  }
  const priority=([,,pattern])=>{
    const index=degrees.findIndex(d=>pattern.test([d.name,d.nameEn,d.nameBm].join(' ').toLowerCase()));
    return index<0?degrees.length:index;
  };
  for(const role of [...options].sort((a,b)=>priority(a)-priority(b))){
    add(role[0],role,{illustrative:true,sourceUrl:'https://www.bls.gov/ooh/'+reference[field]+'/'});
  }
  return shown;
}
