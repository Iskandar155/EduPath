import {useContext, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowRight, BarChart3, Bell, Bookmark, CalendarDays, Check, ChevronRight, ChevronsRight,
  ClipboardCheck, FileText, Flag, GraduationCap, Heart, Landmark, Map, SquarePen,
  Target, UserRound, Zap
} from 'lucide-react';
import {ReminderSummary} from './NotificationBell';
import {reminderContent} from '../shared/systemReminders';
import {V2_VERSION} from '../shared/assessmentV2.js';
import {scopeName} from '../shared/studentScope.js';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {dashboardRecommendation} from './dashboardPresentation.js';
import StudentScopeNotice from './StudentScopeNotice';
import './student-dashboard.css';

const paths = {
  assessment: '/student/career-assessment', academics: '/student/academic-results',
  roadmap: '/student/roadmap', reminders: '/student/reminders', profile: '/student/profile'
};

function Title({icon: Icon, children}) {
  return <h2><Icon aria-hidden="true"/>{children}</h2>;
}

function Welcome({name, t}) {
  return <header className="hub-panel hub-welcome">
    <img src="/images/dashboard-school.webp" alt="" fetchPriority="high"/>
    <h1>{t('Selamat kembali', 'Welcome back')}, <strong>{name}!</strong></h1>
    <p>{t('Rancang pelajaran, terokai pilihan dan dekati cita-cita anda.',
      'Plan your study path, explore your options and get closer to your future goals.')}</p>
    <Link className="button" to={paths.roadmap}>{t('Terokai Peta Laluan Pendidikan', 'Explore Education Roadmap')} <ArrowRight size={20}/></Link>
  </header>;
}

function ProgressRow({icon: Icon, title, to, checked, children}) {
  return <Link to={to}>
    <i aria-hidden="true" className={checked ? 'is-done' : ''}>{checked && <Check strokeWidth={3}/>}</i>
    <Icon/><span><b>{title}</b>{children}</span><ChevronRight size={20}/>
  </Link>;
}

function Progress({s, t, loading}) {
  return <section className="hub-panel hub-progress">
    <Title icon={BarChart3}>{t('Kemajuan Saya', 'My Progress')}</Title>
    {loading ? <p role="status">{t('Memuatkan kemajuan…', 'Loading progress…')}</p> : !s ?
      <p>{t('Kemajuan belum tersedia.', 'Progress is unavailable.')}</p> :
      <div>
        <ProgressRow icon={ClipboardCheck} title={t('Penilaian Kerjaya', 'Career Assessment')} to={paths.assessment} checked={s.assessmentComplete}>
          {s.assessmentComplete ? t('Selesai', 'Completed') : t('Belum dihantar', 'Not submitted yet')}
          {s.hasDraft && <> · {t('Draf', 'Draft')} {s.draftProgress == null ? '—' : s.draftProgress + '%'}
            {s.draftProgress === 100 && t(' (sedia dihantar)', ' (ready to submit)')}</>}
          {s.legacyAssessment && t(' · Rekod terdahulu', ' · Legacy record')}
        </ProgressRow>
        <ProgressRow icon={FileText} title={t('Keputusan Akademik', 'Academic Results')} to={paths.academics} checked={s.results > 0}>
          {s.results ?? '—'} {t('subjek', s.results === 1 ? 'subject' : 'subjects')}
        </ProgressRow>
        <ProgressRow icon={UserRound} title={t('Profil Saya', 'My Profile')} to={paths.profile} checked={s.profileProgress === 100}>
          {s.profileProgress === 100 ? t('Lengkap', 'Complete') : s.profileProgress == null ? '—' :
            t(`${s.profileProgress}% lengkap`, `${s.profileProgress}% complete`)}
          {s.profileFieldsTotal > 0 && <> · {s.profileFieldsFilled}/{s.profileFieldsTotal}</>}
        </ProgressRow>
      </div>}
  </section>;
}

function Journey({t}) {
  const stages = [t('Tingkatan 3', 'Form 3'), t('Tingkatan 4/5', 'Form 4 / 5'), t('Lepas SPM', 'Post-SPM'),
    t('Ijazah', 'Degree'), t('Kerjaya', 'Future Career')];
  return <section className="hub-panel hub-journey">
    <Title icon={GraduationCap}>{t('Perjalanan Akademik Saya', 'My Academic Journey')}</Title>
    <p>{t('Laluan pendidikan anda dari hari ini hingga ke alam kerjaya.', 'Your educational path from today to your future career.')}</p>
    <ol>{stages.map((stage, i) => <li key={i}><span>{stage}</span>{i < stages.length - 1 && <ChevronsRight aria-hidden="true"/>}</li>)}</ol>
  </section>;
}

