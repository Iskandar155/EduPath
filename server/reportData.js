import {reportType,reportT,reportDate} from '../shared/reports.js';
import {CATEGORY_NAMES} from '../shared/assessment.js';
import {V2_VERSION,V2_FIELDS} from '../shared/assessmentV2.js';
import {scopeName,savedCourseDestination,isActiveStudentField,unifiedProgrammes} from '../shared/studentScope.js';
import {sourceBackedRequirements,qualificationRouteName} from '../shared/courseRoadmapPresentation.js';
import {completedAssessmentWhere} from './studentDashboard.js';
import {programmeCompleteness} from '../shared/catalogueCompleteness.js';

const uniq=xs=>[...new Set(xs.filter(v=>typeof v==='string'&&v.trim()))];
const arr=x=>Array.isArray(x)?x:[];
const latest=rows=>{const by=new Map();for(const r of [...rows].sort((a,b)=>new Date(b.completedAt||b.createdAt)-new Date(a.completedAt||a.createdAt)||String(b.id).localeCompare(String(a.id),undefined,{numeric:true})))if(!by.has(r.userId))by.set(r.userId,r);return [...by.values()];};
export function recommendationFacts(r){
 const trace=r.decisionTrace||{},snapshot=trace.roadmapSnapshot,plan=snapshot?.recommended,catalogue=trace.catalogueSnapshot||{};
 if(trace.unifiedRoadmap){
  const s=trace.unifiedRoadmap,programmes=unifiedProgrammes(s);
  const destinations=programmes.flatMap(p=>p.offerings.filter(o=>o.programmeId===p.programmeId).map(o=>({
   programmeId:p.programmeId,programmeName:p.name,level:p.level,offeringId:o.offeringId,campus:o.facts.campus,
   universities:uniq([p.university?.code||p.provider?.code]),
   qualificationRoutes:uniq(sourceBackedRequirements(o,p.university?.code||p.provider?.code,p.officialCode).map(r=>r.qualificationRoute))
  })));
  return {userId:r.userId,id:r.id,createdAt:r.createdAt,field:s.selection.field,packages:[],destinations,
   degrees:uniq(s.degrees.map(p=>p.name)),diplomas:uniq(s.postSpm.filter(p=>p.level==='DIPLOMA').map(p=>p.name)),
   pathways:uniq(s.postSpm.map(p=>p.name||p.level)),universities:uniq(programmes.map(p=>p.university?.code))};
 }
 if(trace.courseRoadmap){
  const destination=savedCourseDestination(trace.courseRoadmap);
  const p=destination?.programme,o=destination?.offering,provider=p?.university?.code;
  // Qualification routes are alternatives, not evidence of a progression link.
  const routes=o?sourceBackedRequirements(o,provider,p.officialCode).map(req=>req.qualificationRoute):[];
  return {
   userId:r.userId,id:r.id,createdAt:r.createdAt,field:destination?.field??null,
   programmeId:p?.programmeId,programmeName:p?.name,offeringId:o?.offeringId,level:p?.level,
   universities:uniq([provider]),campus:o?.facts?.campus??null,qualificationRoutes:uniq(routes),
   degrees:p?.level==='BACHELOR_DEGREE'?uniq([p.name]):[],
   diplomas:p?.level==='DIPLOMA'?uniq([p.name]):[],
   packages:[],pathways:destination?uniq(arr(trace.courseRoadmap.pathways).map(path=>path.name)):[]
  };
 }
 if(plan)return {userId:r.userId,id:r.id,createdAt:r.createdAt,field:snapshot.prediction?.field||plan.field||null,
   packages:uniq(arr(plan.packages).map(p=>p.name)),pathways:uniq(arr(plan.postSpm).map(p=>p.name)),
   degrees:uniq(arr(plan.degrees).map(p=>p.name)),universities:uniq([...arr(plan.postSpm),...arr(plan.degrees)].map(p=>p.provider).filter(p=>['UiTM','UTM','UTHM','UPSI'].includes(p)))};
 const programme=catalogue.programme||r.programme,pkg=catalogue.subjectPackage||r.subjectPackage,route=catalogue.pathway||r.pathway;
 return {userId:r.userId,id:r.id,createdAt:r.createdAt,field:trace.assessmentInputs?.primary||trace.profile||null,packages:pkg?.name?[pkg.name]:[],pathways:route?.name?[route.name]:[],degrees:programme&&['BACHELOR_DEGREE','Degree','Bachelor','Bachelor Degree'].includes(programme.level)?[programme.name]:[],universities:uniq([programme?.university?.universityCode,r.programme?.university?.universityCode])};
}
export async function readReportData(db,type,filters){
 const range={...(filters.from?{gte:new Date(filters.from+'T00:00:00+08:00')}:{}),...(filters.to?{lt:new Date(new Date(filters.to+'T00:00:00+08:00').getTime()+86400000)}:{})};
 const dates=Object.keys(range).length?range:undefined,userWhere={role:'STUDENT',...(filters.status?{status:filters.status}:{})};
 const studentSelect={id:true,name:true,status:true,createdAt:true,studentProfile:{select:{studentId:true,formClass:true}}};
 const data={};
 if(['students','academics','assessment','recommendations','system'].includes(type))data.students=await db.user.findMany({where:{...userWhere,...(type==='students'&&dates?{createdAt:dates}:{})},select:studentSelect,orderBy:{id:'asc'}});
 if(['students','academics'].includes(type))data.academics=await db.academicResult.findMany({where:{user:{...userWhere,...(type==='students'&&dates?{createdAt:dates}:{})},...(type==='academics'&&dates?{updatedAt:dates}:{})},select:{id:true,userId:true,grade:true,updatedAt:true,subject:{select:{id:true,name:true,code:true}}}});
 if(type==='assessment')data.attempts=await db.assessmentAttempt.findMany({where:{user:userWhere,...(dates?{OR:[{completedAt:dates},{completedAt:null,createdAt:dates}]}:{})},select:{id:true,userId:true,createdAt:true,completedAt:true,questionnaireVersion:true,analysis:true}});
 if(type==='recommendations')data.recommendations=await db.recommendation.findMany({where:{user:userWhere,...(dates?{createdAt:dates}:{})},select:{id:true,userId:true,createdAt:true,decisionTrace:true,subjectPackage:{select:{name:true}},pathway:{select:{name:true}},programme:{select:{name:true,level:true,university:{select:{universityCode:true}}}}}});
 if(['programmes','universities','system','recommendations'].includes(type))data.universities=await db.university.findMany({where:filters.university?{universityCode:filters.university}:{},select:{id:true,name:true,universityCode:true,status:true,location:true},orderBy:{id:'asc'}});
 if(['programmes','universities'].includes(type))data.programmes=await db.degreeProgramme.findMany({where:{...(filters.university?{university:{universityCode:filters.university}}:{})},select:{id:true,name:true,officialCode:true,level:true,status:true,verificationStatus:true,universityId:true,university:{select:{name:true,universityCode:true,status:true}},provider:{select:{code:true,name:true}},duration:true,catalogueMetadata:true,offerings:{include:{requirements:true}}}});
 if(type==='packages')data.packages=await db.subjectPackage.findMany({select:{id:true,name:true,packageId:true,formLevel:true,status:true,subjects:true},orderBy:{id:'asc'}});
 if(type==='pathways')data.pathways=await db.educationPathway.findMany({select:{id:true,name:true,type:true,status:true,_count:{select:{programmes:true}}},orderBy:{id:'asc'}});
 if(type==='system')data.counts=await Promise.all([db.academicResult.count(),db.assessmentAttempt.count({where:completedAssessmentWhere()}),db.recommendation.count(),db.degreeProgramme.count(),db.subjectPackage.count(),db.educationPathway.count()]);
 return data;
}
export function buildReportModel(report,filters,data,asOf=new Date().toISOString()){
 const type=reportType(report),language=filters.language||'en',t=(bm,en)=>reportT(language,bm,en),missing=t('Belum direkodkan','Not recorded');
 const model={version:1,reportId:report.id,type:type.id,language,title:type.title.includes(report.name)?t(...type.title):report.name||t(...type.title),description:type.description.includes(report.description)?t(...type.description):report.description||t(...type.description),generatedAt:report.createdAt,dataAsOf:asOf,generatedBy:report.user?.name||'Admin',filters,scope:[],metrics:[],sections:[],findings:[],footer:t('Sulit - Kegunaan Admin EduPath sahaja. Panduan pendidikan, bukan jaminan kemasukan.','Confidential - EduPath Admin use only. Educational guidance, not an admission guarantee.')};
 model.scope.push(t('Paparan data semasa; rekod laporan bukan snapshot sejarah.','Live data view; saved report records are not historical snapshots.'));
 const dateBasis={students:t('Tarikh pendaftaran','Registration date'),academics:t('Tarikh kemas kini keputusan','Result update date'),assessment:t('Tarikh selesai; tarikh mula bagi draf','Completion date; draft creation date'),recommendations:t('Tarikh cadangan disimpan','Recommendation saved date')}[type.id];
 if(dateBasis)model.scope.push(dateBasis+': '+(filters.from||t('Dari awal','From beginning'))+' - '+(filters.to||t('Kini','Present'))+' (Asia/Kuala_Lumpur)');
 if(filters.status)model.scope.push(t('Status pelajar semasa','Current student status')+': '+filters.status);
 if(filters.university)model.scope.push(t('Universiti','University')+': '+filters.university);
 const metric=(bm,en,value)=>model.metrics.push({label:t(bm,en),value});
 const table=(id,bm,en,columns,rows,note='')=>model.sections.push({id,title:t(bm,en),columns:columns.map(([bm,en])=>t(bm,en)),rows:rows.map(row=>row.map(v=>v==null||v===''?'—':String(v))),note});
 const distribution=(id,bm,en,values,note='')=>{const counts=new Map();for(const v of values)counts.set(v||missing,(counts.get(v||missing)||0)+1);const rows=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));table(id,bm,en,[[bm,en],['Bilangan','Count']],rows,note);model.sections.at(-1).chart=true;};
 const students=data.students||[],name=id=>{const u=students.find(u=>u.id===id);return u?.name||missing;},field=v=>typeof v==='string'?(CATEGORY_NAMES[v]?.[language]||v||missing):missing;
 const level=v=>({CERTIFICATE:t('Sijil','Certificate'),PRE_DIPLOMA:t('Pra-Diploma','Pre-Diploma'),FOUNDATION:t('Asasi','Foundation'),DIPLOMA:t('Diploma','Diploma'),BACHELOR_DEGREE:t('Sarjana Muda','Bachelor’s Degree'),MATRICULATION:t('Matrikulasi','Matriculation'),STPM:'STPM'}[v]||v);
 if(type.id==='students'){
  const grades=data.academics||[];metric('Jumlah pelajar','Total students',students.length);metric('Aktif','Active',students.filter(s=>s.status==='ACTIVE').length);metric('Tidak aktif','Inactive',students.filter(s=>s.status==='INACTIVE').length);metric('Dengan keputusan akademik','With academic results',new Set(grades.map(r=>r.userId)).size);
  distribution('registration','Bulan pendaftaran','Registration month',students.map(s=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit'}).format(new Date(s.createdAt))));
  table('students','Butiran pelajar','Student details',[['Pelajar','Student'],['ID pelajar','Student ID'],['Kelas','Class'],['Status','Status'],['Subjek disimpan','Saved subjects'],['Didaftarkan','Registered']],students.map(s=>[s.name,s.studentProfile?.studentId,s.studentProfile?.formClass,s.status,grades.filter(r=>r.userId===s.id).length,reportDate(s.createdAt,language)]));
 }
 if(type.id==='academics'){
  const grades=data.academics||[];metric('Pelajar dalam skop','Students in scope',students.length);metric('Pelajar dengan keputusan','Students with results',new Set(grades.map(r=>r.userId)).size);metric('Rekod gred','Grade records',grades.length);metric('Subjek berbeza','Distinct subjects',new Set(grades.map(r=>r.subject.id)).size);
  distribution('grades','Taburan gred','Grade distribution',grades.map(r=>r.grade));
  const subjects=new Map();for(const r of grades){const k=r.subject.id;if(!subjects.has(k))subjects.set(k,{name:r.subject.name,grades:new Map(),students:new Set()});const s=subjects.get(k);s.grades.set(r.grade,(s.grades.get(r.grade)||0)+1);s.students.add(r.userId);}
  table('subjects','Prestasi mengikut subjek','Performance by subject',[['Subjek','Subject'],['Pelajar','Students'],['Taburan gred','Grade distribution']], [...subjects.values()].map(s=>[s.name,s.students.size,[...s.grades].sort().map(([g,n])=>g+': '+n).join('; ')]));model.findings.push(t('Gred Tingkatan 3 sahaja. Tiada ambang lulus atau purata gred direka.','Form 3 grades only. No pass thresholds or grade averages are invented.'));
 }
 if(type.id==='assessment'){
  const attempts=data.attempts||[],completed=attempts.filter(a=>a.completedAt),recent=latest(completed);metric('Pelajar dalam skop','Students in scope',students.length);metric('Penilaian selesai (sejarah)','Completed assessments (history)',completed.length);metric('Pelajar selesai','Students completed',recent.length);metric('Draf','Draft attempts',attempts.length-completed.length);
  model.scope.push(t('Taburan minat menggunakan penilaian selesai terkini setiap pelajar dalam tempoh; jumlah selesai merangkumi semua percubaan.','Interest distributions use each student’s latest completed assessment in the period; completed totals include all attempts.'));
  const v2=a=>a.questionnaireVersion===V2_VERSION;
  const primary=a=>v2(a)?'V2 · '+(arr(a.analysis?.primaryTies).filter(f=>V2_FIELDS.includes(f)).map(f=>scopeName(f,language)).join(' / ')||missing):field(a.analysis?.primary);
  const secondary=a=>v2(a)?t('Tidak berkenaan (V2)','Not applicable (V2)'):field(a.analysis?.secondary);
  distribution('primary','Minat utama','Primary interests',recent.map(primary));distribution('secondary','Minat sekunder','Secondary interests',recent.map(secondary));
  table('attempts','Ringkasan penilaian terkini','Latest assessment summary',[['Pelajar','Student'],['Selesai','Completed'],['Utama','Primary'],['Sekunder','Secondary']],recent.map(a=>[name(a.userId),reportDate(a.completedAt,language),primary(a),secondary(a)]));
  if(recent.some(v2)){
   model.scope.push(t('V2 mengukur minat kendiri bagi lima bidang secara berasingan, bukan kebolehan atau kebarangkalian kemasukan. Bidang seri dikekalkan; skor V1 tidak ditukar kepada V2.','V2 measures expressed interest independently across five fields, not aptitude or admission probability. Tied fields are retained; V1 scores are not converted to V2.'));
   table('v2-interests','Skor minat V2 tersimpan','Saved V2 interest scores',[['Pelajar','Student'],['Bidang','Field'],['Skor / 15','Score / 15'],['Skor minat (%)','Interest score (%)']],recent.filter(v2).flatMap(a=>V2_FIELDS.map(f=>{
    const row=arr(a.analysis?.ranking).find(r=>r?.category===f);return [name(a.userId),scopeName(f,language),Number.isFinite(row?.score)?row.score:null,Number.isFinite(row?.percentage)?row.percentage.toLocaleString(language==='bm'?'ms-MY':'en-MY',{maximumFractionDigits:1}):null];
   })));
  }
 }
 if(type.id==='recommendations'){
  const history=(data.recommendations||[]).map(recommendationFacts).filter(r=>!filters.university||r.universities.includes(filters.university)),recent=latest(history),scopedStudents=filters.university?students.filter(s=>recent.some(r=>r.userId===s.id)):students;
  metric('Jumlah pelajar','Total students',scopedStudents.length);metric('Jumlah cadangan tersimpan','Total saved recommendations',history.length);metric('Universiti diwakili','Universities represented',uniq(recent.flatMap(r=>r.universities)).length);metric('Laluan berkaitan','Relevant pathways',uniq(recent.flatMap(r=>r.pathways)).length);
  model.scope.push(t('Butiran dan taburan: satu cadangan tersimpan terkini yang sepadan dengan penapis bagi setiap pelajar (tarikh, kemudian ID). Jumlah sejarah dikira berasingan. Pilihan alternatif dikira sekali setiap pelajar dan boleh melebihi jumlah pelajar.','Details and distributions: one latest saved recommendation matching the filters per student (date, then ID). Historical totals are separate. Alternative options count once per student and may exceed student totals.'));
  const fieldLabel=r=>isActiveStudentField(r.field)?scopeName(r.field,language):field(r.field);
  distribution('fields','Bidang roadmap','Roadmap fields',recent.map(fieldLabel));
  for(const [id,bm,en] of [['packages','Pakej subjek Tingkatan 4','Form 4 subject packages'],['pathways','Laluan selepas SPM','Post-SPM pathways'],['degrees','Program Sarjana Muda','Bachelor’s Degree programmes'],['universities','Universiti','Universities']])distribution(id,bm,en,recent.flatMap(r=>uniq(r[id])));
  table('recommendations','Cadangan terkini mengikut pelajar','Latest recommendations by student',[['Pelajar','Student'],['Bidang','Field'],['Pakej subjek','Subject packages'],['Laluan pendidikan','Education pathways'],['Program ijazah','Degree programmes']],recent.map(r=>[name(r.userId),fieldLabel(r),r.packages.join('; '),r.pathways.join('; '),r.degrees.join('; ')]));
  const destinations=recent.flatMap(r=>r.destinations?.map(d=>({...d,userId:r.userId}))||(r.offeringId?[r]:[]));
  if(destinations.length){
   const diplomas=recent.flatMap(r=>r.diplomas||[]);
   if(diplomas.length)distribution('diplomas','Program diploma','Diploma programmes',diplomas);
   table('destinations','Destinasi kursus tersimpan','Saved course destinations',
    [['Pelajar','Student'],['Program / Penawaran','Programme / Offering'],['Peringkat','Level'],['Universiti / Kampus','University / Campus'],['Laluan kelayakan','Qualification routes']],
    destinations.map(r=>[name(r.userId),`${r.programmeName||missing} (#${r.programmeId} / #${r.offeringId})`,level(r.level),
     [...r.universities,r.campus].filter(Boolean).join(' / '),r.qualificationRoutes.map(route=>qualificationRouteName(route,t)).join(' / ')]),
    t('Laluan ialah pilihan rujukan, bukan jaminan kemasukan.','Routes are reference options, not guaranteed admission.'));
  }
  model.findings.push(t(`${scopedStudents.length-recent.length} pelajar dalam skop tiada cadangan tersimpan yang sepadan.`,`${scopedStudents.length-recent.length} students in scope have no matching saved recommendation.`));
 }
 if(['programmes','universities'].includes(type.id)){
  const programmes=data.programmes||[],unis=data.universities||[];
  const complete=p=>arr(p.offerings).some(o=>programmeCompleteness({...o,programme:p}).complete);
  metric('Universiti','Universities',unis.length);metric('Program','Programmes',programmes.length);metric('Program aktif','Active programmes',programmes.filter(p=>p.status==='ACTIVE').length);metric('Sekurang-kurangnya satu penawaran lengkap','At least one complete offering',programmes.filter(complete).length);
  model.scope.push(t('Kelengkapan menggunakan peraturan katalog sedia ada; bukan pengesahan kelayakan atau pengambilan. Program tanpa penawaran tidak dikira lengkap.','Completeness uses existing catalogue rules; not eligibility or intake approval. Programmes without offerings do not count as complete.'));
  distribution('universities','Program mengikut universiti / penyedia','Programmes by university / provider',programmes.map(p=>p.university?.universityCode||p.provider?.code||missing));distribution('levels','Program mengikut peringkat','Programmes by qualification level',programmes.map(p=>level(p.level)));
  if(type.id==='universities')table('universities-list','Butiran universiti','University details',[['Universiti','University'],['Kod','Code'],['Lokasi','Location'],['Program','Programmes']],unis.map(u=>[u.name,u.universityCode,u.location,programmes.filter(p=>p.universityId===u.id).length]));
  else table('programmes','Butiran program','Programme details',[['Kod rasmi','Official code'],['Program','Programme'],['Penyedia','Provider'],['Peringkat','Level'],['Penawaran lengkap','Complete offering']],programmes.map(p=>[p.officialCode,p.name,p.university?.universityCode||p.provider?.code,level(p.level),complete(p)?t('Ya','Yes'):t('Tidak','No')]));
  model.findings.push(t(`${programmes.length-programmes.filter(complete).length} program belum mempunyai penawaran lengkap. KPM ialah penyedia laluan kebangsaan, bukan universiti.`,`${programmes.length-programmes.filter(complete).length} programmes have no complete offering. KPM is a national pathway provider, not a university.`));
 }
 if(type.id==='packages'){const rows=data.packages||[];metric('Pakej subjek','Subject packages',rows.length);metric('Aktif','Active',rows.filter(r=>r.status==='ACTIVE').length);table('packages','Pakej subjek','Subject packages',[['Kod','Code'],['Pakej','Package'],['Tingkatan','Form'],['Subjek','Subjects'],['Status','Status']],rows.map(p=>[p.packageId,p.name,p.formLevel,arr(p.subjects).join(', '),p.status]));}
 if(type.id==='pathways'){const rows=data.pathways||[];metric('Laluan pendidikan','Education pathways',rows.length);metric('Aktif','Active',rows.filter(r=>r.status==='ACTIVE').length);table('pathways','Laluan selepas SPM','Post-SPM pathways',[['Laluan','Pathway'],['Jenis','Type'],['Program dipautkan','Linked programmes'],['Status','Status']],rows.map(p=>[p.name,p.type,p._count?.programmes||0,p.status]));}
 if(type.id==='system'){metric('Pelajar','Students',students.length);metric('Universiti','Universities',data.universities?.length||0);const labels=[['Rekod akademik','Academic records'],['Penilaian selesai','Completed assessments'],['Cadangan tersimpan','Saved recommendations'],['Program','Programmes'],['Pakej subjek','Subject packages'],['Laluan pendidikan','Education pathways']];table('totals','Jumlah rekod','Record totals',[['Jenis rekod','Record type'],['Jumlah','Total']],labels.map((label,i)=>[t(...label),data.counts?.[i]||0]));}
 const chart=model.sections.find(s=>s.chart&&s.rows.length);
 if(chart){const max=Number(chart.rows[0][1]),leaders=chart.rows.filter(r=>Number(r[1])===max).map(r=>r[0]).join('; ');model.findings.unshift(t(`${chart.title}: kumpulan terbesar ialah ${leaders} (${max} setiap kumpulan).`,`${chart.title}: largest group(s) are ${leaders} (${max} each).`));}
 if(!model.findings.length)model.findings.push(t(`${model.sections.reduce((n,s)=>n+s.rows.length,0)} baris butiran dipaparkan daripada rekod sebenar.`,`${model.sections.reduce((n,s)=>n+s.rows.length,0)} detail rows shown from actual records.`));
 return model;
}
