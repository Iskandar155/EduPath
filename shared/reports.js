export const REPORT_TYPES=[
 {id:'students',category:'Students',title:['Ringkasan Pelajar','Student Summary'],description:['Ringkasan akaun, pendaftaran dan rekod akademik pelajar.','Summary of student accounts, registrations and academic records.']},
 {id:'academics',category:'Academic Performance',title:['Prestasi Akademik','Academic Performance'],description:['Taburan gred Tingkatan 3 yang direkodkan, bukan keputusan SPM.','Distribution of recorded Form 3 grades, not SPM results.']},
 {id:'assessment',category:'Assessment',title:['Ringkasan Penilaian Kerjaya','Career Assessment Summary'],description:['Penyelesaian penilaian dan minat yang direkodkan.','Assessment completion and recorded interests.']},
 {id:'recommendations',category:'Recommendations',title:['Ringkasan Cadangan Pelajar','Student Recommendation Summary'],description:['Ringkasan cadangan pelajar mengikut bidang akademik, laluan pendidikan dan program.','Summary of student recommendations by academic field, education pathway and programme.']},
 {id:'programmes',category:'Programmes',title:['Laporan Universiti dan Program','University and Programme Report'],description:['Program, peringkat kelayakan dan kelengkapan maklumat katalog.','Programmes, qualification levels and catalogue information completeness.']},
 {id:'universities',category:'Universities',title:['Ringkasan Universiti','University Summary'],description:['Universiti dan program yang dipautkan dalam katalog.','Universities and their linked catalogue programmes.']},
 {id:'packages',category:'Subject Packages',title:['Pakej Subjek Tingkatan 4','Form 4 Subject Packages'],description:['Pakej dan subjek yang direkodkan.','Recorded packages and their subjects.']},
 {id:'pathways',category:'Education Pathways',title:['Laluan Pendidikan','Education Pathways'],description:['Laluan selepas SPM dan program yang dipautkan.','Post-SPM routes and linked programmes.']},
 {id:'system',category:'System',title:['Ringkasan Sistem','System Overview'],description:['Jumlah rekod semasa; bukan log audit sejarah.','Current record totals; not a historical audit log.']}
];
export function reportType(report){
 // Existing reports used Students as the category for this specific title.
 if(report.category==='Students'&&/^student recommendation summary$/i.test(report.name?.trim()||''))return REPORT_TYPES.find(r=>r.id==='recommendations');
 return REPORT_TYPES.find(r=>r.category===report.category)||REPORT_TYPES.at(-1);
}
export function reportFilters(type){return {
 date:['students','academics','assessment','recommendations'].includes(type),
 status:['students','academics','assessment','recommendations'].includes(type),
 university:['programmes','universities','recommendations'].includes(type)
};}
export const reportT=(language,bm,en)=>language==='bm'?bm:en;
export const reportDate=(value,language='en')=>value?new Intl.DateTimeFormat(language==='bm'?'ms-MY':'en-MY',{timeZone:'Asia/Kuala_Lumpur',dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'—';