function QuickActions({t}) {
  const actions = [
    ['academics', SquarePen, t('Kemas Kini Keputusan Akademik', 'Update Academic Results')],
    ['assessment', Target, t('Penilaian Kerjaya', 'Career Assessment')],
    ['roadmap', Map, t('Jana Peta Laluan Pendidikan', 'Generate Education Roadmap')],
    ['reminders', Bell, t('Peringatan Saya', 'My Reminders')]
  ];
  return <section className="hub-panel hub-actions">
    <Title icon={Zap}>{t('Tindakan Pantas', 'Quick Actions')}</Title>
    <div>{actions.map(([key, Icon, label]) => <Link key={key} to={paths[key]}>
      <Icon/><span>{label}</span><ChevronRight size={18}/>
    </Link>)}</div>
  </section>;
}

function Interests({assessment, language, t}) {
  const fields = assessment?.version === V2_VERSION && assessment.status === 'COMPLETED' ? assessment.primaryTies : null;
  const tied = fields?.length > 1;
  return <section className="hub-panel hub-interest" data-dashboard-interest-v2={fields?.length ? true : undefined}>
    <Title icon={Target}>{t('Minat Kerjaya', 'Career Interests')}</Title>
    {fields?.length ? <>
      <p>{t(tied ? 'Minat teratas yang seri:' : 'Minat utama anda:', tied ? 'Tied top interests:' : 'Your top interest:')}
        {fields.map(field => <strong key={field}>{scopeName(field, language)}</strong>)}</p>
      <Link to={paths.assessment + '?attempt=' + assessment.attemptId + '&view=history'}>
        {t('Lihat semua lima skor minat', 'View all five interest scores')} <ArrowRight size={16}/>
      </Link>
    </> : <Link to={paths.assessment}>
      {assessment?.status === 'NOT_COMPLETED' ?
        t('Lengkapkan penilaian untuk melihat minat anda.', 'Complete the assessment to see your interests.') :
        t('Skor tidak tersedia. Semak penilaian anda.', 'Scores unavailable. Review your assessment.')} <ArrowRight size={16}/>
    </Link>}
    <img src="/images/dashboard-compass.webp" alt=""/>
  </section>;
}

