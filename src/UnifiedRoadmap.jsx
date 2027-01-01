import {
  ArrowUpRight, BarChart3, Bookmark, BriefcaseBusiness, Check, ChevronRight, ChevronsRight,
  Code2, Database, Download, Heart, Landmark, Lightbulb, MapPin, Signpost
} from 'lucide-react';
import { useEffect, useState, useId, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { aiGuidance } from '../shared/aiGuidance';
import { useAuth } from './auth';
import { useEducationLanguage } from './useEducationLanguage';
import { ACTIVE_STUDENT_FIELDS, scopeName } from '../shared/studentScope.js';
import { qualificationRouteName } from '../shared/courseRoadmapPresentation.js';
import { preparationGroups } from '../shared/schoolPreparation.js';
import { careerDescription } from './pathwayLearning.js';
import { experimentLabel } from './CoursePreview';
import SchoolPreparation from './SchoolPreparation';
import { DialogEvidence, Disclosure, Offering } from './DialogOffering';
import JourneyStage from './JourneyStage';
import AccessibleDialog from './AccessibleDialog';
import { RoadmapFavoritesDialog } from './RoadmapChrome';
import './unified-roadmap.css';
import './education-roadmap-v2.css';

function prediction(p, o) {
  if (o.programmeId !== p.programmeId) return null;
  return [o.prediction, p.experimental].find(ml => ml?.recommendedOfferingId === o.offeringId);
}

function mainSite(p, preference) {
  const preferred = p.programmeId === preference?.programmeId ? preference.offeringId : null;
  return p.offerings.find(o => o.offeringId === preferred) ||
    p.offerings.find(o => o.offeringId === p.experimental?.recommendedOfferingId) ||
    p.offerings.find(o => o.facts.campus && (o.requirements?.length || o.planning?.admission?.reference)) || p.offerings[0];
}

function CourseDialog({ selection, degrees, field, preference, onPrefer, t, onDismiss }) {
  const { p, trigger } = selection;
  const title = useId(), dialog = useRef(null), body = useRef(null);
  const [site, setSite] = useState(selection.site);
  const [, setLanguage] = useEducationLanguage();
  useLayoutEffect(() => {
    const el = dialog.current, root = document.documentElement;
    const { scrollX, scrollY } = window;
    const { overflow, scrollbarGutter } = root.style;
    if (root.clientWidth < window.innerWidth) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      Object.assign(root.style, { overflow, scrollbarGutter });
      trigger.focus({ preventScroll: true });
      window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
    };
  }, [trigger]);
  function containTab(e) {
    if (e.key !== 'Tab') return;
    const focusable = [...dialog.current.querySelectorAll('button:not(:disabled),select,a[href],summary,[tabindex="0"]')]
      .filter(el => el.getClientRects().length);
    const first = focusable[0], last = focusable.at(-1);
    if (e.target === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }
  const level = levelName(p, t);
  const streams = [...(p.general || []), ...(p.national || [])];
  const r = p.reference;
  const degree = r && degrees.find(d => d.programmeId === r.programmeId);
  const linked = degree?.offerings.find(o => o.offeringId === r.offeringId);
  const lang = t('bm', 'en');
  return <dialog className="ur-dialog" ref={dialog} aria-labelledby={title} aria-modal="true"
    onKeyDown={containTab} onCancel={e => { e.preventDefault(); onDismiss(); }}>
    <header className="ur-dialog-bar">
      <button type="button" onClick={onDismiss}>{t('Tutup', 'Close')}</button>
      <span className="ur-kicker">{p.routeOnly ? t('Laluan umum', 'General route') : level}</span>
      <div className="cp-languages">{['bm', 'en'].map(l => <button key={l} type="button" aria-pressed={l === lang}
        onClick={() => setLanguage(l)}>{l.toUpperCase()}</button>)}</div>
    </header>
    <div className="ur-dialog-body" ref={body} tabIndex={0}>
      <div className="ur-programme">
        <h2 id={title}>{p.routeOnly ? level : p.name}</h2>
        <p>{[!p.routeOnly && (p.university?.name || p.provider?.name || p.university?.code || p.provider?.code),
          !p.routeOnly && p.officialCode, scopeName(field, lang)].filter(Boolean).join(' · ')}</p>
      </div>
      {p.routeOnly ? <section data-route-id={p.routeId || 'route:' + p.level}>
        <p>{t('Laluan umum. Semak aliran yang sesuai. Kemasukan ke ijazah tidak dijamin.',
          'General route. Check the relevant stream. Degree admission is not guaranteed.')}</p>
        {streams.map(n => <Disclosure className="ur-stream" key={n.programmeId}
          label={[n.provider?.name || n.provider?.code, n.name, n.officialCode].filter(Boolean).join(' · ')}>
          {n.offerings.map(o => <Offering key={o.offeringId} p={n} o={o} t={t} stream abstention={reason(n.abstention, t)} />)}
        </Disclosure>)}
        {!streams.length && <p>{t('Tiada institusi atau syarat masuk tersendiri disahkan untuk laluan ini.',
          'No separate provider or entry conditions confirmed for this route.')}</p>}
        {linked && <Disclosure className="ur-linked"
          label={[t('Syarat ijazah melalui laluan ini', 'Degree conditions via this route'), degree.name, '#' + linked.offeringId].join(' · ')}>
          <p>{[linked.facts.campus, linked.facts.studyMode, linked.academicSession].filter(Boolean).join(' · ')}</p>
          <DialogEvidence o={linked} route={p} p={degree} t={t} />
        </Disclosure>}
      </section> : <>
        {p.offerings.length > 1 && <label>{t('Penawaran dan kampus', 'Offering and campus')}
          <select value={site.offeringId} onChange={e => {
            setSite(p.offerings.find(o => String(o.offeringId) === e.target.value));
            body.current.scrollTop = 0;
          }}>
            {p.offerings.map(o => <option key={o.offeringId} value={o.offeringId}>
              {[o.facts.campus, o.facts.studyMode, o.academicSession, '#' + o.offeringId].filter(Boolean).join(' · ')}
            </option>)}
          </select>
        </label>}
        <Offering key={site.offeringId} p={p} o={site} ml={prediction(p, site)} abstention={reason(p.abstention, t)} {...{ t, preference, onPrefer }} />
      </>}
    </div>
  </dialog>;
}

function levelName(p, t) {
  return p.level === 'BACHELOR_DEGREE' ? t('Sarjana muda', 'Bachelor degree') : qualificationRouteName(p.level, t);
}

function Options({ items, degrees, field, t, preference, onPrefer, numbered = false }) {
  const [selection, setSelection] = useState(null);
  return <>
    <div className="cp-courses">{items.map((p, index) => {
      const route = p.routeOnly;
      const main = route ? null : mainSite(p, preference);
      const ml = main && prediction(p, main);
      const selected = !route && preference?.programmeId === p.programmeId;
      const routeId = route ? (p.routeId || 'route:' + p.level) : undefined;
      const rankClass = index === 1 ? ' is-2' : index === 2 ? ' is-3' : '';
      return <article key={routeId || p.programmeId} data-course-id={p.programmeId} data-route-id={routeId}
        className={'cp-card' + (selected ? ' cp-selected' : '')}>
        {route ? <>
          <div className="ep-row-head">
            {numbered && <span className={`ep-rank-badge${rankClass}`} aria-hidden="true">{index + 1}</span>}
            <div>
              <small className="cp-university"><Signpost size={14} aria-hidden />{t('Laluan umum', 'General route')}</small>
              <h4>{levelName(p, t)}</h4>
            </div>
          </div>
          <small>{[...new Set([...(p.general || []), ...(p.national || [])].map(n => n.provider?.code))].join(' · ')}</small>
          <small>{aiGuidance(p,t)||t('Teroka pilihan kelayakan ini. Semak syarat setiap ijazah secara berasingan.',
            'Explore this qualification route. Check each degree’s conditions separately.')}</small>
        </> : <>
          <div className="ep-row-head">
            {numbered && <span className={`ep-rank-badge${rankClass}`} aria-hidden="true">{index + 1}</span>}
            <div>
              <small className="cp-university"><Landmark size={13} aria-hidden />{[levelName(p, t), p.university?.code || p.provider?.name, p.officialCode].filter(Boolean).join(' · ')}</small>
              <h4>{p.name}</h4>
            </div>
          </div>
          <small data-offer={main.offeringId}><MapPin size={13} aria-hidden /> {main.facts.campus || t('Kampus tidak dinyatakan', 'Campus unspecified')}
            {p.offerings.length > 1 && ' · ' + p.offerings.length + t(' penawaran', ' offerings')}</small>
          <small>{p.aiReason ? 'AI' : t('Bidang sepadan', 'Field match')} · {p.aiReason ? aiGuidance(p,t) : ml?.ranked ? <strong data-prediction={ml.label}>{experimentLabel(ml.label, t)}</strong> :
            t('Rujukan tanpa ranking', 'Unranked reference')}</small>
          {ml?.equalPredictionCount > 1 && <small>{t('Ramalan seri', 'Tied prediction')}</small>}
          {selected && <strong>{t('Pilihan saya', 'My preference')}</strong>}
        </>}
        <button className="cp-button ur-view" type="button" aria-haspopup="dialog"
          onClick={e => setSelection({ p, site: main, trigger: e.currentTarget })}>
          <span>{t('Lihat butiran', 'View Details')}</span>
          <ArrowUpRight size={15} aria-hidden />
        </button>
      </article>;
    })}</div>
    {selection && <CourseDialog {...{ selection, degrees, field, preference, onPrefer, t }} onDismiss={() => setSelection(null)} />}
  </>;
}

function reason(code, t) {
  const labels = {
    MISSING_MAPPED_GRADES: ['Gred berkaitan belum lengkap', 'Relevant grades incomplete'],
    COURSE_EVIDENCE_CHANGED: ['Bukti telah berubah', 'Evidence has changed'],
    NO_COURSE_ACADEMIC_FEATURES: ['Tiada profil akademik sepadan', 'No matching academic profile'],
    MODEL_UNAVAILABLE: ['Model tidak tersedia', 'Model unavailable'],
    NO_OFFERING: ['tiada penawaran', 'no offering'], IDENTITY_EVIDENCE: ['bukti identiti', 'identity evidence'],
    campus: ['kampus', 'campus'], duration: ['tempoh', 'duration'], requirements: ['syarat', 'requirements'],
    name: ['nama', 'name'], university: ['institusi', 'institution']
  };
  return t(...(labels[code] || ['Tiada ramalan untuk penawaran ini', 'No prediction for this offering']));
}

function GroupInfo({ s, t, onPage, post = false }) {
  if (!s.coverage) return null;
  const total = post ? s.coverage.postOptions : s.coverage.degrees;
  const ranking = post ? s.postRanking : s.ranking;
  const page = (post ? s.request.postPage : s.request.degreePage) || 0;
  const pages = Math.ceil(total / 3);
  return <>
    <p className="ep-stage-meta">{post ? t('Pilihan', 'Options') : t('Program', 'Programmes')}: {total}
      {ranking && <> · {s.recommendationBasis==='LOCAL_MATCH'?t('Padanan EduPath','EduPath matches'):s.recommendationBasis==='DEEPSEEK'?t('Pilihan AI','AI picks'):t('Dengan ramalan', 'With predictions')}: {ranking.rankableProgrammes || 0}</>}
      {pages > 1 && <> · {t('Halaman', 'Page')} {page + 1}/{pages}</>}
    </p>
    {ranking?.top3BoundaryTie && <small className="ep-stage-meta">{t('Seri merentasi tiga teratas. Urutan paparan sahaja.', 'The tie extends beyond three. Order within a tie is for display only.')}</small>}
    {onPage && pages > 1 && (
      <button type="button" className="ep-stage-page-btn" onClick={() => onPage(post, (page + 1) % pages)}>
        {page + 1 === pages ? t('Kembali ke awal', 'Back to first page') : t('Pilihan seterusnya', 'Next options')}
      </button>
    )}
  </>;
}

function JourneyBanner({ t }) {
  const stops = [
    [t('Tingkatan 3', 'Form 3'), t('Tahap Semasa', 'Current Stage')],
    [t('Tingkatan 4 / 5', 'Form 4 / 5'), t('Pakej Subjek', 'Subject Package')],
    [t('Pra-Universiti', 'Pre-University'), t('Selepas SPM', 'After SPM')],
    [t('Ijazah', 'Degree'), t('Program Universiti', 'University Programme')],
    [t('Kerjaya', 'Future Career'), t('Arah Kerjaya', 'Career Direction')]
  ];
  return (
    <div className="ep-journey-banner">
      <ol className="ep-journey-pills" aria-label={t('Peringkat pendidikan', 'Education stages')}>
        {stops.map(([label, sub], i) => (
          <li key={i}>
            <button
              type="button"
              onClick={e => {
                const stage = e.currentTarget.closest('.unified-plan')?.querySelectorAll('.journey-stage')[i];
                stage?.focus({ preventScroll: true });
                stage?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              }}
            >
              <strong>{label}</strong>
              <small>{sub}</small>
            </button>
            {i < stops.length - 1 && <ChevronsRight className="ep-pill-arrow" size={18} aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </div>
  );
}

function SubjectPackageList({ snapshot, t }) {
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const packages = (snapshot.schoolPackages || []).filter(p => p?.name).slice(0, 3);
  const groups = preparationGroups(snapshot, t);

  if (packages.length > 0) {
    return <>
      <div className="cp-courses">
        {packages.map((pkg, idx) => (
          <button
            type="button"
            key={pkg.packageId || pkg.name}
            className="ep-stage-row is-clickable"
            onClick={() => setSelectedPkg(pkg)}
          >
            <span className={`ep-rank-badge${idx === 1 ? ' is-2' : idx === 2 ? ' is-3' : ''}`} aria-hidden="true">{idx + 1}</span>
            <span className="ep-row-copy">
              <h4>{pkg.name}</h4>
              {pkg.aiReason && <small>{aiGuidance(pkg,t)}</small>}
              {Array.isArray(pkg.subjects) && pkg.subjects.length > 0 && (
                <small>{pkg.subjects.length} {t('subjek', 'subjects')}</small>
              )}
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      {packages.length < 3 && (
        <small className="ep-stage-meta">
          {t('Hanya pakej aktif dalam katalog dipaparkan.', 'Only active packages from the catalogue are shown.')}
        </small>
      )}
      <button type="button" className="ep-stage-page-btn" onClick={() => setShowAll(true)}>
        {t('Lihat subjek persediaan', 'View preparation subjects')}
      </button>
      {selectedPkg && (
        <AccessibleDialog
          title={selectedPkg.name}
          closeLabel={t('Tutup butiran pakej', 'Close package details')}
          onClose={() => setSelectedPkg(null)}
        >
          <div className="ep-rm-modal-form">
            {selectedPkg.formLevel && <p className="ep-rm-modal-hint">{selectedPkg.formLevel}</p>}
            {selectedPkg.description && <p className="ep-rm-modal-note">{selectedPkg.description}</p>}
            {Array.isArray(selectedPkg.subjects) && selectedPkg.subjects.length > 0 && (
              <div>
                <strong>{t('Subjek dalam pakej ini', 'Subjects in this package')}</strong>
                <ul className="ep-rm-detail-list">
                  {selectedPkg.subjects.map(s => <li key={s}>{s}</li>)}
                </ul>
              </div>
            )}
            <p className="ep-rm-modal-note">
              {t('Panduan sahaja, bukan pakej wajib sekolah. Sahkan subjek yang ditawarkan dengan guru atau kaunselor anda.',
                'Guidance only, not a compulsory school package. Confirm subject availability with your teacher or counsellor.')}
            </p>
            <div className="ep-rm-modal-actions">
              <button type="button" className="ep-rm-btn-primary" onClick={() => setSelectedPkg(null)}>
                {t('Tutup', 'Close')}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}
      {showAll && (
        <AccessibleDialog
          title={t('Persediaan Subjek Tingkatan 4 & 5', 'Form 4 & 5 Subject Preparation')}
          closeLabel={t('Tutup panduan subjek', 'Close subject guidance')}
          onClose={() => setShowAll(false)}
        >
          <div className="ep-rm-modal-form">
            <SchoolPreparation snapshot={snapshot} t={t} />
            <div className="ep-rm-modal-actions">
              <button type="button" className="ep-rm-btn-primary" onClick={() => setShowAll(false)}>
                {t('Tutup', 'Close')}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}
    </>;
  }

  return (
    <div className="ep-stage-row">
      {groups.relevant.length > 0 && (
        <>
          <small><strong>{t('Berkaitan', 'Relevant')}</strong></small>
          <ul className="ep-school-chips is-relevant">
            {groups.relevant.map(s => <li key={s}>{s}</li>)}
          </ul>
        </>
      )}
      {groups.core.length > 0 && (
        <>
          <small><strong>{t('Teras', 'Core')}</strong></small>
          <ul className="ep-school-chips">
            {groups.core.map(s => <li key={s}>{s}</li>)}
          </ul>
        </>
      )}
      {!groups.core.length && !groups.relevant.length && (
        <small>{t('Semak pakej subjek yang ditawarkan bersama guru.', 'Check available subject packages with your teacher.')}</small>
      )}
      {groups.practice.length > 0 && (
        <small>{t('Lebihkan latihan', 'Extra practice')}: {groups.practice.map(g => `${g.name} (${g.grade})`).join(', ')}.</small>
      )}
      <button type="button" className="ep-stage-page-btn" onClick={() => setShowAll(true)}>
        {t('Lihat butiran subjek', 'View subject details')}
      </button>
      {showAll && (
        <AccessibleDialog
          title={t('Persediaan Subjek Tingkatan 4 & 5', 'Form 4 & 5 Subject Preparation')}
          closeLabel={t('Tutup panduan subjek', 'Close subject guidance')}
          onClose={() => setShowAll(false)}
        >
          <div className="ep-rm-modal-form">
            <SchoolPreparation snapshot={snapshot} t={t} />
            <div className="ep-rm-modal-actions">
              <button type="button" className="ep-rm-btn-primary" onClick={() => setShowAll(false)}>
                {t('Tutup', 'Close')}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}
    </div>
  );
}

const careerIcons = [Code2, BarChart3, Database];

function CareerList({ careers, t }) {
  const [selected, setSelected] = useState(null);
  const uniqueCareers = [];
  const seen = new Set();
  for (const c of careers || []) {
    const key = String(c.name || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    uniqueCareers.push(c);
  }
  const shown = uniqueCareers.slice(0, 3);
  if (!shown.length) {
    return (
      <p className="ep-stage-empty">
        {t('Contoh kerjaya bersumber belum tersedia untuk ijazah ini.',
          'Sourced career examples are unavailable for these degrees.')}
      </p>
    );
  }
  return <>
    <div className="cp-courses">
      {shown.map((c, idx) => {
        const Icon = careerIcons[idx] || BriefcaseBusiness;
        const badgeCls = idx === 1 ? ' is-career-2' : idx === 2 ? ' is-career-3' : '';
        return (
          <button
            type="button"
            key={c.name + '-' + idx}
            className="ep-stage-row is-clickable"
            onClick={() => setSelected(c)}
          >
            <span className={`ep-rank-badge is-career${badgeCls}`} aria-hidden="true">
              <Icon size={15} />
            </span>
            <span className="ep-row-copy">
              <h4>{c.name}</h4>
              {c.programmeName && <small>{c.programmeName}</small>}
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        );
      })}
    </div>
    {shown.length < 3 && (
      <small className="ep-stage-meta">
        {t('Hanya contoh kerjaya bersumber daripada ijazah dipaparkan.',
          'Only sourced career examples from these degrees are displayed.')}
      </small>
    )}
    <small className="ep-stage-meta">
      {t('Contoh sahaja, bukan jaminan pekerjaan.', 'Examples only, not guaranteed employment.')}
    </small>
    {selected && (
      <AccessibleDialog
        title={selected.name}
        closeLabel={t('Tutup butiran kerjaya', 'Close career details')}
        onClose={() => setSelected(null)}
      >
        <div className="ep-rm-modal-form">
          <p className="ep-rm-modal-note">{careerDescription(selected.name, t)}</p>
          {selected.programmeName && (
            <p className="ep-rm-modal-hint">
              {t('Berkaitan dengan program', 'Linked from programme')}: <strong>{selected.programmeName}</strong>
            </p>
          )}
          {selected.sourceUrl && (
            <a href={selected.sourceUrl} target="_blank" rel="noreferrer">
              {t('Sumber kerjaya rasmi', 'Official career source')} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
          <p className="ep-rm-modal-note">
            {t('Contoh kerjaya daripada rekod program; bukan jaminan pekerjaan atau kelayakan lesen profesional.',
              'Career example from programme records; not guaranteed employment or professional licensing.')}
          </p>
          <div className="ep-rm-modal-actions">
            <button type="button" className="ep-rm-btn-primary" onClick={() => setSelected(null)}>
              {t('Tutup', 'Close')}
            </button>
          </div>
        </div>
      </AccessibleDialog>
    )}
  </>;
}

function universityCodesFromSnapshot(snapshot) {
  if (!snapshot) return [];
  const all = [
    ...(snapshot.postSpm || []).filter(p => !p.routeOnly),
    ...(snapshot.degrees || []),
    ...(snapshot.preferredExtra ? [snapshot.preferredExtra] : [])
  ];
  return [...new Set(all.map(p => p.university?.code || p.provider?.code).filter(Boolean))];
}

function WhyRoadmapBar({ snapshot, t, onDownloadPdf, pdfBusy, pdfLabel, savedId, onOpenFavorites, saveAction }) {
  const hasGrades = (snapshot.academicEvidence?.results?.length || 0) > 0;
  const fromAssessment = snapshot.request?.mode === 'ASSESSMENT';
  const bullets = [
    hasGrades
      ? t('Berdasarkan keputusan akademik Tingkatan 3 yang direkodkan.', 'Based on your recorded Form 3 academic results.')
      : t('Belum ada gred direkodkan; panduan berdasarkan minat sahaja.', 'No grades recorded; guidance is based on interests only.'),
    fromAssessment
      ? t('Diselaraskan dengan minat kerjaya pilihan daripada penilaian anda.', 'Aligned with your career interest from your assessment.')
      : t('Dibina mengikut bidang pilihan sendiri untuk penerokaan anda.', 'Built around your self-selected field for exploration.'),
    t('Menyediakan pelbagai pilihan laluan dan program pendidikan.', 'Provides multiple education pathways and programme options.')
  ];

  return (
    <section className="ep-why-bar" aria-label={t('Mengapa Peta Laluan Ini?', 'Why This Roadmap?')}>
      <div className="ep-why-copy">
        <h2><Lightbulb size={22} aria-hidden="true" />{t('Mengapa Peta Laluan Ini?', 'Why This Roadmap?')}</h2>
        <ul>
          {bullets.map(text => (
            <li key={text}><Check size={16} strokeWidth={3} aria-hidden="true" /><span>{text}</span></li>
          ))}
        </ul>
      </div>
      <img className="ep-why-art" src="/images/roadmap-why-path.svg" alt="" aria-hidden="true" />
      <div className="ep-why-actions">
        {onDownloadPdf && (
          <button type="button" className="ep-rm-btn-primary" disabled={pdfBusy} onClick={onDownloadPdf}>
            <Download size={18} aria-hidden="true" />
            <span>{pdfBusy ? t('Menyediakan PDF…', 'Preparing PDF…') : (pdfLabel || t('Muat Turun Roadmap (PDF)', 'Download Roadmap (PDF)'))}</span>
          </button>
        )}
        {onOpenFavorites && (
          <button type="button" className="ep-rm-btn-secondary" onClick={onOpenFavorites}>
            <Heart size={17} aria-hidden="true" />
            <span>{t('Simpan ke Kegemaran', 'Save to Favorites')}</span>
          </button>
        )}
        {saveAction}
      </div>
      <div className="ep-why-subactions" style={{ gridColumn: '1 / -1' }}>
        <div>
          <Link to="/student/history"><Bookmark size={14} aria-hidden="true" /> {t('Sejarah Cadangan', 'Recommendation History')}</Link>
          {savedId && <Link to={'/student/roadmap/' + savedId}>{t('Disimpan · Buka pelan dan PDF', 'Saved · Open plan and PDF')}</Link>}
        </div>
        <small>
          {t('Panduan perancangan sahaja, bukan jaminan kemasukan universiti.',
            'Planning guidance only, not a guarantee of university admission.')}
        </small>
      </div>
    </section>
  );
}

export function UnifiedJourney({
  snapshot: s, t, explore = [], browseOnly = [], preference = s.preference,
  onPrefer, onPage, onDownloadPdf, pdfBusy = false, pdfLabel, savedId = null,
  saveAction = null, token = null
}) {
  const [search, setSearch] = useState('');
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const { token: authToken } = useAuth();
  const activeToken = token || authToken;

  const filtered = explore.filter(p => [p.name, p.nameBm, p.nameEn, p.officialCode, p.university?.code, p.university?.name, p.provider?.code, p.provider?.name,
    ...p.offerings.map(o => o.facts.campus)].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const gaps = [...s.degrees, ...s.postSpm.filter(p => !p.routeOnly), ...explore].flatMap(p => p.offerings.flatMap(o => {
    if (!o.planning) return [];
    const reasons = ['campus', 'duration'].filter(k => !o.facts[k]);
    if (!o.requirements?.length && !o.planning.admission?.reference) reasons.push('requirements');
    return reasons.length ? [{
      programmeId: p.programmeId, offeringId: o.offeringId, provider: p.university?.code || p.provider?.code,
      name: p.name, campus: o.facts.campus, reasons
    }] : [];
  }));
  const props = { t, preference, onPrefer, degrees: s.degrees, field: s.selection.field, numbered: true };
  const local=s.recommendationBasis==='LOCAL_MATCH';
  const ai=local||s.recommendationBasis==='DEEPSEEK';
  const predicted = [s.postRanking, s.ranking].some(r => r?.modelInvoked && r.rankableProgrammes > 0);
  const chosen = [...s.postSpm, ...s.degrees, ...explore, s.preferredExtra].find(p => preference && p?.programmeId === preference.programmeId);
  const ranked = s.degrees.some(p => p.experimental?.ranked);
  const uniCodes = universityCodesFromSnapshot(s);

  return <>
    <article className="journey-plan unified-plan">
      <JourneyBanner t={t} />
      <div className="ep-journey-columns">
        <JourneyStage step={1} title={t('Tingkatan 3', 'Form 3')} layer="form3">
          <img className="ep-form3-art" src="/images/roadmap-students.webp" alt="" />
          <div className="ep-form3-body">
            <h4>{scopeName(s.selection.field, t('bm', 'en'))} · {s.request.mode === 'CUSTOM' ? t('Pilihan sendiri', 'Custom selection') : t('Penilaian Kerjaya', 'Career Assessment')}</h4>
            {s.academicEvidence.results.length ? (
              <ul className="grade-strip">{s.academicEvidence.results.map((g, index) => (
                <li key={index}>{g.subjectName || g.subjectCode || '—'}: <strong>{g.grade || '—'}</strong></li>
              ))}</ul>
            ) : (
              <p className="ep-stage-empty">{t('Belum ada gred direkodkan.', 'No grades recorded yet.')}</p>
            )}
            <Link className="ep-form3-edit" to="/student/academic-results">
              {t('Kemas kini keputusan', 'Update grades')}
            </Link>
            <small>{t('Ini bukan keputusan SPM atau penilaian kelayakan.', 'These are not SPM results or an admission assessment.')}</small>
          </div>
        </JourneyStage>

        <JourneyStage step={2} title={<>{t('3 Pakej Subjek Teratas', 'Top 3 Subject Packages')}<span className="option-count">{t(' (Ting. 4)', ' (Form 4)')}</span></>} layer="preparation">
          <SubjectPackageList snapshot={s} t={t} />
        </JourneyStage>

        <JourneyStage step={3} title={<>{t('3 Laluan Pra-Universiti Teratas', 'Top 3 Pre-University Routes')}<span className="option-count">{t(' · Sehingga 3 pilihan', ' · Up to 3 options')}</span></>} layer="postSpm">
          <GroupInfo {...{ s, t, onPage }} post />
          {(s.coverage?.postOptions ?? s.postSpm.length) < 3 && (
            <small className="ep-stage-meta">{t('Bukti katalog tidak mencukupi untuk tiga pilihan.', 'Insufficient catalogue evidence for three options.')}</small>
          )}
          <Options items={s.postSpm} {...props} />
          <small className="ep-stage-meta" data-basis={ai?s.recommendationBasis:predicted ? 'DECISION_TREE' : 'REFERENCE_ONLY'}>
            {local?t('Padanan katalog dalam EduPath, tanpa DeepSeek.','Local catalogue matching in EduPath, without DeepSeek.'):ai?t('Susunan AI untuk perancangan sahaja.','AI ordering for planning only.'):predicted
              ? t('Decision Tree digunakan untuk program bertanda sahaja. Ramalan berasaskan label sintetik.', 'Decision Tree predictions use synthetic labels and apply only to marked programmes.')
              : t('Tiada ramalan untuk pelan ini. Semua pilihan ialah rujukan tanpa ranking.', 'No predictions for this plan. All options are unranked references.')}
          </small>
        </JourneyStage>

        <JourneyStage step={4} title={<>{t('3 Program Ijazah Teratas', 'Top 3 Degree Programmes')}<span className="option-count">{` (${scopeName(s.selection.field, t('bm', 'en'))})`}</span></>} layer="degrees">
          <GroupInfo {...{ s, t, onPage }} />
          {(s.coverage?.degrees ?? s.degrees.length) < 3 && (
            <small className="ep-stage-meta">{t('Kurang daripada tiga program mempunyai bukti atau ramalan untuk paparan ini.', 'Fewer than three programmes have evidence or predictions for this view.')}</small>
          )}
          <Options items={s.degrees} {...props} />
          <small className="ep-stage-meta">
            {ai?t('Gred Tingkatan 3 tidak mengesahkan kelayakan masuk.','Form 3 grades do not confirm admission eligibility.'):ranked
              ? t('Eksperimen FYP: label sintetik bagi penawaran bertanda sahaja.', 'FYP experiment: synthetic labels for marked offerings only.')
              : t('Rujukan katalog tanpa ranking akademik.', 'Catalogue references without academic ranking.')}
          </small>
        </JourneyStage>

        <JourneyStage step={5} title={t('Kerjaya Masa Hadapan', 'Future Career')} layer="careers">
          <CareerList careers={s.careers} t={t} />
        </JourneyStage>
      </div>

      {(explore.length > 0 || browseOnly.length + gaps.length > 0 || s.preferredExtra || chosen) && (
        <div className="ep-roadmap-extras">
          {!!explore.length && (
            <details className="cp-browse">
              <summary>{t('Teroka program lain', 'Explore other programmes')} ({explore.length})</summary>
              <label>{t('Cari program, kod, universiti atau kampus', 'Search programmes, codes, universities or campuses')}
                <input type="search" value={search} onChange={e => setSearch(e.target.value)} />
              </label>
              {filtered.length ? <Options items={filtered} {...props} numbered={false} /> : <p>{t('Tiada hasil carian', 'No matches')}</p>}
            </details>
          )}
          {!!(browseOnly.length + gaps.length) && (
            <details className="ur-incomplete">
              <summary>{t('Maklumat belum lengkap', 'Information gaps')} ({browseOnly.length + gaps.length})</summary>
              <ul>{[...browseOnly, ...gaps].map(p => (
                <li key={p.programmeId + ':' + p.offeringId}>
                  <strong>{p.provider} · {p.name}</strong> {p.offeringId && '#' + p.offeringId}
                  {p.campus && ' · ' + t('Rujukan', 'Reference') + ': ' + p.campus}
                  <p>{gaps.includes(p) ? t('Masih boleh dipilih', 'Still selectable') : t('Semakan sahaja', 'Browse only')} · {t('Belum lengkap', 'Missing')}: {p.reasons.map(r => reason(r, t)).join(', ')}</p>
                </li>
              ))}</ul>
            </details>
          )}
          {s.preferredExtra && <Options items={[s.preferredExtra]} {...props} numbered={false} />}
          {chosen && (
            <p className="cp-notice">
              {t('Pilihan saya', 'My preference')}: {chosen.name} · {chosen.offerings.find(o => o.offeringId === preference.offeringId)?.facts.campus} #{preference.offeringId}
            </p>
          )}
        </div>
      )}
    </article>

    <WhyRoadmapBar
      snapshot={s}
      t={t}
      onDownloadPdf={onDownloadPdf}
      pdfBusy={pdfBusy}
      pdfLabel={pdfLabel}
      savedId={savedId}
      saveAction={saveAction}
      onOpenFavorites={activeToken ? () => setFavoritesOpen(true) : null}
    />

    {activeToken && (
      <RoadmapFavoritesDialog
        open={favoritesOpen}
        universityCodes={uniCodes}
        token={activeToken}
        onClose={() => setFavoritesOpen(false)}
        t={t}
      />
    )}
  </>;
}

async function triggerPdfDownload(id, language, token) {
  const blob = await api('/student/recommendations/' + id + '/download?lang=' + language, { token });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `EduPath-${id}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SavePlan({ snapshot, explore, browseOnly, t, token, language, setPages }) {
  const [preference, prefer] = useState(null), [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [saved, setSaved] = useState(null), [error, setError] = useState(null);

  async function save() {
    if (saving || saved) return null;
    setSaving(true);
    setError(null);
    try {
      const result = await api('/student/course-recommendations/save', {
        token, method: 'POST',
        body: { format: snapshot.version, request: snapshot.request, revision: snapshot.revision, preference }
      });
      setSaved(result.id);
      return result.id;
    } catch (e) {
      setError(e.status || 500);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function downloadPdf() {
    if (pdfBusy || saving) return;
    setPdfBusy(true);
    setError(null);
    try {
      const targetId = saved || await save();
      if (targetId) await triggerPdfDownload(targetId, language, token);
    } catch (e) {
      setError(e.status || 500);
    } finally {
      setPdfBusy(false);
    }
  }

  return <>
    <UnifiedJourney
      {...{ snapshot, explore, browseOnly, t, preference, token }}
      onPage={saving ? null : (post, n) => setPages(old => post ? { ...old, postPage: n } : { degreePage: n })}
      onPrefer={saving ? null : p => { prefer(p); setSaved(null); setError(null); }}
      onDownloadPdf={downloadPdf}
      pdfBusy={pdfBusy}
      savedId={saved}
      saveAction={
        <button className="ep-rm-btn-secondary" type="button" disabled={saving || !!saved} onClick={save}>
          {saving ? t('Menyimpan…', 'Saving…') : saved ? t('Disimpan', 'Saved') : t('Simpan Roadmap', 'Save Roadmap')}
        </button>
      }
    />
    {error && (
      <p role="alert" className="ep-compare-alert">
        {error === 409 ? t('Pratonton tamat tempoh atau bukti berubah. Jana semula.', 'Preview expired or evidence changed. Generate again.') : t('Gagal menyimpan. Cuba lagi.', 'Could not save. Please retry.')}
      </p>
    )}
  </>;
}

function generationError(code,t){
  const messages={
    AI_BALANCE:['Kredit AI tidak mencukupi. Hubungi pentadbir.','AI credit is insufficient. Contact the administrator.'],
    AI_BUDGET:['Kuota AI telah habis. Pelan tersimpan masih tersedia.','AI quota reached. Saved plans remain available.'],
    AI_CONFIG:['Perkhidmatan AI belum tersedia. Hubungi pentadbir.','AI service is not configured. Contact the administrator.'],
    AI_LIMIT:['Had permintaan dicapai. Cuba sebentar lagi.','Request limit reached. Retry later.'],
    AI_TIMEOUT:['Masa permintaan tamat. Cuba jana semula.','Request timed out. Please generate again.'],
    AI_INVALID:['Cadangan tidak dapat disahkan. Cuba jana semula.','Recommendations could not be verified. Please generate again.'],
    AI_EMPTY:['Tiada cadangan yang dapat disahkan. Cuba bidang lain.','No verifiable recommendations. Try another field.'],
    AI_SIZE:['Terlalu banyak data untuk dianalisis. Hubungi pentadbir.','Too much data to analyse. Contact the administrator.'],
    AI_NETWORK:['Perkhidmatan AI tergendala. Cuba sebentar lagi.','AI service is unavailable. Retry later.']
  };
  return t(...(messages[code]||['Tidak dapat menjana pelan. Cuba jana semula.', 'Unable to generate a plan. Please try again.']));
}

export default function UnifiedRoadmap({ mode, initialField = '', onSelectionChange, embedded = false }) {
  const { token } = useAuth(), [language, setLanguage] = useEducationLanguage();
  const t = (bm, en) => language === 'bm' ? bm : en, custom = mode === 'CUSTOM';
  const [field, setField] = useState(initialField || ''), [reload, refresh] = useState(0);
  const [result, setResult] = useState(null);
  const [pages, setPages] = useState({});

  const key = JSON.stringify([mode, field, reload, pages]);
  useEffect(() => {
    if (custom && !field) return;
    let active = true;
    const request = { mode, ...pages, ...(field ? { selectedField: field } : {}) };
    api('/student/course-recommendations/generate', { token, method: 'POST', body: { format: 'unified-v1', request } })
      .then(data => {
        if (!active) return;
        setResult({ key, ...data });
        onSelectionChange?.(data.snapshot?.selection || data.selection || null);
      })
      .catch(error => { if (active) setResult({ key, status: 'ERROR',code:error.code }); });
    return () => { active = false; };
  }, [key, token, custom, mode, field, pages]);

  const data = result?.key === key ? result : null;
  const selection = data?.snapshot?.selection || data?.selection;

  return (
    <div className="course-preview ep-roadmap-builder-wrap" lang={t('ms', 'en')}>
      {!embedded && (
        <header className="cp-header">
          <h1>{t('Peta Laluan Pendidikan', 'Education Roadmap')}</h1>
          <div className="cp-languages">
            {['bm', 'en'].map(l => (
              <button key={l} aria-pressed={language === l} onClick={() => setLanguage(l)}>
                {l === 'bm' ? 'Bahasa Melayu' : 'English'}
              </button>
            ))}
          </div>
        </header>
      )}
      <section className="ep-rm-panel ep-rm-builder">
        <div className="ep-rm-builder-row">
          <h2>{custom ? t('Bina Roadmap Sendiri', 'Create Custom Roadmap') : t('Daripada Penilaian Kerjaya', 'From Career Assessment')}</h2>
          {custom && (
            <label className="ep-rm-field-label">
              {t('Bidang pilihan', 'Chosen field')}
              <select value={field} onChange={e => {
                setPages({});
                setField(e.target.value);
                onSelectionChange?.({field: e.target.value});
              }}>
                <option value="">{t('Pilih bidang', 'Choose a field')}</option>
                {ACTIVE_STUDENT_FIELDS.map(f => <option key={f} value={f}>{scopeName(f, language)}</option>)}
              </select>
            </label>
          )}
          <div className="cp-languages" aria-label={t('Pilihan bahasa', 'Language selector')}>
            {['bm', 'en'].map(l => (
              <button key={l} type="button" className="ep-rm-btn-secondary" aria-pressed={language === l} onClick={() => setLanguage(l)}>
                {l === 'bm' ? 'Bahasa Melayu' : 'English'}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ep-rm-btn-primary"
            disabled={!data || data.status === 'NEEDS_FIELD_SELECTION'}
            onClick={() => { if (!custom && data?.status === 'ERROR') setField(''); setPages({}); refresh(n => n + 1); }}
          >
            {t('Jana Roadmap', 'Generate Roadmap')}
          </button>
        </div>

        {!custom && selection?.topFields?.length > 1 && (
          <fieldset className="cp-ties ep-rm-ties">
            <legend>{t('Minat tertinggi seri. Pilih satu bidang.', 'Equally highest-interest fields. Choose one.')}</legend>
            {selection.topFields.map(f => (
              <label key={f}>
                <input type="radio" name="interest-tie" checked={field === f} onChange={() => { setPages({}); setField(f); }} />
                {scopeName(f, language)}
              </label>
            ))}
          </fieldset>
        )}

        <p className="ep-rm-model-note">
          {t(
            'Semua pelajar boleh merancang menggunakan katalog. Susunan AI memerlukan kebenaran berasingan. Kelayakan masuk tidak dijamin.',
            'All students can plan using the catalogue. AI ranking requires separate authorization. Admission is not guaranteed.'
          )}
        </p>
        <div className="ep-rm-links-row">
          <Link to="/student/roadmap">{t('Kembali ke Peta Laluan Pendidikan', 'Back to Education Roadmap')}</Link>
          <Link to="/student/history">{t('Sejarah Cadangan', 'Recommendation History')}</Link>
        </div>
      </section>

      {!data && (!custom || field) && (
        <div className="ep-rm-panel ep-rm-state" role="status">{t('Menjana…', 'Generating…')}</div>
      )}
      {data?.status === 'ERROR' && (
        <div className="ep-rm-panel ep-rm-state" role="alert">
          {generationError(data.code,t)}
        </div>
      )}
      {['ASSESSMENT_REQUIRED', 'ASSESSMENT_UNAVAILABLE'].includes(data?.status) && (
        <div className="ep-rm-inline-guide">
          <p>
            {data.status === 'ASSESSMENT_REQUIRED'
              ? t('Lengkapkan Penilaian Kerjaya untuk mod ini. Anda masih boleh menggunakan mod pilihan sendiri.', 'Complete your Career Assessment for this mode. You can still use Custom mode.')
              : t('Keputusan tidak lengkap atau tidak sah. Ambil penilaian semula.', 'Incomplete or invalid result. Retake your assessment.')}
          </p>
          <Link className="ep-rm-btn-primary" to="/student/career-assessment">
            {t('Penilaian Kerjaya', 'Career Assessment')}
          </Link>
        </div>
      )}
      {data?.snapshot && (
        <SavePlan
          key={key}
          snapshot={data.snapshot}
          explore={data.explore}
          browseOnly={data.browseOnly}
          setPages={setPages}
          t={t}
          token={token}
          language={language}
        />
      )}
    </div>
  );
}
