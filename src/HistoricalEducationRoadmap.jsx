import {V2_VERSION} from '../shared/assessmentV2.js';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, BriefcaseBusiness, Building2, Download, GraduationCap, Languages, RefreshCcw, UserCircle2 } from 'lucide-react';
import { api } from './api';
import { useAuth } from './auth';
import { useEducationLanguage } from './useEducationLanguage';
import { historyCategoryName } from './AssessmentHistoryResult';
import { latestCompleted, roadmapModel } from './roadmapModel';
import { STUDY_FIELDS } from '../shared/assessment';
import './assessment.css';
import './roadmap.css';
import EducationDisclaimer from './EducationDisclaimer';
import StudentScopeNotice from './StudentScopeNotice';
import {catalogueFacts} from '../shared/catalogueCompleteness.js';
import {historyOutsideScope,supportedSubfields,scopeName,studentProgrammeAllowed} from '../shared/studentScope.js';
import StudentProgrammeCard from './StudentProgrammeCard';
import {UnifiedJourney} from './UnifiedRoadmap';
import CourseAnchoredJourney from './CourseAnchoredJourney';

export default function EducationRoadmap() {
  const { token } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [language, setLanguage] = useEducationLanguage();
  const t = (bm, en) => language === 'bm' ? bm : en;
  const name = (key) => historyCategoryName(key, language);
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    setState(null); setError(null);
    Promise.all([
      api(id ? '/student/recommendations/' + id : '/student/recommendations/latest', { token }),
      api('/student/academic-results', { token }),
      api('/student/assessments', { token })
    ]).then(([recommendation, academics, history]) => {
      if (active) setState({ ...recommendation, academics: academics.subjects, latest: latestCompleted(history.attempts) });
    }).catch((e) => { if (active) setError(e.status || 'NETWORK'); });
    return () => { active = false; };
  }, [id, token, reload]);
  const saved = state?.recommendation;
  const model = roadmapModel(saved);
  const analysis = state?.latest?.analysis;
  const stale = Boolean(saved && (state.recommendationNeedsRegeneration ||
    (state.latest && model.trace.assessmentAttemptId !== state.latest.id)));
  const missing = !state?.latest || state.academics.length < 3;
  function generate() { navigate('/student/roadmap'); }
  async function download() {
    try {
      const blob = await api('/student/recommendations/' + saved.id + '/download' + (saved.decisionTrace?.unifiedRoadmap?'?lang='+language:''), { token });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `EduPath-${saved.id}.pdf`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError(e.status || 'NETWORK'); }
  }
  const date = (value) => new Date(value).toLocaleString(language === 'bm' ? 'ms-MY' : 'en-MY');
  const unavailable = t('Belum direkodkan.', 'Not recorded.');
  const steps = [
    ['roadmap-profile', t('Tingkatan 3', 'Form 3')],
    ...(model.subjectPackage ? [['roadmap-package', t('Tingkatan 4 & 5: ', 'Form 4 & 5: ')+model.subjectPackage.name]] : []),
    ['roadmap-pathways', 'SPM'],
    ...(model.pathways.length ? [['roadmap-pathways', model.pathways.map((p) => p.name).join(t(' ATAU ', ' OR '))]] : []),
    ['roadmap-programmes', t('Sarjana Muda', "Bachelor's Degree")],
    ...(model.careers.length ? [['roadmap-careers', t('Pilihan kerjaya', 'Career options')]] : [])
  ];
  if (saved?.decisionTrace?.unifiedRoadmap) return <div className="ep-roadmap-shell course-preview" lang={language==='bm'?'ms':'en'}>
    <header className="ep-rm-hero cp-header">
      <img src="/images/roadmap-hero.webp" alt="" fetchPriority="high"/>
      <div className="ep-rm-hero-copy">
        <h1>{t('Peta Laluan Pendidikan','Education Roadmap')}</h1>
        <p>{t('Snapshot tersimpan','Saved snapshot')} · {date(saved.createdAt)}</p>
      </div>
      <div className="ep-why-actions">
        <div className="cp-languages">{['bm','en'].map(l=><button key={l} type="button" className="ep-rm-btn-secondary" aria-pressed={language===l} onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div>
        <button type="button" className="ep-rm-btn-primary" onClick={download}>PDF</button>
        <Link className="ep-rm-btn-secondary" to="/student/history">{t('Sejarah Cadangan','Recommendation History')}</Link>
      </div>
    </header>
    {error && <p className="ep-compare-alert" role="alert">{t('PDF tidak dapat dimuat turun.','PDF download failed.')}</p>}
    <UnifiedJourney snapshot={saved.decisionTrace.unifiedRoadmap} t={t} token={token} savedId={saved.id} onDownloadPdf={download}/>
  </div>;
  if (saved?.decisionTrace?.courseRoadmap) return <div className="career-module education-roadmap academic-journey"><div className="career-language"><button onClick={()=>setLanguage('bm')}>BM</button><button onClick={()=>setLanguage('en')}>EN</button></div><button className="button outline" onClick={download}>PDF</button><CourseAnchoredJourney snapshot={saved.decisionTrace.courseRoadmap} t={t} saved/></div>;
  if (saved?.decisionTrace?.roadmapSnapshot) return <Navigate to={'/student/roadmap?plan='+saved.id} replace/>;
  return <div className="career-module education-roadmap" lang={language === 'bm' ? 'ms' : 'en'}>
    <header className="career-header"><div><h1>{t('Peta Laluan Pendidikan', 'Education Roadmap')}</h1>
      <p>{t('Pelan pendidikan dan kerjaya berdasarkan rekod anda yang disimpan.', 'Your education and career plan based on saved records.')}</p></div>
      <div className="career-language" aria-label={t('Bahasa', 'Language')}><Languages size={18} />
        <button aria-pressed={language === 'bm'} onClick={() => setLanguage('bm')}>BM</button>
        <button aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button></div>
    </header>
    <EducationDisclaimer t={t}/>{saved&&historyOutsideScope(saved)&&<StudentScopeNotice historical/>}
    {error && <div className="form-error" role="alert">{error === 404
      ? t('Rekod ini tidak dijumpai dalam akaun anda.', 'This record was not found in your account.')
      : error === 422 ? t('Data akademik belum mencukupi untuk cabang ini. Semak sekurang-kurangnya tiga gred; cabang STEM memerlukan Matematik dan Sains. Tambah hanya subjek yang diambil atau rujuk kaunselor.', 'Academic data is insufficient for this branch. Check at least three grades; STEM needs Mathematics and Science. Add only subjects you study or consult your counsellor.')
        : t('Permintaan gagal. Semak sambungan atau sesi anda dan cuba lagi.', 'Request failed. Check your connection or session and retry.')}
      <button className="button outline" onClick={() => setReload((n) => n + 1)}>{t('Cuba Lagi', 'Retry')}</button>
      <Link to="/student/roadmap">{t('Pelan Terkini', 'Latest Plan')}</Link></div>}
    {notice && <div className="career-notice" role="status">{t('Pelan baharu disimpan. Sejarah terdahulu dikekalkan.', 'New plan saved. Previous history is preserved.')}</div>}
    {!state ? !error && <p role="status">{t('Memuatkan pelan…', 'Loading plan…')}</p> : <>
      <section id="roadmap-profile" className="panel career-panel">
        <h2><UserCircle2 size={22} /> {t('Ringkasan Profil Pelajar', 'Student Profile Summary')}</h2>
        <p>{t('Keputusan akademik semasa dan penilaian lengkap terkini; ini mungkin berbeza daripada input pelan lama yang dipilih.', 'Current saved grades and latest completed assessment; these may differ from the inputs of an older selected plan.')}</p>
        <div className="roadmap-grades">{state.academics.map((r) => <span key={r.id}>{r.name} <strong>{r.grade}</strong></span>)}</div>
        {!state.academics.length && <p>{t('Tiada gred disimpan.', 'No grades saved.')}</p>}
        <Link to="/student/academic-results">{t('Kemaskini Keputusan Akademik', 'Update Academic Results')}</Link>
        <dl className="history-overview"><div><dt>{t('Minat Utama', 'Primary Interest')}</dt><dd>{analysis?.primary ? name(analysis.primary) : unavailable}</dd></div>
          <div><dt>{t('Minat Kedua', 'Secondary Interest')}</dt><dd>{analysis?.secondary ? name(analysis.secondary) : t('Tiada minat kedua direkodkan.', 'No secondary interest recorded.')}</dd></div></dl>
        <h3>{t('Kekuatan Diri', 'Self-Reported Strengths')}</h3>
        {analysis?.skills?.length ? <ul className="career-skills">{analysis.skills.map((s) => <li key={s.answerId}>{s.text?.[language] || unavailable}</li>)}</ul> : <p>{unavailable}</p>}
        {state.latest && <p>{t('Penilaian terkini:', 'Latest assessment:')} {date(state.latest.completedAt)}</p>}
        <Link to="/student/career-assessment">{t('Penilaian Kerjaya dan Sejarah', 'Career Assessment and History')}</Link>
      </section>
      {missing && <div className="career-notice">{t('Lengkapkan maklumat berikut untuk menjana pelan baharu:', 'Complete the following to generate a new plan:')}
        <ul>{state.academics.length < 3 && <li><Link to="/student/academic-results">{t('Simpan sekurang-kurangnya tiga gred Tingkatan 3.', 'Save at least three Form 3 grades.')}</Link></li>}
          {!state.latest && <li><Link to="/student/career-assessment">{t('Lengkapkan Penilaian Kerjaya.', 'Complete Career Assessment.')}</Link></li>}</ul></div>}
      {stale && <div className="career-notice" role="status">{t('Profil akademik atau penilaian terkini berbeza daripada pelan ini. Jana pelan baharu untuk menggunakan data terkini; rekod ini tidak akan ditulis ganti.', 'Current grades or assessment differ from this plan. Generate a new plan to use current data; this record will not be overwritten.')}</div>}
      <div className="career-actions roadmap-actions">
        <button className="button primary" disabled={busy || missing} onClick={generate}><RefreshCcw size={18} />{busy ? t('Menjana…', 'Generating…') : t('Jana Pelan Baharu', 'Generate New Plan')}</button>
        <Link className="button outline" to="/student/history">{t('Sejarah Pelan', 'Plan History')}</Link>
        {saved && <><button className="button outline" onClick={download}><Download size={18} />{t('Muat Turun Laporan', 'Download Report')}</button>
          <button className="button outline" onClick={() => window.print()}>{t('Cetak', 'Print')}</button></>}
      </div>
      {!saved ? <p>{t('Belum ada pelan tersimpan. Selepas maklumat lengkap, pilih Jana Pelan Baharu.', 'No saved plan yet. Once your information is complete, choose Generate New Plan.')}</p> : <>
        <p>{t('Pelan dijana:', 'Plan generated:')} {date(saved.createdAt)} · #{saved.id}</p>
        <div className="career-notice">{t('Panduan masa depan sahaja. Gred Tingkatan 3 bukan bukti kelayakan semasa. Kemasukan bergantung pada keputusan SPM, kelayakan prauniversiti jika diperlukan dan syarat rasmi. Maklumat katalog perlu disahkan pentadbir.', 'Future guidance only. Form 3 grades do not establish current eligibility. Admission depends on actual SPM results, pre-university qualifications where required, and official requirements. Catalogue information needs administrator verification.')}</div>
        <section id="roadmap-package" className="panel career-panel">
          <h2><BookOpen size={22} /> {t('Pakej Subjek Tingkatan 4 & 5', 'Form 4 & 5 Subject Package')}</h2>
          <h3>{model.subjectPackage?.name || t('Tiada pakej sepadan dalam katalog.', 'No matching catalogue package.')}</h3>
          <ul className="career-skills">{(Array.isArray(model.subjectPackage?.subjects) ? model.subjectPackage.subjects : []).map((s) => <li key={s}>{s}</li>)}</ul>
          <p>{t('Mengapa dicadangkan:', 'Why suggested:')} {model.analysis?.primary ? name(model.analysis.primary) : (saved.interestAreas || []).join(', ')}.
            {' '}{t('Minat tersimpan memilih cabang bidang dan gred tersimpan menentukan laluan akademik. Minat kedua serta kemahiran kendiri memberi konteks penerokaan, bukan bukti kelayakan.', 'Saved interests select the field branch and saved grades determine the academic route. Secondary interests and self-reported skills provide exploration context, not evidence of eligibility.')}</p>
          <details><summary>{t('Penjelasan keputusan dan input asal', 'Decision explanation and original inputs')}</summary>
            <p>{t('Pokok keputusan berasaskan peraturan yang ditetapkan, bukan model pembelajaran mesin terlatih.', 'A predefined rule-based decision tree, not a trained machine-learning model.')}</p>
            <p>{t('Peraturan', 'Rule')}: {model.trace.profile || unavailable} · {t('Indeks gred STEM', 'STEM grade index')}: {model.trace.stemScore ?? '—'} · {t('Indeks gred keseluruhan', 'Overall grade index')}: {model.trace.academicAverage ?? '—'}</p>
            <p>{t('Indeks padanan', 'Alignment index')}: {saved.matchPercentage}% — {t('heuristik, bukan kebarangkalian kemasukan.', 'a heuristic, not admission probability.')}</p>
            {!model.trace.version && <p>{t('Rekod enjin terdahulu; jana pelan baharu untuk jejak keputusan lengkap.', 'Earlier-engine record; generate a new plan for a complete decision trace.')}</p>}
            <ul>{model.academics.map((r) => <li key={r.code}>{r.subject}: {r.grade}</li>)}</ul>
            {!model.academics.length && <p>{t('Input akademik asal tidak tersedia.', 'Original academic inputs are unavailable.')}</p>}
            {model.trace.warningCodes?.includes('LINKED_PATHWAY') && <p>{t('Laluan mengikut pautan program dalam katalog kerana laluan pilihan pokok tiada program sepadan.', 'The route follows the programme catalogue link because the tree’s preferred route has no matching programme.')}</p>}
          </details>
        </section>
        <section className="panel career-panel">
          <h2><GraduationCap size={22} /> {t('Perjalanan Pendidikan Anda', 'Your Education Journey')}</h2>
          <p>{t('Pilih peringkat untuk melihat butiran. Laluan selepas SPM ialah pilihan alternatif, bukan semua peringkat wajib.', 'Select a stage for details. Post-SPM routes are alternatives, not mandatory sequential stages.')}</p>
          <ol className="roadmap-timeline">{steps.map(([href, label], i) => <li key={i}><a href={'#' + href}><span>{i + 1}</span>{label}</a></li>)}</ol>
        </section>
        <section id="roadmap-pathways" className="panel career-panel"><h2>{t('Laluan Selepas SPM', 'Post-SPM Pathways')}</h2>
          <p>{t('Lengkapkan Tingkatan 4–5 dan SPM dahulu. Syarat laluan serta kemasukan ijazah perlu disahkan; jangan anggap SPM memberi kemasukan terus ke ijazah.', 'Complete Form 4–5 and SPM first. Route and degree entry conditions must be verified; do not assume SPM allows direct degree entry.')}</p>
          {model.pathways.length ? <ul>{model.pathways.map((p) => <li key={p.id}>{p.name} · {p.type}</li>)}</ul> : <p>{t('Tiada laluan sepadan direkodkan. Rujuk kaunselor.', 'No matching pathway is recorded. Consult your counsellor.')}</p>}
          {!!model.preUniversityOptions.length&&<details><summary>{t('Pilihan laluan dalam pelan ini','Pathway alternatives in this plan')}</summary><p>{t('Pilihan berikut ialah alternatif, bukan urutan wajib. Buka maklumat program untuk menyemak syarat laluan masing-masing.','These are alternatives, not compulsory sequential steps. Open programme information to explore each route’s conditions.')}</p><ul>{model.preUniversityOptions.map(o=><li key={o.id}><a href="#roadmap-programmes">{o.programme.name}</a></li>)}</ul></details>}
          {!!model.generalPathways.length&&<details><summary>{t('Laluan lain untuk diterokai — rujukan umum','Other pathways to explore — general references')}</summary><p>{t('Pilihan katalog ini bukan cadangan peribadi atau pengesahan kelayakan.','These catalogue options are not personalised recommendations or eligibility decisions.')}</p><ul>{model.generalPathways.map(p=><li key={p.id}>{p.name} · {p.type}</li>)}</ul></details>}
        </section>
        <section id="roadmap-courses" className="panel career-panel"><h2>{t('Bidang dan Kursus Dicadangkan', 'Suggested Fields and Courses')}</h2>
          <p>{t('Bidang penerokaan berdasarkan minat dalam pelan tersimpan, bukan pengesahan program ditawarkan.', 'Exploration fields based on interests in the saved plan, not confirmation of programme availability.')}</p>
          <div className="career-result-grid">{[model.analysis?.primary, model.analysis?.secondary].filter(category=>category&&(!model.trace.scopeVersion||supportedSubfields(category).length)).map((category) => <div key={category}><h3>{name(category)}</h3><ul>{(model.trace.scopeVersion?supportedSubfields(category).map(f=>scopeName(f,language)):(STUDY_FIELDS[category]?.[language] || [])).map((f) => <li key={f}>{f}</li>)}</ul></div>)}</div>
          <p>{t('Program sebenar yang sepadan dalam MySQL disenaraikan di bawah.', 'Actual matching MySQL programmes are listed below.')}</p>
        </section>
        <section id="roadmap-programmes" className="panel career-panel"><h2><Building2 size={22} /> {t('Program Universiti', 'University Programmes')}</h2>
          {!model.trace.catalogueVersion && <p className="career-notice">{t('Rekod pelan terdahulu. Jana pelan baharu untuk melihat pilihan katalog semasa.', 'Historical plan. Generate a new plan to see current catalogue options.')}</p>}
          <p>{t('Nama rasmi program, universiti, subjek dan kerjaya dikekalkan seperti dalam katalog MySQL.', 'Official programme, university, subject, and career names are retained as recorded in the MySQL catalogue.')}</p>
          {model.trace.verifiedOfferings?.length>0&&<p>{t('Pemilihan program ialah rekod pelan tersimpan; butiran kursus dan syarat di bawah dimuatkan semula daripada katalog semasa.','Programme selection belongs to the saved plan; course details and requirements below are loaded from the current catalogue.')}</p>}
          {model.trace.verifiedOfferings?.map(o => <div key={o.id}>{!studentProgrammeAllowed(o.programme)&&<p className="career-notice">{t('Butiran snapshot asal di bawah dikekalkan untuk sejarah; program ini tidak tersedia untuk cadangan baharu.','Original snapshot details below are retained for history; this programme is unavailable for new recommendations.')}</p>}<StudentProgrammeCard course={!studentProgrammeAllowed(o.programme)?{id:o.id,programme:o.programme,facts:catalogueFacts(o),requirements:o.requirements||[]}:undefined} offeringId={o.id} savedName={o.programme.name} t={t}/></div>)}
          {!model.programmes.length && !model.trace.verifiedOfferings?.length && <p>{t('Bidang pendidikan yang dicadangkan masih boleh diterokai. Tiada maklumat program lengkap yang sepadan tersedia dalam EduPath untuk bidang ini. Tiada program atau syarat direka.', 'The recommended educational field can still be explored. No matching complete programme information is currently available in EduPath for this field. No programme or requirement has been invented.')}</p>}
          {model.programmes.map(({ programme: p }) => <StudentProgrammeCard key={p.id} savedName={p.name} t={t}/>)}
        </section>
        <section id="roadmap-careers" className="panel career-panel"><h2><BriefcaseBusiness size={22} /> {t('Pilihan Kerjaya', 'Career Options')}</h2>
          <p>{t('Kerjaya daripada program yang sepadan dan rekod cadangan tersimpan. Pengajian berkaitan boleh menyokong penerokaan kerjaya ini; bukan jaminan pekerjaan.', 'Careers from matching programmes and the saved recommendation. Related studies can support exploring these careers; employment is not guaranteed.')}</p>
          <ul>{model.careers.map((c) => <li key={c}>{c}{model.programmes.some(({ programme: p }) => p.careers?.includes(c)) && <> — {model.programmes.filter(({ programme: p }) => p.careers?.includes(c)).map(({ programme: p }) => p.name).join(' / ')}</>}</li>)}</ul>
          {!model.careers.length && <p>{unavailable}</p>}
        </section>
      </>}
    </>}
  </div>;
}