function Activity({assessment, updatedAt, plans, language, t}) {
  const [expanded, setExpanded] = useState(false);
  const events = [
    {at: assessment?.completedAt, icon: Check, to: paths.assessment + '?attempt=' + assessment?.attemptId + '&view=history',
      label: t('Penilaian Kerjaya Selesai', 'Completed Career Assessment')},
    {at: updatedAt, icon: FileText, to: paths.academics, label: t('Keputusan Akademik Dikemas Kini', 'Updated Academic Results')},
    ...plans.map(plan => ({at: plan.createdAt, icon: Bookmark, to: plan.href,
      label: t('Peta Laluan Disimpan', 'Saved Education Roadmap'), plan}))
  ].filter(e => e.at && Number.isFinite(Date.parse(e.at))).sort((a,b) => Date.parse(b.at) - Date.parse(a.at));
  const date = new Intl.DateTimeFormat(language === 'bm' ? 'ms-MY' : 'en-MY',
    {timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short'});
  return <section className="hub-panel hub-activity">
    <div>
      <Title icon={CalendarDays}>{t('Aktiviti Terkini', 'Recent Activity')}</Title>
      {events.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? t('Ringkaskan', 'Show less') : t('Lihat semua', 'View all')}
      </button>}
    </div>
    {!events.length && <div className="hub-empty">
      <CalendarDays size={36} aria-hidden="true"/>
      <b>{t('Belum ada aktiviti', 'No activity yet')}</b>
      <p>{t('Aktiviti akan muncul selepas anda menyimpan keputusan, melengkapkan penilaian atau menyimpan pelan.',
        'Save your grades, complete an assessment or save a roadmap to see activity here.')}</p>
    </div>}
    {events.slice(0, expanded ? events.length : 3).map(({at, icon: Icon, to, label, plan}) =>
      <Link key={to} to={to}>
        <i><Icon aria-hidden="true"/></i><span><b>{label}</b>
          {plan && <small>{[plan.title, plan.university].filter(Boolean).join(' · ')}
            {plan.outsideCurrentScope && t(' (Di luar skop atau belum disahkan)', ' (Outside scope or unconfirmed)')}</small>}
          <time dateTime={at}>{date.format(new Date(at))}</time>
        </span>
      </Link>)}
  </section>;
}

const nextSteps={
 assessment:['Lengkapkan Penilaian Kerjaya','Complete Career Assessment','Kenali minat dan kecenderungan anda.','Discover your interests and preferences.'],
 resumeAssessment:['Sambung Draf Penilaian','Continue Assessment Draft','Draf baharu tidak memadam penilaian yang sudah selesai.','Your new draft does not replace completed assessments.'],
 academics:['Kemas Kini Keputusan Akademik','Update Academic Results','Simpan gred Tingkatan 3 untuk menyemak persediaan akademik anda.','Save your Form 3 grades to review your academic preparation.'],
 reviewAcademics:['Semak Keputusan Akademik','Review Academic Results','Pastikan gred terkini sebelum menjana pelan baharu.','Check your latest grades before generating a new plan.'],
 profile:['Lengkapkan Profil Saya','Complete My Profile','Lengkapkan maklumat peribadi yang belum diisi.','Fill in your missing personal details.'],
 roadmap:['Terokai Peta Laluan Pendidikan','Explore Education Roadmap','Semak pilihan pendidikan dan cadangan yang disimpan.','Review your education options and saved guidance.'],
 universities:['Semak Program Universiti','Review University Programmes','Bandingkan program dan syarat kemasukan.','Compare programmes and entry requirements.'],
 favorites:['Simpan Universiti Pilihan','Save Preferred Universities','Terokai program dan simpan universiti yang diminati.','Explore programmes and save universities that interest you.']
};

const stepIcons = {assessment: Target, resumeAssessment: ClipboardCheck, academics: SquarePen,
  reviewAcademics: ClipboardCheck, profile: UserRound, roadmap: GraduationCap, universities: Landmark, favorites: Heart};

function NextSteps({tasks, t}) {
  return <section className="hub-panel hub-next">
    <Title icon={Flag}>{t('Langkah Seterusnya', 'Next Steps')}</Title>
    <ol>{tasks.map(({id, href}) => {
      const Icon = stepIcons[id], copy = nextSteps[id];
      return Icon && copy && <li key={id}>
        <Link to={href}><i><Icon/></i><span><b>{t(copy[0], copy[1])}</b>{t(copy[2], copy[3])}</span><ArrowRight size={18}/></Link>
      </li>;
    })}</ol>
  </section>;
}

export default function StudentDashboardContent() {
  const {token, user} = useAuth();
  const [language] = useEducationLanguage();
  const t = (bm, en) => language === 'bm' ? bm : en;
  const notes = useContext(ReminderSummary).filter(n => n.reminder.systemType);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    setData(null);
    async function load() {
      const summary = await api('/student/dashboard', {token});
      if (!active) return;
      if (!summary?.statistics) throw Error('Missing dashboard');
      // Only the academic results endpoint carries the last saved result timestamp.
      const results = summary.statistics.results > 0 ?
        await api('/student/academic-results', {token}).catch(() => null) : null;
      if (active) setData({...summary, updatedAt: results?.updatedAt});
    }
    load().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [token, revision]);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) setRevision(n => n+1); };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const stats = data?.statistics;
  const plans = (data?.latestRecommendations || []).map(item => dashboardRecommendation(item, language));
  const name = user?.name?.trim().split(/\s+/)[0] || t('Pelajar', 'Student');
  return <section className="student-dashboard" lang={language === 'bm' ? 'ms' : 'en'} aria-busy={!error && !data}>
    <Welcome name={name} t={t}/>
    <Progress s={stats} t={t} loading={!error && !data}/>
    {error && <div className="hub-error" role="alert">
      {t('Maklumat papan pemuka tidak dapat dimuatkan.', 'Unable to load dashboard information.')}
      <button type="button" onClick={() => setRevision(n => n+1)}>{t('Cuba Lagi', 'Retry')}</button>
    </div>}
    <Journey t={t}/>
    <QuickActions t={t}/>
    {stats && <>
      <Interests assessment={data.careerAssessment} language={language} t={t}/>
      <Activity assessment={data.careerAssessment} updatedAt={data.updatedAt} plans={plans} language={language} t={t}/>
      <NextSteps tasks={data.tasks || []} t={t}/>
      {notes.length > 0 && <section className="hub-strip">
        <Title icon={Bell}>{t('Peringatan sistem', 'System reminders')}</Title>
        {notes.map(n => <Link key={n.id} to={paths.reminders + '?id=' + n.reminder.id}>
          {reminderContent(n.reminder, t).title}<ArrowRight size={16}/>
        </Link>)}
      </section>}
      <div className="hub-strip">
        <Link to={paths.assessment}><ClipboardCheck/>{t('Penilaian selesai', 'Assessments completed')}: {stats.assessmentCompleted} / {stats.assessmentAttempts} {t('percubaan', stats.assessmentAttempts === 1 ? 'attempt' : 'attempts')}</Link>
        <Link to="/student/history"><Bookmark/>{t('Pelan tersimpan', 'Saved plans')}: {stats.recommendations}</Link>
        <Link to="/student/favorites"><Heart/>{t('Kegemaran', 'Saved favorites')}: {stats.favorites}</Link>
      </div>
      <footer>
        <p>{t('Minat kendiri bukan ukuran kebolehan. Cadangan adalah untuk perancangan, bukan jaminan kemasukan.',
          'Interests do not measure aptitude. Recommendations are for planning, not a guarantee of admission.')}</p>
        <StudentScopeNotice/>
      </footer>
    </>}
  </section>;
}
