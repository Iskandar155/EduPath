import {STUDENT_FIELDS} from '../shared/studentScope.js';
import { useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import { Preparation } from './EntryRequirements';
import ProgrammeRequirementsViewer from './ProgrammeRequirementsViewer';
import './catalogue.css';

export const courseLevel=(value,t)=>({FOUNDATION:t('Asasi','Foundation'),DIPLOMA:t('Diploma','Diploma'),BACHELOR_DEGREE:t('Sarjana muda','Bachelor degree'),MATRICULATION:t('Matrikulasi KPM','KPM Matriculation'),STPM:t('STPM / Tingkatan 6','STPM / Form 6'),SPM:'SPM',OTHER:t('Lain-lain','Other')})[value]||value;
const safeUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?value:undefined;}catch{return undefined;}};
const fieldLabels={description:['Penerangan','Description'],department:['Jabatan / unit','Department / unit'],campus:['Kampus','Campus'],campusLocation:['Lokasi kampus','Campus location'],campusState:['Negeri','State'],campusUrl:['URL kampus','Campus URL'],studyMode:['Mod pengajian','Study mode'],duration:['Tempoh','Duration'],creditUnits:['Jumlah kredit','Credit units'],intake:['Pengambilan','Intake'],structure:['Struktur program','Programme structure'],applicationChannel:['Saluran permohonan','Application channel'],applicationUrl:['URL permohonan','Application URL'],applicationMethod:['Kaedah permohonan','Application method'],applicationPeriod:['Tempoh permohonan','Application period'],applicationInstructions:['Arahan permohonan','Application instructions']};
export function CourseDetailsDisclosure({offeringId,t}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>{t('Maklumat kursus dan syarat kemasukan','Course information and entry requirements')}</summary>{open&&<CourseDetails offeringId={offeringId} t={t}/>}</details>;
}
import {AdmissionNote} from './AdmissionNote';
export default function CourseDetails({offeringId,t=(bm,en)=>en}) {
  const {token}=useAuth(),[course,setCourse]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{let active=true;setCourse(null);setError('');api(`/courses/${offeringId}`,{token}).then(r=>{if(active){setCourse(r.course);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[offeringId,token,reload]);
  if(error)return <div role="alert" className="form-error">{t('Butiran semasa tidak tersedia. Penawaran mungkin menunggu kelulusan paparan atau telah ditarik balik. Sejarah cadangan anda dikekalkan.','Current details unavailable. The offering may await display approval or have been withdrawn. Your recommendation history is preserved.')}<button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></div>;
  if(!course)return <p role="status">{t('Memuatkan butiran kursus…','Loading course details…')}</p>;
  const {programme:p,facts:f}=course,missing=t('Belum diterbitkan / disahkan','Not published / verified');
  const fact=(label,value)=> <div key={label}><dt>{label}</dt><dd>{value??missing}</dd></div>;
  return <div className="course-details" data-course-offering={course.id}>
    <header><h3>{p.nameBm||p.name}</h3>{p.nameEn&&p.nameEn!==p.name&&<p>{p.nameEn}</p>}<p>{p.provider?.name} · {courseLevel(p.level,t)}</p></header>
    <p className="career-notice">{t('Kesesuaian kursus bukan kelayakan kemasukan. Gred Tingkatan 3 hanya untuk persediaan akademik.','Course suitability is not admission eligibility. Form 3 grades are for academic preparation only.')}</p>
    {course.verificationStatus!=='VERIFIED'&&<p className="career-notice">{t('Kewujudan program disahkan, tetapi sesi / penawaran ini belum disahkan. Jangan anggap pengambilan sedang dibuka.','Programme existence is verified, but this session/offering is not verified. Do not assume applications are open.')}</p>}
    {Object.values(course.provenance).some(e=>e.sessionBasis==='UNDATED_OFFICIAL_POLICY')&&<p className="career-notice">{t('Sebahagian butiran tambahan bersumberkan dasar rasmi tanpa sesi khusus. Butiran ini tidak mengesahkan syarat atau pengambilan sesi semasa; semak bukti setiap medan di bawah.','Some additional details come from official policy without a specific session. They do not confirm current-session conditions or intake; see the field evidence below.')}</p>}
    <div className="course-detail-grid">
      <section className="course-section"><h4>{t('Maklumat Program','Programme Information')}</h4><dl className="catalogue-facts">
        {fact(t('Kod program','Programme code'),p.officialCode)}{fact(t('Fakulti','Faculty'),p.faculty)}{fact(t('Jabatan / unit','Department / unit'),f.department)}
        {fact(t('Bidang pengajian','Field of study'),course.scopeField&&STUDENT_FIELDS[course.scopeField]?t(STUDENT_FIELDS[course.scopeField].bm,STUDENT_FIELDS[course.scopeField].en):p.fieldOfStudy==='Pending classification'?null:p.fieldOfStudy)}</dl><p>{f.description||missing}</p></section>
      <section className="course-section"><h4>{t('Kampus dan Pengajian','Campus and Study Details')}</h4><dl className="catalogue-facts">
        {fact(t('Kampus','Campus'),f.campus)}{fact(t('Lokasi kampus','Campus location'),f.campusLocation)}{fact(t('Negeri','State'),f.campusState)}
        {fact(t('Mod pengajian','Study mode'),f.studyMode)}{fact(t('Tempoh pengajian','Duration'),f.duration)}{fact(t('Jumlah kredit','Credit units'),f.creditUnits)}
        {fact(t('Sesi akademik','Academic session'),course.academicSession)}{fact(t('Pengambilan','Intake'),f.intake)}</dl>
        {safeUrl(f.campusUrl)&&<a href={f.campusUrl} target="_blank" rel="noreferrer">{t('Maklumat kampus rasmi','Official campus information')}</a>}
        {f.structure&&<details><summary>{t('Struktur program','Programme structure')}</summary><p className="course-preserve-lines">{f.structure}</p></details>}</section>
      <section className="course-section"><h4>{t('Maklumat Permohonan','Application Information')}</h4><dl className="catalogue-facts">
        {fact(t('Saluran permohonan','Application channel'),f.applicationChannel)}{fact(t('Kaedah permohonan','Application method'),f.applicationMethod)}{fact(t('Tempoh permohonan','Application period'),f.applicationPeriod)}
        {fact(t('Status permohonan','Application status'),course.applicationStatus==='UNKNOWN'?null:course.applicationStatus)}</dl>
        {safeUrl(f.applicationUrl)&&<a href={f.applicationUrl} target="_blank" rel="noreferrer">{t('Laman permohonan rasmi','Official application website')}</a>}
        {f.applicationInstructions&&<p>{f.applicationInstructions}</p>}</section>
    </div>
    <section className="course-section course-requirements"><h4>{t('Syarat Kemasukan','Entry Requirements')}</h4>
      {course.admission&&<AdmissionNote review={course.admission} expanded t={t}/>}
      {course.admission?.status!=='NOT_VERIFIED'&&<ProgrammeRequirementsViewer course={course} t={t}/>}
      <details><summary>{t('Persediaan akademik','Academic preparation')}</summary><Preparation value={course.preparation} t={t}/></details>
      {course.unverifiedRequirements>0&&<p>{t('Sebahagian rekod syarat masih belum disahkan dan tidak dipaparkan sebagai syarat rasmi.','Some requirement records remain unverified and are not displayed as official conditions.')}</p>}
    </section>
    <section className="course-section"><h4>{t('Maklumat Rasmi','Official Information')}</h4>
      <p>{t('Kelulusan paparan EduPath','EduPath display approval')}: {course.approvalStatus} · {t('Bukan kelulusan kemasukan universiti','Not university admission approval')}</p>
      <p>{t('Sesi','Session')}: {course.academicSession||missing} · {t('Penawaran disahkan','Offering verified')}: {course.verifiedAt?new Date(course.verifiedAt).toLocaleDateString('en-MY'):missing}</p>
      <a href={safeUrl(course.source?.url)} target="_blank" rel="noreferrer">{course.source?.title||t('Sumber rasmi','Official source')}</a>
      {safeUrl(course.identityEvidence?.sourceUrl)&&<p><a href={safeUrl(course.identityEvidence.sourceUrl)} target="_blank" rel="noreferrer">{t('Sumber kod dan identiti program','Programme code and identity source')}</a>{course.identityEvidence.sourcePages!=null&&<> · {t('Halaman','Pages')}: {course.identityEvidence.sourcePages}</>}</p>}
      {Object.keys(course.provenance).length>0&&<details><summary>{t('Bukti setiap butiran tambahan','Evidence for additional details')}</summary><ul>{Object.entries(course.provenance).map(([key,e])=><li key={key}>{fieldLabels[key]?t(...fieldLabels[key]):key} · <a href={safeUrl(e.sourceUrl)} target="_blank" rel="noreferrer">{e.sourceTitle}</a> · {new Date(e.verifiedAt).toLocaleDateString('en-MY')}{e.sessionBasis==='UNDATED_OFFICIAL_POLICY'&&' · '+t('Dasar tanpa sesi khusus','Policy without a specific session')}</li>)}</ul></details>}
      {!!course.nextSteps?.length&&<details><summary>{t('Hubungan laluan seterusnya','Programme progression links')}</summary>{course.nextSteps.map(r=><div key={r.id}><h4>{r.toOffering.programme.name}</h4><p>{r.conditions.officialText}</p><a href={safeUrl(r.sourceUrl)} target="_blank" rel="noreferrer">{t('Bukti laluan','Progression evidence')}</a></div>)}</details>}
      <p>{t('Butiran semasa daripada MySQL; sejarah keputusan cadangan tidak diubah.','Current details from MySQL; historical recommendation decisions are unchanged.')}</p>
      <button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Muat semula butiran','Refresh details')}</button>
    </section>
  </div>;
}
