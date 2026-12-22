import {useId,useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {programmeDuration} from './studentProgramme.js';
import {useProgrammeDisclosure} from './ProgrammeDisclosureGroup';
import ProgrammeRequirementsViewer from './ProgrammeRequirementsViewer';
import './catalogue.css';
import {UniversityLogo} from './UniversityMedia.jsx';
import {universityAsset} from './universityAssets.js';

export default function StudentProgrammeView({ course, savedName, loading = false, error = false, onRetry, institutionLabel, showUniversityLogo = false, t = (bm, en) => en }) {
  const group=useProgrammeDisclosure(), id=useId(), [localOpen,setLocalOpen]=useState(false);
  const open=group?group.openId===id:localOpen;
  const toggle=()=>group?group.setOpenId(open?null:id):setLocalOpen(v=>!v);
  const unavailable = t('Tidak tersedia', 'Not available');
  const duration = programmeDuration(course, t);
  const campuses = [...new Set((course?.campuses||[]).filter(c=>c.name).map(c=>[c.name,c.studyMode].filter(Boolean).join(' · ')))];
  const relatedDurations=(course?.relatedOfferings||[]).filter(r=>r.duration);
  const universityCode=course?.programme?.provider?.code || course?.programme?.university?.universityCode;
  return <article className="student-programme-card course-section programme-sheet" data-offering-id={course?.id}>
    <div data-programme-field="name"><h3>{course?.programme?.name || savedName || unavailable}</h3></div>
    <p className="programme-provider">{showUniversityLogo&&universityAsset(universityCode)&&<UniversityLogo code={universityCode} compact/>}{universityCode || course?.programme?.provider?.name || unavailable}</p>
    <dl className="student-programme-facts">
      <div data-programme-field="campus"><dt>{institutionLabel || t('Kampus', 'Campus')}</dt><dd>{course?.facts?.campus || (campuses.length ? <>{campuses.join('; ')}<small className="student-campus-context">{t('Kampus pada penawaran berkaitan; semak sumber untuk sesi anda.','Campuses recorded on related offerings; check the source for your session.')}</small></> : unavailable)}</dd></div>
      <div data-programme-field="duration"><dt>{t('Tempoh Pengajian', 'Duration')}</dt><dd>{duration || (relatedDurations.length?<><ul className="student-duration-references">{relatedDurations.map(r=><li key={r.offeringId}>{programmeDuration({facts:{duration:r.duration}},t)}{[r.academicSession,r.campus,r.studyMode].filter(Boolean).length>0&&` (${[r.academicSession,r.campus,r.studyMode].filter(Boolean).join(' · ')})`}</li>)}</ul><small className="student-campus-context">{t('Tempoh pada penawaran berkaitan, bukan pengesahan tempoh penawaran ini.','Durations recorded for related offerings, not a confirmed duration for this offering.')}</small></>:unavailable)}</dd></div>
    </dl>
    <div data-programme-field="requirements"><button type="button" className="programme-disclosure" aria-expanded={open} aria-controls={id} onClick={toggle}>{open?t('Tutup Syarat','Hide Requirements'):t('Lihat Syarat','View Requirements')}<ChevronDown size={16}/></button>
      {open&&<div id={id} className="programme-expanded">
      {loading ? <p role="status">{t('Memuatkan…', 'Loading…')}</p> : error ? <p role="alert">{t('Maklumat program semasa tidak dapat dimuatkan.', 'Current programme information could not be loaded.')} {onRetry && <button className="button outline" onClick={onRetry}>{t('Cuba lagi', 'Retry')}</button>}</p> : <ProgrammeRequirementsViewer course={course} t={t}/>}
      </div>}
    </div>
    {loading && <p role="status">{t('Memuatkan maklumat program…', 'Loading programme information…')}</p>}
    {error && <p role="alert">{t('Buka Syarat Kemasukan untuk cuba lagi.', 'Open Entry Requirements to retry.')}</p>}
  </article>;
}
