import { useEffect, useReducer, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { useEducationLanguage } from './useEducationLanguage';
import { ACTIVE_STUDENT_FIELDS, scopeName } from '../shared/studentScope.js';
import { RequirementRecord } from './ProgrammeRequirementsViewer';
import { useCoursePreviewCapability } from './CoursePreviewEntry';
import { initialCoursePreview, coursePreviewReducer, coursePreviewRequest, coursePreviewPath, selectedCourseOffering } from './coursePreviewModel.js';
import './course-preview.css';
import CourseRoadmapActions from './CourseRoadmapActions';

const fieldLabels = { campus: ['Kampus', 'Campus'], duration: ['Tempoh', 'Duration'], studyMode: ['Mod pengajian', 'Study mode'],
  description: ['Penerangan', 'Description'], department: ['Jabatan', 'Department'], intake: ['Pengambilan', 'Intake'],
  campusLocation: ['Lokasi kampus', 'Campus location'], campusState: ['Negeri', 'State'], campusUrl: ['Pautan kampus', 'Campus link'],
  creditUnits: ['Kredit', 'Credits'], structure: ['Struktur', 'Structure'], applicationChannel: ['Saluran permohonan', 'Application channel'],
  applicationUrl: ['Pautan permohonan', 'Application link'], applicationMethod: ['Cara permohonan', 'Application method'],
  applicationPeriod: ['Tempoh permohonan', 'Application period'], applicationInstructions: ['Panduan permohonan', 'Application instructions'] };
const levelName = (level, t) => level === 'DIPLOMA' ? 'Diploma' : t('Sarjana muda', 'Bachelor degree');
export const experimentLabel = (value, t) => ({
  HIGHER_RECORDED_FOUNDATION: t('Asas direkodkan lebih tinggi — eksperimen', 'Higher recorded foundation — experimental'),
  MIXED_FOUNDATION: t('Asas bercampur — eksperimen', 'Mixed foundation — experimental'),
  PREPARATION_FOCUS: t('Fokus persediaan — eksperimen', 'Preparation focus — experimental'),
  STRONG_FOUNDATION: t('Asas kukuh — eksperimen FYP', 'Strong foundation — FYP experiment'),
  DEVELOPING_FOUNDATION: t('Asas sedang berkembang — eksperimen FYP', 'Developing foundation — FYP experiment'),
  PREPARATION_PRIORITY: t('Keutamaan persediaan — eksperimen FYP', 'Preparation priority — FYP experiment')
}[value] || t('Belum boleh diranking', 'Not currently rankable'));
export function evidenceName(status, t) {
  return status === 'VERIFIED_REFERENCE' || status === 'VERIFIED' ? t('Rujukan disahkan dalam katalog', 'Reference verified in catalogue')
    : status === 'MISSING' ? t('Belum tersedia', 'Not available') : t('Rujukan — belum disahkan sepenuhnya', 'Reference — not fully verified');
}
export function MissingEvidence({ offering, t, compact=false }) {
  if(compact){
    const groups=Object.groupBy(Object.entries(offering.factEvidence||{}),([,value])=>value.status);
    return Object.entries(groups).map(([status,entries])=><p key={status}>
      <strong>{evidenceName(status,t)}: </strong>
      {entries.map(([key])=>fieldLabels[key]?t(...fieldLabels[key]):t('Maklumat tambahan','Additional information')).join(', ')}
    </p>);
  }
  const missing = Object.entries(offering.factEvidence || {}).filter(([, v]) => v.status !== 'VERIFIED_REFERENCE');
  return <details className="cp-evidence"><summary>{t('Maklumat belum lengkap / belum disahkan', 'Missing / unverified information')}</summary>
    <p>{t('Persediaan akademik khusus kursus belum disemak. Tiada skor kesesuaian dikira.', 'Course-specific academic preparation has not been reviewed. No suitability score is calculated.')}</p>
    {!!missing.length && <ul>{missing.map(([key, v]) => <li key={key}>{fieldLabels[key] ? t(...fieldLabels[key]) : t('Maklumat tambahan', 'Additional information')}: {evidenceName(v.status, t)}</li>)}</ul>}
    {(offering.missingEvidence || []).some(s => s.startsWith('REQUIREMENTS_')) && <p>{t('Syarat mungkin separa atau belum disahkan sepenuhnya. Semak sumber rasmi.', 'Requirements may be partial or not fully verified. Check the official source.')}</p>}
  </details>;
}
export function CoursePreviewCard({ course, selection, onSelect, t }) {
  const chosen = selection?.programmeId === course.programmeId;
  const { offering: selected } = selectedCourseOffering({ courses: [course] }, selection);
  const others = (course.offerings || []).filter(o => o.offeringId !== selected?.offeringId);
  return <article className={'cp-card' + (chosen ? ' cp-selected' : '')} data-course-id={course.programmeId}>
    <p className="cp-university">{course.university?.name || course.university?.code || t('Universiti belum tersedia', 'University unavailable')}</p>
    <h3>{course.name || t('Nama kursus belum tersedia', 'Course name unavailable')}</h3>
    <p>{t('Kod rasmi', 'Official code')}: <strong>{course.officialCode || '—'}</strong> · {levelName(course.level, t)}</p>
    {course.experimental && <section className="cp-notice" data-experimental-status={course.experimental.status}>
      <strong>{experimentLabel(course.experimental.label, t)}</strong>
      {course.experimental.equalPredictionCount>1 && <p>{t('Ramalan model yang sama dikongsi oleh', 'The same model prediction is shared by')} {course.experimental.equalPredictionCount} {t('program. Susunan kod/nama hanyalah paparan, bukan kelebihan akademik.', 'programmes. Code/name ordering is for display, not academic advantage.')}</p>}
      {course.experimental.ranked ? <>
        <p>{t('Berdasarkan gred direkodkan bagi topik rujukan', 'Based on recorded grades for reference topics')}: {course.experimental.relevantRecordedGrades.map(r => `${r.subject}: ${r.grade}`).join(' · ')}</p>
        {course.experimental.assumptionStatus === 'RESEARCH_ASSUMPTION' && <p>{t('Penekanan subjek ialah andaian penyelidikan, bukan keperluan rasmi universiti. Label latihan dijana oleh dasar simulasi, bukan penilaian individu oleh pakar.', 'Subject emphasis is a research assumption, not an official university requirement. Training labels were generated by a simulation policy, not individual expert reviews.')}</p>}
        <p>{t('Ramalan hanya untuk penawaran', 'Prediction only for offering')} #{course.experimental.recommendedOfferingId}: {course.offerings.find(o=>o.offeringId===course.experimental.recommendedOfferingId)?.facts?.campus || t('Kampus tidak dinyatakan', 'Campus unspecified')}. {t('Pemetaan draf; bukan keputusan kelayakan masuk.', 'Draft mapping; not an admission decision.')}</p>
        <button type="button" className="cp-button" onClick={()=>onSelect(course.programmeId,course.experimental.recommendedOfferingId)}>{t('Pilih penawaran cadangan ini', 'Select this suggested offering')}</button>
        <details><summary>{t('Bukti dan batasan eksperimen', 'Experimental evidence and limitations')}</summary>
          <p>{t('Label latihan adalah sintetik. Fokus ulang kaji topik berkaitan, bukan mengejar syarat minimum Tingkatan 3 yang direka. Penawaran lain mungkin tidak mempunyai pemetaan yang sama.', 'Training labels are synthetic. Review the related topics; there is no official minimum Form 3 grade implied. Other offerings may not have the same mapping.')}</p>
          <ul>{course.experimental.sources?.map(s=><li key={s.id}><a href={s.url} target="_blank" rel="noreferrer">{s.id}</a> — {s.locator}</li>)}</ul>
          <p>{t('Bukti ini masih memerlukan semakan manusia dan pengesahan kampus/sesi.', 'This evidence still needs human review and campus/session confirmation.')}</p>
        </details>
      </> : <p>{course.experimental.status === 'MISSING_MAPPED_GRADES' ? t('Gred subjek berkaitan belum lengkap; ini bukan kegagalan. Anda masih boleh memilih kursus ini.', 'Relevant grades are incomplete; this is not failure. You can still choose this course.') : t('Bukti kursus atau model belum mencukupi untuk ranking. Kursus ini kekal boleh dipilih.', 'Course evidence or the model is insufficient for ranking. This course remains selectable.')}</p>}
    </section>}
    {course.programmeReference?.duration && <details className="cp-programme-reference"><summary>{t('Rujukan umum program', 'General programme reference')}</summary><p>{t('Tempoh peringkat program', 'Programme-level duration')}: {course.programmeReference.duration}</p><p>{t('Belum disahkan untuk penawaran kampus tertentu. Jangan anggap tempoh ini terpakai kepada pilihan anda.', 'Not confirmed for a particular campus offering. Do not assume this duration applies to your selection.')}</p></details>}
    <button type="button" className="cp-button" aria-pressed={chosen} onClick={() => onSelect(course.programmeId, null)}>
      {chosen ? t('Kursus dipilih', 'Course selected') : t('Pilih kursus ini', 'Select this course')}</button>
    <label>{t('Pilih penawaran kampus', 'Select campus offering')}
      <select disabled={!chosen} value={chosen ? selection.offeringId ?? '' : ''} onChange={e => onSelect(course.programmeId, e.target.value ? Number(e.target.value) : null)}>
        <option value="">{t('Pilih penawaran secara jelas', 'Choose an offering explicitly')}</option>
        {(course.offerings || []).map(o => <option key={o.offeringId} value={o.offeringId}>{o.facts?.campus || t('Kampus belum tersedia', 'Campus unavailable')} · {o.academicSession || t('Sesi tidak dinyatakan', 'Session unspecified')} · {o.facts?.studyMode || t('Mod tidak dinyatakan', 'Mode unspecified')}</option>)}
      </select>
    </label>
    {selected ? <section className="cp-offering-selected" data-selected-offering-id={selected.offeringId}>
      <h4>{t('Penawaran dipilih', 'Selected offering')}</h4>
      <OfferingDetails key={selected.offeringId} offering={selected} course={course} t={t}/>
    </section> : <p>{t('Tiada penawaran dipilih. Pilih kursus dan kampus untuk melihat butiran pilihan anda.', 'No offering selected. Choose a course and campus to see your selection details.')}</p>}
    {!!others.length && <details className="cp-other-offerings" key={selected?.offeringId ?? 'none'}><summary>{selected ? t('Penawaran lain — bukan pilihan anda', 'Other offerings — not selected') : t('Penawaran yang tersedia', 'Available offerings')} ({others.length})</summary>
      {others.map(o => <details className="cp-offering-alternative" key={o.offeringId}><summary>{o.facts?.campus || t('Kampus belum tersedia', 'Campus unavailable')} · {o.facts?.studyMode || t('Mod tidak dinyatakan', 'Mode unspecified')} · {o.academicSession || t('Sesi tidak dinyatakan', 'Session unspecified')}</summary><OfferingDetails offering={o} course={course} t={t}/></details>)}
    </details>}
  </article>;
}
export function OfferingFacts({ offering: o, t }) {
  return <div className="cp-offering-facts" data-facts-offering-id={o.offeringId}>
    <h4>{o.facts?.campus || t('Kampus belum tersedia', 'Campus unavailable')}</h4>
    <p>{t('Mod pengajian', 'Study mode')}: {o.facts?.studyMode || t('Belum tersedia', 'Not available')} <small>({evidenceName(o.factEvidence?.studyMode?.status, t)})</small></p>
    <p>{t('Tempoh penawaran ini', 'Duration for this offering')}: {o.facts?.duration || t('Belum tersedia', 'Not available')} <small>({evidenceName(o.factEvidence?.duration?.status, t)})</small></p>
    <p>{t('Sesi rujukan', 'Reference session')}: {o.academicSession || t('Tidak dinyatakan — bukan pengesahan pengambilan semasa', 'Unspecified — not current-intake confirmation')}</p>
  </div>;
}
export function OfferingDetails({ offering: o, course, t }) {
  return <section className="cp-offering" data-offering-id={o.offeringId}>
      <OfferingFacts offering={o} t={t}/>
      <p className="cp-status">{evidenceName(o.verificationStatus, t)}</p>
      <MissingEvidence offering={o} t={t} />
      <details className="cp-requirements"><summary>{t('Syarat rasmi / rujukan mengikut laluan', 'Official / reference requirements by route')}</summary>
        <p>{t('Laluan kelayakan berikut ialah alternatif, bukan syarat yang perlu digabungkan. Ini bukan keputusan kelayakan masuk anda.', 'The following qualification routes are alternatives, not conditions to combine. This is not your admission eligibility decision.')}</p>
        {o.requirements?.length ? o.requirements.map(r => <div key={r.id} data-requirement-route={r.qualificationRoute}>
          <h4>{r.qualificationRoute} · {r.scope==='GENERAL'?t('Am','General'):r.scope==='PROGRAMME_SPECIFIC'?t('Khas program','Programme-specific'):t('Rujukan','Reference')} · {evidenceName(r.verificationStatus, t)}</h4>
          <RequirementRecord requirement={r} provider={course.university?.code || course.provider?.code} t={t} />
        </div>) : <p>{t('Syarat kemasukan belum tersedia.', 'Entry requirements are not available.')}</p>}
      </details>
    </section>;
}

export function CoursePreviewView({ state, capability, language, setLanguage, onMode, onChange, onSelect, onRetry, onRefresh }) {
  const t = (bm, en) => language === 'bm' ? bm : en, data = state.data;
  const disabled = !capability.loading && !capability.error && !capability.enabled || state.error?.code === 'COURSE_PREVIEW_DISABLED';
  const { course: selectedCourse, offering: selectedOffering } = selectedCourseOffering(data, state.selection);
  const statuses = {
    ASSESSMENT_REQUIRED: ['Lengkapkan Penilaian Kerjaya untuk mod ini. Anda masih boleh menggunakan mod pilihan sendiri.', 'Complete your Career Assessment for this mode. You can still use Custom mode.'],
    ASSESSMENT_UNAVAILABLE: ['Keputusan penilaian terkini tidak lengkap atau tidak sah. Ambil penilaian semula atau pilih mod sendiri.', 'The latest assessment is incomplete or invalid. Retake it or use Custom mode.'],
    NO_COURSES: ['Tiada kursus bersumber yang tersedia bagi bidang dan tahap ini. Cuba tahap atau bidang lain.', 'No evidenced courses are available for this field and level. Try another level or field.']
  };
  return <div className="course-preview" lang={language === 'bm' ? 'ms' : 'en'}>
    <header className="cp-header"><div><h1>{t('Teroka Pilihan Kursus', 'Explore Course Options')}</h1><p>{t('Pilih kursus, jana roadmap dan simpan apabila bersedia. Sejarah lama tidak berubah.', 'Choose a course, generate a roadmap and save when ready. Existing history stays unchanged.')}</p></div>
      <div className="cp-languages">{['bm', 'en'].map(l => <button type="button" key={l} aria-pressed={l === language} onClick={() => setLanguage(l)}>{l === 'bm' ? 'Bahasa Melayu' : 'English'}</button>)}</div>
    </header>
    <Link to="/student/roadmap">{t('Kembali ke Peta Laluan Pendidikan', 'Back to Education Roadmap')}</Link>
    {capability.loading ? <p role="status">{t('Menyemak ketersediaan…', 'Checking availability…')}</p> : disabled ? <section className="cp-notice"><h2>{t('Pratonton belum diaktifkan', 'Preview is not enabled')}</h2><p>{t('Gunakan Education Roadmap sedia ada. Tiada pilihan baharu disimpan.', 'Use the existing Education Roadmap. No new selections have been saved.')}</p><button type="button" onClick={onRetry}>{t('Semak semula', 'Check again')}</button></section> : capability.error ? <div role="alert"><p>{t('Ketersediaan tidak dapat disemak.', 'Unable to check availability.')}</p><button type="button" onClick={onRetry}>{t('Cuba semula', 'Retry')}</button></div> : <>
      <section className="cp-controls">
        <fieldset><legend>{t('Cara memilih bidang', 'How to choose a field')}</legend><div className="cp-modes">
          {['ASSESSMENT', 'CUSTOM'].map(mode => <button type="button" key={mode} aria-pressed={state.mode === mode} onClick={() => onMode(mode)}>{mode === 'ASSESSMENT' ? t('Daripada Penilaian Kerjaya', 'From Career Assessment') : t('Bina Roadmap Sendiri', 'Create Custom Roadmap')}</button>)}
        </div></fieldset>
        <div className="cp-fields">{state.mode === 'CUSTOM' ? <label>{t('Bidang pilihan', 'Chosen field')}<select value={state.field} onChange={e => onChange({ field: e.target.value })}><option value="">{t('Pilih bidang', 'Choose a field')}</option>{ACTIVE_STUDENT_FIELDS.map(f => <option key={f} value={f}>{scopeName(f, language)}</option>)}</select></label>
          : <p>{t('Menggunakan penilaian 15 soalan terkini yang lengkap. Bidang minat ditentukan oleh pelayan, bukan skor akademik hybrid.', 'Uses your latest completed 15-question assessment. The server resolves your interest field, without hybrid academic scoring.')}</p>}
          <label>{t('Tahap destinasi', 'Destination level')}<select value={state.level} onChange={e => onChange({ level: e.target.value })}><option value="BACHELOR_DEGREE">{t('Sarjana muda', 'Bachelor degree')}</option><option value="DIPLOMA">Diploma</option></select></label>
        </div>
        {state.mode === 'CUSTOM' && !state.field && <p>{t('Pilih satu bidang. Penilaian Kerjaya tidak diperlukan.', 'Choose a field. Career Assessment is not required.')}</p>}
      </section>
      <p className="cp-notice">{state.experimentalRanking ? t('Eksperimen: sehingga tiga program berdasarkan ramalan pokok terlatih menggunakan label sintetik dan pemetaan kurikulum draf. Kelas yang sama dianggap seri, bukan ranking lebih baik. Syarat kemasukan hanyalah rujukan; anda bebas memilih kursus lain.', 'Experiment: up to three programmes based on trained-tree predictions using synthetic labels and draft curriculum mappings. Equal classes are ties, not evidence of a better rank. Admission requirements are reference only; you remain free to choose other courses.') : t('Sehingga tiga kursus sepadan bidang dipaparkan mengikut susunan tetap, bukan ranking akademik. Tiada skor kesesuaian atau kategori kesediaan. Gred Tingkatan 3 tidak menentukan kelayakan universiti.', 'Up to three field-matched courses appear in a stable display order, not an academic ranking. No suitability scores or readiness categories. Form 3 grades do not establish university eligibility.')}</p>
      {state.loading && <p role="status">{t('Memuatkan pilihan kursus…', 'Loading course options…')}</p>}
      {state.error && <div role="alert"><p>{state.error.status === 401 ? t('Sesi tamat. Log masuk semula.', 'Session expired. Sign in again.') : state.error.status === 403 ? t('Akses pelajar diperlukan.', 'Student access is required.') : t('Pratonton gagal dimuatkan. Cuba semula; pilihan lama telah dikosongkan.', 'Unable to load the preview. Retry; the old selection has been cleared.')}</p><button type="button" onClick={onRefresh}>{t('Cuba semula', 'Retry')}</button></div>}
      {data && <>
        {statuses[data.status] && <p role="status" className="cp-notice">{t(...statuses[data.status])}</p>}
        {['ASSESSMENT_REQUIRED', 'ASSESSMENT_UNAVAILABLE'].includes(data.status) && <Link to="/student/career-assessment">{t('Buka Penilaian Kerjaya', 'Open Career Assessment')}</Link>}
        {data.selection?.topFields?.length > 1 && <fieldset className="cp-ties"><legend>{t('Bidang minat tertinggi yang seri — pilih satu', 'Equally highest-interest fields — choose one')}</legend>{data.selection.topFields.map(f => <label key={f}><input type="radio" name="interest-tie" value={f} checked={state.tieField === f} onChange={() => onChange({ tieField: f })} />{scopeName(f, language)}</label>)}</fieldset>}
        {data.selection?.field && <h2>{scopeName(data.selection.field, language)}</h2>}
        {data.academicEvidence && <section className="cp-grades"><h2>{t('Gred Tingkatan 3 yang disimpan', 'Saved Form 3 grades')}</h2><p>{t('Direkodkan secara berasingan; bukan padanan dengan syarat SPM.', 'Shown separately; not compared with SPM entry requirements.')}</p>
          {data.academicEvidence.results?.length ? <ul>{data.academicEvidence.results.map(r => <li key={r.resultId}>{r.subjectName || r.subjectCode || t('Subjek tidak dinyatakan', 'Subject unspecified')}: <strong>{r.grade ?? t('Belum tersedia', 'Not available')}</strong></li>)}</ul> : <p>{t('Tiada gred disimpan. Anda masih boleh meneroka rujukan kursus.', 'No saved grades. You can still explore course references.')}</p>}
          {!!data.academicEvidence.issues?.length && <p>{t('Sesetengah rekod tidak lengkap atau tidak sah. Semak Keputusan Akademik.', 'Some records are incomplete or invalid. Review Academic Results.')}</p>}
          <Link to="/student/academic-results">{t('Urus Keputusan Akademik', 'Manage Academic Results')}</Link>
        </section>}
        {data.ranking && <section aria-live="polite"><h2>{t('Cadangan eksperimen', 'Experimental recommendations')} ({data.courses.length}/3)</h2><p>{data.ranking.modelInvoked ? t('Model terlatih telah digunakan. Ini bukan pengesahan pendidikan atau kebarangkalian kemasukan.', 'The trained model was invoked. This is not educational validation or an admission probability.') : t('Tiada ramalan disokong tersedia. Bukti gred/kursus mungkin belum lengkap, atau model tidak tersedia. Teroka pilihan di bawah.', 'No supported predictions are available. Grade/course evidence may be incomplete, or the model may be unavailable. Explore the options below.')}</p></section>}
        {data.ranking?.top3BoundaryTie && <p className="cp-notice">{t('Lebih daripada tiga program berkongsi ramalan yang sama. Tiga kad ini hanyalah subset paparan; teroka program lain yang seri di bawah.', 'More than three programmes share the same prediction at the display boundary. These three cards are only a display subset; explore the other tied programmes below.')}</p>}
        {data.ranking?.modelVersion === 'five-field-v1' && <p className="cp-notice" data-five-field-pilot>{t('Eksperimen FYP lima bidang meliputi 13 pasangan program/penawaran sahaja, bukan seluruh katalog. Dalam bidang dan tahap ini, ramalan tersedia untuk', 'The five-field FYP experiment covers only 13 programme/offering pairs, not the full catalogue. In this field and level, predictions are available for')} {data.ranking.rankableProgrammes} / {data.ranking.candidateProgrammes} {t('program. ICT dan Perakaunan mempunyai maksimum dua ijazah pilot.', 'programmes. ICT and Accounting have at most two pilot degrees.')}</p>}
        <div className="cp-courses">{(data.courses || []).slice(0, 3).map(c => <CoursePreviewCard key={c.programmeId} course={c} selection={state.selection} onSelect={onSelect} t={t} />)}</div>
        {!!data.browseCourses?.length && <details className="cp-browse"><summary>{t('Teroka dan pilih kursus lain dalam bidang ini', 'Explore and select other courses in this field')} ({data.browseCourses.length})</summary><p>{t('Tiada ranking tidak bermaksud tidak sesuai. Syarat kekal sebagai rujukan masa hadapan.', 'Unranked does not mean unsuitable. Requirements remain future references.')}</p><div className="cp-courses">{data.browseCourses.map(c=><CoursePreviewCard key={c.programmeId} course={c} selection={state.selection} onSelect={onSelect} t={t}/>)}</div></details>}
        {data.hasMore && <p>{t('Pilihan lain tersedia dalam katalog.', 'Other options are available in the catalogue.')} <Link to="/student/universities">{t('Lihat Universiti', 'View Universities')}</Link></p>}
        {selectedCourse && <section className="cp-selection" aria-live="polite" data-selection-programme-id={selectedCourse.programmeId} data-selection-offering-id={selectedOffering?.offeringId}><h2>{t('Pilihan pratonton anda', 'Your preview selection')}</h2><p>{selectedCourse.name}</p>{selectedOffering ? <OfferingFacts offering={selectedOffering} t={t}/> : <p>{t('Pilih penawaran kampus untuk melengkapkan pilihan.', 'Choose a campus offering to complete your selection.')}</p>}<p>{t('Pilihan tidak disimpan secara automatik. Gunakan Jana Roadmap kemudian Simpan Roadmap.', 'Selection is not saved automatically. Use Generate Roadmap, then Save Roadmap.')}</p></section>}
        {selectedOffering && <CourseRoadmapActions key={`${data.revision}-${selectedCourse.programmeId}-${selectedOffering.offeringId}`} request={coursePreviewRequest(state)} previewRevision={data.revision} selection={state.selection} t={t}/>}
        <button type="button" className="cp-button" onClick={onRefresh}>{t('Muat semula data terkini', 'Refresh latest data')}</button>
      </>}
    </>}
  </div>;
}

function CoursePreviewController({ mode, onMode, capability, onRetry }) {
  const { token } = useAuth(), [language, setLanguage] = useEducationLanguage();
  const [refresh, setRefresh] = useState(0);
  const [state, dispatch] = useReducer(coursePreviewReducer, mode, value=>({
    ...initialCoursePreview(value), experimentalRanking:capability.legacyPreviewRanking===true
  }));
  const sequence = useRef(0);
  useEffect(() => {
    if (!capability.enabled || capability.loading || capability.error) return;
    const body = coursePreviewRequest(state);
    if (!body) return;
    let active = true;
    const id = ++sequence.current;
    dispatch({ type: 'START', id });
    api('/student/course-recommendations/preview', { token, method: 'POST', body })
      .then(({ preview }) => { if (active) dispatch({ type: 'RESULT', id, data: preview }); })
      .catch(error => { if (active) dispatch({ type: 'ERROR', id, error }); });
    return () => { active = false; };
  }, [token, capability.enabled, capability.loading, capability.error, state.mode, state.field, state.tieField, state.level, state.experimentalRanking, refresh]);
  useEffect(() => {
    const refreshOnFocus = () => setRefresh(n => n + 1);
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, []);
  return <CoursePreviewView state={state} capability={capability} language={language} setLanguage={setLanguage} onMode={onMode}
    onChange={values => { sequence.current++; dispatch({ type: 'CHANGE', values }); }}
    onSelect={(programmeId, offeringId) => dispatch({ type: 'SELECT', programmeId, offeringId })}
    onRetry={onRetry} onRefresh={() => {
      // An assessment can change in another tab while a tied-field preview is
      // open. Retry must resolve the latest top fields, not resend a stale tie.
      if (state.error?.code === 'COURSE_PREVIEW_FIELD_NOT_TOP_INTEREST') {
        sequence.current++; dispatch({ type: 'CHANGE', values: { tieField: '' } });
      }
      setRefresh(n => n + 1);
    }} />;
}
export function CoursePreview({capability, onRetry}) {
  const [search, setSearch] = useSearchParams(), mode = search.get('mode') === 'ASSESSMENT' ? 'ASSESSMENT' : 'CUSTOM';
  return <CoursePreviewController key={mode+':'+Boolean(capability.legacyPreviewRanking)} mode={mode} capability={capability} onRetry={onRetry} onMode={next => setSearch(coursePreviewPath(next).split('?')[1])} />;
}

// Direct /student/course-preview links still perform their own capability check.
export default function StandalonePreview() {
  const {token}=useAuth();
  const [retry,setRetry]=useState(0);
  const capability=useCoursePreviewCapability(token,retry);
  return <CoursePreview capability={capability} onRetry={()=>setRetry(n=>n+1)}/>;
}
