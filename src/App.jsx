import {ReminderSummary} from './NotificationBell';
import {Highlands} from './Explorer';
import CoveragePanel from './CoveragePanel';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Activity, ArrowLeft, ArrowRight, Award, BarChart3, Bell, BookOpen, BriefcaseBusiness, Building2, CalendarDays,
  Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, Download, Edit3,
  Eye, FileBarChart, FileText, Flag, GraduationCap, Heart, Home, IdCard, Lightbulb, Lock, LogIn,
  LogOut, Mail, MapPin, Menu, MoreHorizontal, Pencil, Phone, Plus, RefreshCcw, Save, Search, Settings,
  ShieldCheck, Sparkles, Target, Trash2, UserCircle2, Users, X
} from 'lucide-react';
import { Area, AreaChart, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from './api';
import Logo from './Logo.jsx';
import StudentProfile from './StudentProfile.jsx';
import AccountMenu from './AccountMenu.jsx';
import StudentDashboardContent from './StudentDashboard.jsx';
import {UniversityLogo,UniversityCampus,UniversityWebsite} from './UniversityMedia.jsx';
import { useAuth } from './auth';
import { GRADES, subjectNameKey } from '../shared/academics.js';
import CareerAssessment from './CareerAssessment.jsx';
import EducationRoadmap from './EducationRoadmap.jsx';
import {unifiedTitle} from './dashboardPresentation.js';
import CoursePreview from './CoursePreview.jsx';
import ProgrammeCatalogue from './ProgrammeCatalogue.jsx';
import AdminRequirementManager from './AdminRequirementManager';
import AdminReports from './AdminReports';
import UniversityForm from './UniversityForm';
import UniversityCourses from './UniversityCourses.jsx';
import EducationDisclaimer from './EducationDisclaimer.jsx';
import { useEducationLanguage } from './useEducationLanguage';
import { legacyRoadmapLocation } from './roadmapModel';
import {AdminNavigation,AdminLanguage,AcademicManagement,ProgrammeTools,AdminPagination} from './AdminWorkspace';
import StudentNavigation from './StudentNavigation';
import Reminders,{ReminderBell} from './Reminders';
import StudentScopeNotice from './StudentScopeNotice';
import {historyOutsideScope} from '../shared/studentScope.js';
import {academicSections,adminText,programmeLevels} from './adminPresentation';

const grades = GRADES;
const colour = ['blue', 'green', 'purple', 'orange'];

function useFlash() {
  const [flash, setFlash] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = (message, type = 'success') => { window.clearTimeout(timer.current); setFlash({ message, type }); if (type !== 'error') timer.current = window.setTimeout(() => setFlash(null), 4300); };
  return [flash, show];
}
function Flash({ flash }) { return flash ? <div className={`flash ${flash.type}`}><CheckCircle2 size={18} />{flash.message}</div> : null; }
function Avatar({ user, admin = false }) { return user?.avatar ? <img className="avatar" src={user.avatar} alt={user.name} /> : <div className={`avatar avatar-art ${admin ? 'admin' : ''}`}>{admin ? '👨🏻‍💼' : '👩🏻‍🎓'}</div>; }
function IconButton({ title, children, onClick, className = '' }) { return <button type="button" title={title} className={`icon-button ${className}`} onClick={onClick}>{children}</button>; }
function Button({ children, onClick, variant = 'primary', type = 'button', disabled = false, className = '' }) { return <button type={type} disabled={disabled} onClick={onClick} className={`button ${variant} ${className}`}>{children}</button>; }
function Badge({ children, status }) { const kind = (status || children || '').toString().toLowerCase(); return <span className={`badge ${kind.includes('inactive') || kind.includes('scheduled') ? 'red' : kind.includes('degree') ? 'purple' : kind.includes('diploma') ? 'amber' : 'green'}`}>{children}</span>; }
function PageHeader({ title, subtitle, action, crumbs }) { return <div className="page-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><div className="header-side">{crumbs && <div className="crumbs">{crumbs}</div>}{action}</div></div>; }
function StatCard({ icon: Icon, label, value, sub, tone = 'blue' }) { return <div className={`stat-card ${tone}`}><div className="stat-icon"><Icon size={31} /></div><div><strong className="stat-label">{label}</strong><div className="stat-value">{value}</div>{sub && <small>{sub}</small>}</div></div>; }
function Pagination({ page = 1, pages = 1, onPage }) { return <div className="pagination"><IconButton title="First" onClick={() => onPage(1)}><ChevronLeft size={18} /></IconButton><IconButton title="Previous" onClick={() => onPage(Math.max(1, page - 1))}><ArrowLeft size={17} /></IconButton>{Array.from({ length: Math.min(pages, 3) }, (_, i) => i + 1).map((number) => <button key={number} className={page === number ? 'current' : ''} onClick={() => onPage(number)}>{number}</button>)}{pages > 3 && <><button>…</button><button onClick={() => onPage(pages)}>{pages}</button></>}<IconButton title="Next" onClick={() => onPage(Math.min(pages, page + 1))}><ArrowRight size={17} /></IconButton></div>; }
function EmptyState({ title, text, action }) { return <div className="empty-state"><Sparkles size={32} /><h3>{title}</h3><p>{text}</p>{action}</div>; }

function ModalFrame({ children, label, onClose }) {
  const container = useRef(null); const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const previousFocus = document.activeElement; const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const controls = () => [...container.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])')];
    controls()[0]?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); close.current(); }
      if (event.key !== 'Tab') return;
      const items = controls(); const first = items[0]; const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKey); if (previousFocus?.isConnected) previousFocus.focus(); };
  }, []);
  return <div ref={container} className="modal-backdrop" role="dialog" aria-modal="true" aria-label={label} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>{children}</div>;
}

function Sidebar({ role }) {
  const [language] = useEducationLanguage();
  const { logout } = useAuth(); const navigate = useNavigate(); const [open, setOpen] = useState(false);
  const location = useLocation(); const drawerRef = useRef(null); const menuRef = useRef(null);
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 961px)');
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.querySelector('button')?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
      if (event.key !== 'Tab') return;
      const items = [...drawerRef.current.querySelectorAll('a[href], button:not([disabled])')];
      const first = items[0]; const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKey); menuRef.current?.focus(); };
  }, [open]);
  return <><button type="button" ref={menuRef} aria-label={language==='bm'?'Buka navigasi':'Open navigation'} aria-expanded={open} aria-controls="main-navigation" className="mobile-menu" onClick={() => setOpen(true)}><Menu /></button><aside id="main-navigation" ref={drawerRef} role={open?'dialog':undefined} aria-modal={open?true:undefined} aria-label={role==='ADMIN'&&language==='bm'?'Navigasi Admin':'Main navigation'} className={`sidebar ${role==='STUDENT'?'student-sidebar ':''}${open ? 'open' : ''}`}><div className="mobile-close"><IconButton title={language==='bm'?'Tutup navigasi':'Close navigation'} onClick={() => setOpen(false)}><X /></IconButton></div><Logo />{role === 'ADMIN' && <div className="sidebar-caption">{language==='bm'?'PENTADBIR':'ADMIN PANEL'}</div>}{role==='ADMIN'?<AdminNavigation onNavigate={()=>setOpen(false)} onLogout={()=>{logout();navigate('/login');}}/>:<StudentNavigation language={language} onNavigate={()=>setOpen(false)} onLogout={()=>{logout();navigate('/login');}}/>}</aside><button type="button" tabIndex={-1} aria-label={language==='bm'?'Tutup lapisan navigasi':'Close navigation overlay'} className="sidebar-overlay" onClick={() => setOpen(false)} /></>;
}
function Topbar({ role,collapsed,toggle,onRecent }) {
 const [language]=useEducationLanguage();
 const workspace=role==='ADMIN'?(language==='bm'?'Pengurusan akademik':'Academic workspace'):(language==='bm'?'Teroka masa depan anda':'Explore your future');
 const {user,logout}=useAuth(),navigate=useNavigate();
 const [notifications,setNotifications]=useState(false);
 return <header className="topbar topbar--account"><Logo compact/>
 <button type="button" className="rail-toggle" aria-controls="main-navigation" aria-expanded={!collapsed}
  aria-label={language==='bm'?'Togol navigasi':'Toggle navigation'} onClick={toggle}><Menu size={20}/></button>
 <div className="workspace-label">{role==='ADMIN'?<Building2 aria-hidden/>:<SignpostIcon aria-hidden/>}{workspace}</div><div className="topbar-spacer"/>{role==='ADMIN'&&<AdminLanguage/>}{role==='STUDENT'?<ReminderBell onRecent={onRecent}/>:<><IconButton title="Notifications" className="bell" onClick={()=>setNotifications(!notifications)}><Bell size={25}/></IconButton>{notifications&&<div className="info-banner notification-popover" role="status">No notification service is configured. View your dashboard tasks and saved recommendations for updates.</div>}</>}<AccountMenu user={user} role={role} onLogout={()=>{logout();navigate('/login',{replace:true});}}/></header>;
}
function Shell({ role, children }) {
 const [recent,setRecent]=useState([]);
 const [collapsed,setCollapsed]=useState(false);
 return <div className={`app-shell ${role==='ADMIN'?'admin-shell':''}${collapsed?' rail-closed':''}`}>
  <Sidebar role={role}/>
  <main className="main">
   <Topbar role={role} onRecent={setRecent} collapsed={collapsed} toggle={()=>setCollapsed(v=>!v)}/>
   <div className="content"><ReminderSummary.Provider value={recent}>{children}</ReminderSummary.Provider></div>
  </main>
 </div>;
}
function Protected({ role, children }) { const { user, loading, error, retrySession, logout } = useAuth(); if (error) return <div className="app-loading"><Logo /><p>{error}</p><Button onClick={retrySession}>Retry Connection</Button><Button variant="outline" onClick={logout}>Back to Login</Button></div>; if (loading) return <div className="app-loading"><Logo /><span>Loading EduPath…</span></div>; if (!user) return <Navigate to="/login" replace />; if (role && user.role !== role) return <Navigate to={user.role === 'ADMIN' ? '/admin/dashboard' : '/student/dashboard'} replace />; return children; }

function AuthPage({ register = false }) {
  const { login } = useAuth(); const navigate = useNavigate(); const [error, setError] = useState(''); const [sending, setSending] = useState(false); const [showPassword, setShowPassword] = useState(false); const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', phone: '', role: 'STUDENT', acceptedTerms: false, remember: false });
  const change = (event) => setForm((value) => ({ ...value, [event.target.name]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));
  async function submit(event) { event.preventDefault(); setError(''); setSending(true); try { const result = await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: register ? form : { email: form.email, password: form.password } }); login(result, form.remember); navigate(result.user.role === 'ADMIN' ? '/admin/dashboard' : '/student/dashboard'); } catch (caught) { setError(caught.message); } finally { setSending(false); } }
  return <div className="auth-page"><div className="auth-card"><section className="auth-aside"><Logo /><div className="auth-welcome"><h1>{register ? <>Create Your <em>Account</em></> : 'Welcome Back!'}</h1><p>{register ? 'Join EduPath and discover the best education pathway for your future.' : 'Login to your account and continue your educational journey with EduPath.'}</p></div><Highlands/></section><section className="auth-form"><form onSubmit={submit}><h2>{register ? 'Create Account' : 'Login to Your Account'}</h2><p className="auth-subtitle">{register ? 'Fill in the details below to create your account.' : 'Welcome back — your journey continues here.'}</p>{error && <div className="form-error">{error}</div>}{register && <div className="form-grid"><Field label="Full Name" icon={UserCircle2} name="name" value={form.name} onChange={change} placeholder="Enter your full name" required /><Field label="Email Address" icon={Mail} name="email" type="email" value={form.email} onChange={change} placeholder="Enter your email address" required /></div>}{!register && <Field label="Email Address" icon={Mail} name="email" type="email" value={form.email} onChange={change} placeholder="Enter your email address" required />}<div className={register ? 'form-grid' : ''}><Field label="Password" icon={Lock} name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={change} placeholder="Enter your password" required trailing={<button type="button" onClick={() => setShowPassword(!showPassword)}><Eye size={21} /></button>} />{register && <Field label="Confirm Password" icon={Lock} name="confirmPassword" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={change} placeholder="Confirm your password" required trailing={<button type="button" onClick={() => setShowPassword(!showPassword)}><Eye size={21} /></button>} />}</div>{register ? <><Field label="Phone Number" icon={Phone} name="phone" value={form.phone} onChange={change} placeholder="Enter your phone number" required /><label className="input-label">Role<select name="role" value={form.role} onChange={change}><option value="STUDENT">Student</option></select></label><label className="check-line"><input name="acceptedTerms" type="checkbox" checked={form.acceptedTerms} onChange={change} />I agree to the <button type="button" className="text-link" onClick={() => window.alert("EduPath provides educational guidance, not admission guarantees. Discuss your plan with a school counsellor.")}>Terms of Use</button> and <button type="button" className="text-link" onClick={() => window.alert("Your profile, grades and answers are stored in the project database and accessible to authorized administrators. Contact your school administrator about access or correction.")}>Privacy Policy</button></label></> : <div className="auth-options"><label className="check-line"><input name="remember" type="checkbox" checked={form.remember} onChange={change} /> Remember me</label><button type="button" className="text-link" onClick={() => setError("Contact your school administrator to reset your password. Email recovery is not configured.")}>Forgot Password?</button></div>}<Button type="submit" disabled={sending} className="auth-submit">{sending ? 'Please wait…' : register ? 'Register' : 'Login'}</Button><div className="or"><span />OR<span /></div><button type="button" className="outline-auth" onClick={() => navigate(register ? '/login' : '/register')}>{register ? <><LogIn size={23} />Already have an account? Login</> : <><Users size={24} />Create New Account</>}</button></form></section></div></div>;
}
function Field({ label, icon: Icon, trailing, ...input }) { return <label className="input-label">{label}<span className="input-shell"><Icon size={23} /><input {...input} />{trailing}</span></label>; }

function StudentDashboard(){return <Shell role="STUDENT"><StudentDashboardContent/></Shell>;}
function Panel({ title, link, href, children }) { return <div className="panel"><h2>{title}</h2><div className="panel-content">{children}</div>{link && <NavLink className="text-link panel-link" to={href}>{link} <ArrowRight size={17} /></NavLink>}</div>; }

function ProfilePage(){return <Shell role="STUDENT"><StudentProfile/></Shell>;}

function AcademicPage() {
  const [language]=useEducationLanguage(), t=(bm,en)=>language==='bm'?bm:en;
  const { token } = useAuth();
  const [subjects, setSubjects] = useState([]); const [savedSubjects, setSavedSubjects] = useState([]);
  const [catalog, setCatalog] = useState([]); const [updated, setUpdated] = useState(null);
  const [warning, setWarning] = useState(null); const [flash, show] = useFlash();
  const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false); const [adding, setAdding] = useState(false);
  const [selection, setSelection] = useState(''); const [customName, setCustomName] = useState('');
  const [newGrade, setNewGrade] = useState(''); const [modalError, setModalError] = useState('');
  const [removing, setRemoving] = useState(null);
  const dirty = subjects.some((s) => savedSubjects.find((saved) => saved.id === s.id)?.grade !== s.grade);
  function accept(data) {
    setSubjects(data.subjects); setSavedSubjects(data.subjects); setCatalog(data.catalog);
    setUpdated(data.updatedAt); setWarning(data.academicWarning);
  }
  async function load() {
    setLoading(true); setLoadError('');
    try { accept(await api('/student/academic-results', { token })); }
    catch (error) { setLoadError(error.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [token]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  async function save() {
    if (!dirty || busy) return;
    setBusy(true);
    try {
      const results = subjects.filter((s) => savedSubjects.find((saved) => saved.id === s.id)?.grade !== s.grade).map((s) => ({ subjectId: s.id, grade: s.grade }));
      const data = await api('/student/academic-results', { token, method: 'PUT', body: { results } });
      accept(data); show(data.message);
    } catch (error) { show(error.message, 'error'); }
    finally { setBusy(false); }
  }
  function openAdd() { setSelection(''); setCustomName(''); setNewGrade(''); setModalError(''); setAdding(true); }
  async function add(event) {
    event.preventDefault(); if (busy) return;
    const name = selection === 'custom' ? customName : selection.startsWith('name:') ? selection.slice(5) : null;
    if (!selection || !grades.includes(newGrade) || (name !== null && !name.trim())) return setModalError('Choose a subject (or enter its name) and select a grade.');
    if (name && subjects.some((s) => subjectNameKey(s.name) === subjectNameKey(name))) return setModalError('This subject is already in your results. Edit its grade instead.');
    setBusy(true); setModalError('');
    try {
      const data = await api('/student/academic-results', { token, method: 'POST', body: { ...(name !== null ? { name } : { subjectId: Number(selection.slice(3)) }), grade: newGrade } });
      accept(data); setAdding(false); show(data.message);
    } catch (error) { setModalError(error.message); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (busy || !removing) return;
    setBusy(true); setModalError('');
    try {
      const data = await api('/student/academic-results/' + removing.id, { token, method: 'DELETE' });
      accept(data); setRemoving(null); show(data.message);
    } catch (error) { setModalError(error.message); }
    finally { setBusy(false); }
  }
  const available = catalog.filter((s) => !subjects.some((own) => (s.id && own.id === s.id) || subjectNameKey(own.name) === subjectNameKey(s.name)));
  return <Shell role="STUDENT">
    <PageHeader title={t('Keputusan Akademik','Academic Results')} subtitle={t('Urus subjek dan gred Tingkatan 3 terkini anda.','Manage the subjects you actually study and your latest Form 3 grades.')}
      action={<Button onClick={openAdd} disabled={loading || !!loadError || busy || dirty}><Plus />{t("Tambah Subjek","Add Subject")}</Button>} />
    <Flash flash={flash} />
    {loading ? <div className="loading-card">{t('Memuatkan keputusan akademik anda…','Loading your academic results…')}</div> : loadError ? <div className="panel academic-error"><p role="alert">{loadError}</p><Button onClick={load}>{t('Cuba lagi','Retry')}</Button></div> : <>
      <div className="gradebook">
      <aside className="grade-summary">
        <BookOpen aria-hidden size={32}/>
        <h2>{t('Tingkatan 3','Form 3')}</h2>
        <strong>{subjects.length} {t('subjek','subjects')}</strong>
        <dl>{subjects.map(subject=><div key={subject.id}><dt>{subject.name}</dt><dd>{subject.grade}</dd></div>)}</dl>
        <p role="status">{dirty?t('Perubahan belum disimpan','Unsaved changes'):subjects.length?t('Disimpan','Saved'):t('Belum ada subjek','No subjects')}</p>
        <small>{t('Kemas kini terakhir','Last updated')}: {updated?new Intl.DateTimeFormat(language==='bm'?'ms-MY':'en-MY',{dateStyle:'medium'}).format(new Date(updated)):t('Belum disimpan','No saved results')}</small>
      </aside>
      <div>
      {warning && <div className="info-banner academic-warning" role="status"><CircleHelp /><div>{warning} <NavLink className="text-link" to="/student/roadmap">{t('Lihat Peta Laluan Pendidikan ','View Education Roadmap ')}<ArrowRight size={16} /></NavLink></div></div>}
      {dirty && <div className="info-banner" role="status">{t('Simpan perubahan atau tetapkan semula gred sebelum menambah atau membuang subjek.','You have unsaved grade changes. Save Changes or Reset before adding or removing subjects.')}</div>}
      <section className="results-card panel academic-editor">
        <h2><ClipboardCheck />{t('Keputusan subjek','Subject Results')}</h2>
        <p className="academic-help">{t('Pilih gred untuk mengubahnya. Subjek yang ditambah atau dibuang disimpan serta-merta.','Only your saved subjects appear here. Use the grade dropdown to edit a result; adding or removing a subject saves immediately.')}</p>
        {!subjects.length ? <EmptyState title={t('Tiada subjek lagi','No subjects added yet')} text={t('Pilih subjek atau masukkan nama sendiri dan pilih gred.','Choose a common subject or enter a custom subject, then select its grade.')} action={<Button onClick={openAdd}><Plus />{t("Tambah Subjek","Add Subject")}</Button>} /> : <div className="results-table">
          <div className="result-head"><span>No.</span><span>{t("Nama subjek","Subject Name")}</span><span>{t("Ubah gred","Edit Grade")}</span><span className="remove-heading">{t("Padam","Delete")}</span></div>
          {subjects.map((subject, index) => <div className="result-row" key={subject.id}>
            <span>{index + 1}</span><strong>{subject.name}{subject.category === 'Student custom' && <small className="custom-subject-label">{t('Subjek sendiri','Custom subject')}</small>}</strong>
            <select value={subject.grade} disabled={busy} onChange={(e) => setSubjects((items) => items.map((s) => s.id === subject.id ? { ...s, grade: e.target.value } : s))} aria-label={subject.name + t(' gred',' grade')}>{grades.map((grade) => <option key={grade}>{grade}</option>)}</select>
            <button type="button" className="icon-button danger" disabled={busy || dirty} title={t('Padam ','Delete ') + subject.name} aria-label={t('Padam ','Delete ') + subject.name} onClick={() => { setModalError(''); setRemoving(subject); }}><Trash2 size={19} /></button>
          </div>)}
        </div>}
        <div className="grade-note"><CircleHelp /><span><strong>{t('Gred yang disokong:','Supported grades:')}</strong> {grades.join(' · ')}. {t('Masukkan gred yang tertera dalam keputusan sekolah anda.','Enter the grade shown on your school results.')}</span></div>
        <div className="form-actions"><Button variant="outline" disabled={busy || !dirty} onClick={() => setSubjects(savedSubjects)}><RefreshCcw />{t("Tetap semula","Reset")}</Button><Button onClick={save} disabled={busy || !dirty}><Save />{busy ? t('Menyimpan…','Saving…') : t('Simpan Perubahan','Save Changes')}</Button></div>
      </section>
    </div></div></>}
    {adding && <ModalFrame label={t('Tambah Subjek','Add Subject')} onClose={() => { if (!busy) setAdding(false); }}>
      <form className="modal" onSubmit={add}>
        <div className="modal-head"><h2>{t('Tambah Subjek','Add Subject')}</h2><button type="button" className="icon-button" aria-label="Close" disabled={busy} onClick={() => setAdding(false)}><X /></button></div>
        <div className="modal-body academic-modal-body">
          {modalError && <div className="form-error" role="alert">{modalError}</div>}
          <label className="input-label">{t('Subjek','Subject')}<select value={selection} onChange={(e) => { setSelection(e.target.value); setModalError(''); }} required disabled={busy}><option value="">{t('Pilih subjek','Choose a subject')}</option>{available.map((s) => <option key={s.code} value={s.id ? 'id:' + s.id : 'name:' + s.name}>{s.name}</option>)}<option value="custom">{t('Lain-lain — masukkan subjek sendiri','Other — enter a custom subject')}</option></select></label>
          {selection === 'custom' && <label className="input-label">{t('Nama Subjek Sendiri','Custom Subject Name')}<input value={customName} onChange={(e) => setCustomName(e.target.value)} maxLength={100} required disabled={busy} placeholder="e.g. Japanese Language" /></label>}
          <label className="input-label">{t('Gred','Grade')}<select value={newGrade} onChange={(e) => setNewGrade(e.target.value)} required disabled={busy}><option value="">{t('Pilih gred','Select grade')}</option>{grades.map((g) => <option key={g}>{g}</option>)}</select></label>
          <p>{t('Hanya subjek yang ditambah akan dipaparkan. Subjek sendiri menyumbang kepada indeks gred keseluruhan tetapi tidak dianggap setara dengan Matematik atau Sains.','Only subjects you add will appear in your results. Custom subjects contribute to the overall grade index but are not assumed equivalent to Mathematics or Science.')}</p>
        </div>
        <div className="modal-actions"><Button variant="outline" disabled={busy} onClick={() => setAdding(false)}>{t('Batal','Cancel')}</Button><Button type="submit" disabled={busy}>{busy ? t('Menambah…','Adding…') : t('Tambah Subjek','Add Subject')}</Button></div>
      </form>
    </ModalFrame>}
    {removing && <ModalFrame label={t('Buang Subjek','Remove Subject')} onClose={() => { if (!busy) setRemoving(null); }}>
      <div className="modal"><div className="modal-head"><h2>{t('Buang Subjek?','Remove Subject?')}</h2></div><div className="modal-body academic-modal-body">
        {modalError && <div className="form-error" role="alert">{modalError}</div>}
        <p>{t('Buang ','Remove ')}<strong>{removing.name}</strong>{t(' bersama grednya daripada keputusan akademik anda?',' and its grade from your academic results?')}</p><p>{t('Hanya keputusan anda ini akan dibuang. Katalog subjek, pelajar lain dan sejarah cadangan anda tidak dipadamkan.','This removes only your result. The global subject catalogue, other students and your recommendation history will not be deleted.')}</p>
      </div><div className="modal-actions"><Button variant="outline" disabled={busy} onClick={() => setRemoving(null)}>{t('Batal','Cancel')}</Button><Button disabled={busy} onClick={remove}>{busy ? t('Membuang…','Removing…') : t('Buang Subjek','Remove Subject')}</Button></div></div>
    </ModalFrame>}
  </Shell>;
}

function AssessmentPage() {
  return <Shell role="STUDENT"><CareerAssessment /></Shell>;
}
function RoadmapPage() { return <Shell role="STUDENT"><EducationRoadmap /></Shell>; }
function CoursePreviewPage() { return <Shell role="STUDENT"><CoursePreview /></Shell>; }
function LegacyRecommendationRedirect() {
  const { id } = useParams(); const { search, hash } = useLocation();
  return <Navigate replace to={legacyRoadmapLocation(id, search, hash)} />;
}
async function downloadPdf(path, token, name, show) {
  try { const blob = await api(path, { token }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (error) { show(error.message, 'error'); }
}
function HistoryPage() {
  const [language]=useEducationLanguage(), t=(bm,en)=>language==='bm'?bm:en;
  const { token } = useAuth(); const [items, setItems] = useState(null); const [flash, show] = useFlash();
  useEffect(() => { api('/student/recommendations', { token }).then((d) => setItems(d.recommendations)).catch((e) => show(e.message, 'error')); }, [token]);
  return <Shell role="STUDENT"><PageHeader title={t('Sejarah Cadangan','Recommendation History')} subtitle={t('Pelan dan laporan anda yang terdahulu.','Your previously generated plans and reports.')} /><Flash flash={flash} />{items === null ? <p>Loading history…</p> : items.length ? <section className="plan-archive">{items.map((r) => <div className="list-row history-row" key={r.id}>
  <time dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleDateString(language==='bm'?'ms-MY':'en-MY',{month:'short',day:'numeric'})}</time><div><strong>{r.decisionTrace?.unifiedRoadmap ? unifiedTitle(r.decisionTrace.unifiedRoadmap,language) : r.decisionTrace?.courseRoadmap?.programme?.name || r.decisionTrace?.catalogueSnapshot?.programme?.name || r.programme?.name || 'Education plan'}</strong><small>{new Date(r.createdAt).toLocaleString('en-MY')}</small>{historyOutsideScope(r)&&<StudentScopeNotice historical/>}</div><NavLink to={'/student/roadmap/' + r.id}><Button variant="outline">{t('Lihat','View')}</Button></NavLink><Button variant="outline" onClick={() => downloadPdf('/student/recommendations/' + r.id + '/download', token, 'EduPath-' + r.id, show)}><Download />PDF</Button></div>)}</section> : <EmptyState title={t("Tiada cadangan tersimpan","No saved recommendations")} text={t("Teroka pilihan anda dan simpan pelan pertama.","Explore your options and save your first plan.")} action={<NavLink to="/student/roadmap"><Button>{t("Buka Peta Laluan Pendidikan","Open Education Roadmap")}</Button></NavLink>} />}</Shell>;
}
function UniversitiesPage() {
  const location=useLocation(),code=new URLSearchParams(location.search).get('code');
  const {token}=useAuth(),[language,setLanguage]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
  const [universities,setUniversities]=useState([]),[selected,setSelected]=useState(null),[tab,setTab]=useState('About'),[favorite,setFavorite]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[reload,setReload]=useState(0);
  const [flash,show]=useFlash(),requestId=useRef(0);
  async function open(universityCode) {
    const revision=++requestId.current;setLoading(true);setSelected(null);setError('');
    try {const data=await api('/universities/'+encodeURIComponent(universityCode),{token});if(revision===requestId.current){setSelected(data.university);setFavorite(data.favorite);setTab('About');}}
    catch(e){if(revision===requestId.current)setError(e.message);}finally{if(revision===requestId.current)setLoading(false);}
  }
  useEffect(()=>{let active=true;api('/universities',{token}).then(data=>{if(!active)return;setUniversities(data.universities);const chosen=data.universities.find(u=>u.universityCode.toLowerCase()===code?.toLowerCase())||data.universities[0];if(chosen)open(chosen.universityCode);else setLoading(false);}).catch(e=>{if(active){setError(e.message);setLoading(false);}});return()=>{active=false;requestId.current++;};},[token,code,reload]);
  async function toggleFavorite(){if(!selected)return;try{const data=await api('/student/favorites/'+selected.id,{token,method:'POST'});setFavorite(data.favorite);show(data.message);}catch(e){show(e.message,'error');}}
  const labels={About:t('Tentang Universiti','About'),Courses:t('Program dan Syarat Kemasukan','Programmes and Entry Requirements'),Careers:t('Peluang Kerjaya','Career Opportunities'),Website:t('Laman Rasmi','Official Website')};
  return <Shell role="STUDENT"><PageHeader title={t('Maklumat Universiti','University Information')} subtitle={t('Terokai empat universiti dan butiran program rasmi.','Explore the four universities and official programme details.')} />
    <EducationDisclaimer t={t}/>
    <div className="career-language"><button onClick={()=>setLanguage('bm')} aria-pressed={language==='bm'}>BM</button><button onClick={()=>setLanguage('en')} aria-pressed={language==='en'}>EN</button></div><Flash flash={flash}/>
    {error&&<div className="form-error" role="alert">{error}<Button variant="outline" onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</Button></div>}
    <div className="campus-directory"><div className="university-tabs">{universities.map(item=><button aria-pressed={selected?.id===item.id} className={selected?.id===item.id?'selected':''} onClick={()=>open(item.universityCode)} key={item.id}><UniBadge code={item.universityCode}/><div><strong>{item.universityCode}</strong><span>{item.name}</span></div></button>)}</div>
    <div className="campus-entry">{loading?<p role="status">{t('Memuatkan maklumat universiti…','Loading university information…')}</p>:!selected?<p>{t('Tiada universiti tersedia.','No universities available.')}</p>:<>
      <section className={'university-hero panel '+(tab==='Courses'?'university-hero-compact':'')}><div className="uni-about"><UniBadge code={selected.universityCode} large/><div><h2>{selected.name} ({selected.universityCode})</h2><p>{selected.about}</p><div className="uni-meta"><span><MapPin/><b>{t('Lokasi universiti','University location')}</b>{selected.location}, {selected.state}</span><span><CalendarDays/><b>{t('Ditubuhkan','Established')}</b>{selected.established}</span><span><Activity/><b>{t('Laman web','Website')}</b><a href={selected.website} target="_blank" rel="noreferrer">{selected.website}</a></span></div></div></div><UniversityCampus code={selected.universityCode} t={t}/></section>
      <div className="university-details-tabs">{Object.entries(labels).map(([key,label])=><button className={tab===key?'active':''} onClick={()=>setTab(key)} key={key}>{label}</button>)}</div>
      {tab==='Courses'&&<UniversityCourses key={selected.id} provider={selected.universityCode} t={t}/>}
      {tab==='About'&&<InfoPanel icon={CircleHelp} title={labels.About}><p>{selected.about}</p><p>{t('Lokasi universiti bukan bukti bahawa setiap program ditawarkan di kampus itu. Fakulti dan kampus sebenar disenaraikan dalam penapis serta butiran setiap kursus.','University location does not prove every programme is offered there. Recorded faculties and campuses appear in the course filters and each course detail.')}</p><Button onClick={()=>setTab('Courses')}>{t('Lihat program, fakulti dan kampus','View programmes, faculties and campuses')}</Button></InfoPanel>}
      {tab==='Careers'&&<InfoPanel icon={BriefcaseBusiness} title={labels.Careers}><ul>{(Array.isArray(selected.careerOpportunities)?selected.careerOpportunities:[]).map(c=><li key={c}>{c}</li>)}</ul><p>{t('Bidang penerokaan daripada katalog, bukan jaminan pekerjaan.','Exploration fields from the catalogue, not guaranteed employment.')}</p></InfoPanel>}
      {tab==='Website'&&<InfoPanel icon={Activity} title={labels.Website}><UniversityWebsite code={selected.universityCode} t={t}/></InfoPanel>}
      <section className="favorite-cta"><Heart className={favorite?'liked':''}/><div><strong>{selected.universityCode}</strong><p>{t('Simpan universiti ini untuk rujukan.','Save this university for reference.')}</p></div><Button variant="outline" onClick={toggleFavorite}><Heart fill={favorite?'currentColor':'none'}/>{favorite?t('Disimpan','Saved to Favorites'):t('Tambah Kegemaran','Add to Favorites')}</Button><Button onClick={()=>window.open(selected.website,'_blank','noopener,noreferrer')}>{t('Laman Rasmi','Official Website')}</Button></section>
    </>}</div></div>
  </Shell>;
}
function UniBadge({ code, large = false }) { return <UniversityLogo code={code} large={large}/>; }
function InfoPanel({ icon: Icon, title, children }) { return <div className="info-panel panel"><h2><span className="round-icon blue"><Icon /></span>{title}</h2>{children}</div>; }
function FavoritesPage() {
  const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
  const { token } = useAuth(); const [items, setItems] = useState(null); const [flash, show] = useFlash();
  const load = () => api('/student/favorites', { token }).then((d) => setItems(d.favorites)).catch((e) => show(e.message, 'error'));
  useEffect(() => { load(); }, [token]);
  async function remove(id) { try { await api('/student/favorites/' + id, { token, method: 'POST' }); await load(); } catch (e) { show(e.message, 'error'); } }
  return <Shell role="STUDENT"><PageHeader title={t("Kegemaran Saya","My Favorites")} subtitle={t("Universiti yang anda simpan.","Your saved universities are all in one place.")} /><Flash flash={flash} />{items === null ? <p>Loading favorites…</p> : !items.length ? <EmptyState title={t("Belum ada universiti kegemaran","No favorite universities yet")} text={t("Teroka dan simpan universiti yang anda minati.","Browse partner universities and save the ones that interest you.")} action={<NavLink to="/student/universities"><Button>{t("Teroka Universiti","Explore Universities")}</Button></NavLink>} /> : <div className="favorites-grid">{items.map(({ id, university }) => <div className="favorite-card panel" key={id}><UniBadge code={university.universityCode} large /><h2>{university.name}</h2><p><MapPin />{university.location}, {university.state}</p><NavLink to={'/student/universities?code=' + university.universityCode}><Button variant="outline">{t("Lihat Universiti","View University")}</Button></NavLink><Button variant="outline" onClick={() => remove(university.id)}>Remove Favorite</Button></div>)}</div>}</Shell>;
}

function AdminDashboard() {
  const { token } = useAuth(); const [language]=useEducationLanguage(),tr=s=>adminText(language,s); const [data, setData] = useState(null); const [error, setError] = useState(''); useEffect(() => { api('/admin/dashboard', { token }).then(setData).catch((caught) => setError(caught.message)); }, [token]); const metric = data?.metrics || {};
  const pie = [{ name: tr('Students'), value: metric.totalStudents || 0, color: '#1f78f0' }, { name: tr('Academic Records'), value: metric.academicRecords || 0, color: '#33b659' }, { name: tr('Completed Career Assessments'), value: metric.assessments || 0, color: '#8148d9' }, { name: tr('Recommendations'), value: metric.recommendationCount || 0, color: '#ff9b0d' }, { name: tr('Universities'), value: metric.universityCount || 0, color: '#ed5d87' }];
  return <Shell role="ADMIN"><PageHeader title={tr("Admin Dashboard")} subtitle={tr("Overview of students and academic references.")} />{error && <div className="form-error">{error}</div>}<div className="registrar"><section className="four-stats"><StatCard icon={Users} label={tr("Total Students")} value={metric.totalStudents ?? '—'} sub={tr("All registered students")} tone="blue" /><StatCard icon={UserCircle2} label={tr("Active Students")} value={metric.activeStudents ?? '—'} sub={tr("Active accounts")} tone="green" /><StatCard icon={UserCircle2} label={tr("Inactive Students")} value={metric.inactiveStudents ?? '—'} sub={tr("Inactive accounts")} tone="pink" /><StatCard icon={CalendarDays} label={tr("New Registrations")} value={metric.newRegistrations ?? '—'} sub={tr("Last 30 days")} tone="orange" /></section><section className="charts-grid"><div className="chart-card panel"><h2>{tr("Student Registration Trend")}</h2><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><LineChart data={data?.trends || []}><XAxis dataKey="date" /><YAxis /><Tooltip /><Legend /><Line type="monotone" dataKey="students" name={tr("New Students")} stroke="#1674f7" strokeWidth={3} dot={{ r: 4 }} /><Line type="monotone" dataKey="active" name={tr("Active Students")} stroke="#08a752" strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div></div><div className="chart-card panel"><h2>{tr("Data Overview")}</h2><div className="pie-layout"><ResponsiveContainer width="48%" height={240}><PieChart><Pie data={pie} dataKey="value" innerRadius="53%" outerRadius="90%" paddingAngle={2}>{pie.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie></PieChart></ResponsiveContainer><div className="pie-legend">{pie.map((item) => <span key={item.name}><i style={{ background: item.color }} />{item.name}<b>{item.value}</b></span>)}</div></div></div></section><section className="admin-bottom"><Panel title={tr("Recent Activity")} link={tr("View Students")} href="/admin/students"><div className="activity-table"><div className="activity-head"><span>{tr("Activity")}</span><span>{tr("User")}</span><span>{tr("Time")}</span><span>{tr("Details")}</span></div>{data?.activities?.length ? data.activities.map((item, index) => <div className="activity-row" key={`${item.user}-${index}`}><span><i className="activity-icon"><Users /></i>{tr(item.activity)}</span><span>{item.user}</span><span>{new Intl.DateTimeFormat(language==='bm'?'ms-MY':'en-MY', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.time))}</span><span>{item.details}</span></div>) : <div className="activity-row"><span>{tr(data ? 'No recent registrations.' : 'Loading activity…')}</span></div>}</div></Panel><div className="quick-actions panel"><h2>{tr("Quick Actions")}</h2>{[['Manage Students', '/admin/students', Users], ['Academic Management', '/admin/academic-information', GraduationCap], ['Reports', '/admin/reports', FileBarChart]].map(([label, href, Icon]) => <NavLink to={href} key={href}><Icon />{tr(label)}<ChevronRight /></NavLink>)}</div></section></div></Shell>;
}

function AcademicHub() { return <Shell role="ADMIN"><AcademicManagement/></Shell>; }
function SignpostIcon(props) { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}><path d="M12 22V2M5 6h13l-3 3 3 3H5l3-3-3-3zm2 8h12l-3 3 3 3H7" /></svg>; }

const resourceConfig = {
  students: { title: 'Manage Students', subtitle: 'View, manage and monitor all student accounts in the EduPath system.', label: 'Student', endpoint: 'students', key: 'name', columns: [['studentProfile.studentId', 'Student ID'], ['name', 'Student Name'], ['email', 'Email'], ['studentProfile.formClass', 'Form / Class'], ['status', 'Status'], ['createdAt', 'Registration Date']], stats: [['Total Students', '1,245', Users, 'blue'], ['Active Students', '1,180', UserCircle2, 'green'], ['Inactive Students', '65', UserCircle2, 'pink'], ['New Registrations', '87', CalendarDays, 'orange']], fields: [['name', 'Student Name'], ['email', 'Email'], ['phone', 'Phone'], ['password', 'Password (required for new students; leave blank to keep)', 'password'], ['status', 'Status']] },
  'subject-packages': { title: 'Subject Packages', subtitle: 'Create, update and manage subject packages for Form 4 and Form 5 streams.', label: 'Subject Package', endpoint: 'subject-packages', key: 'name', columns: [['packageId', 'Package ID'], ['name', 'Subject Package / Stream'], ['formLevel', 'Form Level'], ['subjects', 'Total Subjects'], ['status', 'Status'], ['updatedAt', 'Last Updated']], stats: [['Total Subject Packages', '12', BookOpen, 'blue'], ['Active Packages', '10', CheckCircle2, 'green'], ['Inactive Packages', '2', Activity, 'orange'], ['Total Subjects Used', '98', ClipboardCheck, 'purple']], fields: [['packageId', 'Package ID'], ['name', 'Package Name'], ['description', 'Description', 'textarea'], ['formLevel', 'Form Level'], ['subjects', 'Subjects (comma-separated)'], ['status', 'Status']] },
  pathways: { title: 'Education Pathways', subtitle: 'Create, update and manage education pathways that students can choose after SPM.', label: 'Pathway', endpoint: 'pathways', key: 'name', columns: [['pathwayId', 'Pathway ID'], ['name', 'Pathway Name'], ['type', 'Pathway Type'], ['description', 'Description'], ['status', 'Status'], ['updatedAt', 'Last Updated']], stats: [['Total Pathways', '16', SignpostIcon, 'blue'], ['Active Pathways', '13', CheckCircle2, 'green'], ['Inactive Pathways', '2', Activity, 'orange'], ['Total Linked Programmes', '86', ClipboardCheck, 'purple']], fields: [['pathwayId', 'Pathway ID'], ['name', 'Pathway Name'], ['type', 'Pathway Type'], ['description', 'Description', 'textarea'], ['status', 'Status']] },
  programmes: { title: 'Manage Programmes', subtitle: 'Create, update and manage all programmes (Foundation, Diploma and Degree) offered by universities.', label: 'Programme', endpoint: 'programmes', key: 'name', columns: [['displayOfficialCode', 'Programme Code'], ['name', 'Programme Name'], ['level', 'Level'], ['fieldOfStudy', 'Field of Study'], ['university.universityCode', 'University'], ['duration', 'Duration'], ['status', 'Status'], ['updatedAt', 'Last Updated']], stats: [['Total Programmes', '156', GraduationCap, 'blue'], ['Active Programmes', '132', CheckCircle2, 'green'], ['Inactive Programmes', '24', Activity, 'orange'], ['Universities Offering', '4', Building2, 'purple']], fields: [['officialCode', 'Official Programme Code', 'official-code'], ['programmeCode', 'Internal Catalogue Identifier', 'internal-code'], ['name', 'Programme Name'], ['fieldOfStudy', 'Field of Study'], ['level', 'Level'], ['duration', 'Duration'], ['careers', 'Careers (comma-separated)'], ['universityId', 'University', 'university'], ['pathwayId', 'Pathway', 'pathway'], ['status', 'Status']] },
  universities: { title: 'Universities', subtitle: 'Create, update and manage universities in the system.', label: 'University', endpoint: 'universities', key: 'name', columns: [['universityCode', 'University Code'], ['name', 'University Name'], ['type', 'Type'], ['location', 'Location'], ['state', 'State'], ['programmes', 'Total Programmes'], ['status', 'Status'], ['updatedAt', 'Last Updated']], stats: [['Total Universities', '4', Building2, 'blue'], ['Active Universities', '4', CheckCircle2, 'green'], ['Inactive Universities', '0', Activity, 'orange'], ['Total Programmes', '156', GraduationCap, 'purple']] }
};
function getValue(object, key) { return key.split('.').reduce((value, part) => value?.[part], object); }
function AdminResourcePage({resource}) {
  const config=resourceConfig[resource],{token}=useAuth(),[language]=useEducationLanguage(),tr=s=>adminText(language,s),t=(bm,en)=>language==='bm'?bm:en;
  const [data,setData]=useState([]),[statistics,setStatistics]=useState([]),[pageInfo,setPageInfo]=useState({page:1,pages:1,total:0});
  const [search,setSearch]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1),[reload,setReload]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[modal,setModal]=useState(null),[flash,show]=useFlash();
  useEffect(()=>{let live=true;setLoading(true);setError('');
    const timer=setTimeout(()=>api(`/admin/${config.endpoint}?page=${page}&limit=10&search=${encodeURIComponent(search)}${status?`&status=${status}`:''}`,{token}).then(result=>{
      if(!live)return;
      if(page>result.pagination.pages){setPage(Math.max(1,result.pagination.pages));return;}
      setData(result.data);setPageInfo(result.pagination);setStatistics(result.statistics||[]);
    }).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);}),180);
    return()=>{live=false;clearTimeout(timer);};
  },[token,status,search,config.endpoint,page,reload]);
  const refresh=()=>setReload(n=>n+1);
  const catalogueLink=item=>'/admin/catalogue?search='+encodeURIComponent(item.displayOfficialCode||item.name);
  const remove=async item=>{
    if(!window.confirm(t(`Padam ${item[config.key]}? Tindakan ini tidak boleh dibatalkan.`,`Delete ${item[config.key]}? This cannot be undone.`)))return;
    try{await api(`/admin/${config.endpoint}/${item.id}`,{token,method:'DELETE'});show(t('Rekod dipadam.','Record deleted.'));refresh();}catch(e){show(e.message,'error');}
  };
  const section=academicSections.find(s=>s.key===resource);
  return <Shell role="ADMIN"><PageHeader title={tr(config.title)} subtitle={section?t(...section.description):t('Lihat dan urus akaun pelajar.','View and manage student accounts.')} action={<Button onClick={()=>setModal({})}><Plus/>{tr('Add New')} {tr(config.label)}</Button>}/>
    <Flash flash={flash}/>{error&&<div role="alert" className="form-error">{error} <Button variant="outline" onClick={refresh}>{tr('Retry')}</Button></div>}
    <section className="four-stats">{config.stats.map(([label,,Icon,tone],i)=><StatCard key={label} icon={Icon} label={tr(label)} value={statistics[i]??'—'} tone={tone}/>)}</section>
    {resource==='programmes'&&<><ProgrammeTools/><CoveragePanel key={reload}/></>}
    <section className="admin-table-card panel records-register"><div className="filters">
      <label className="search-input"><Search/><input type="search" aria-label={tr('Search')} value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder={t('Cari nama atau kod…','Search name or code…')}/></label>
      <select aria-label={tr('Status')} value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">{tr('All Statuses')}</option><option value="ACTIVE">{tr('Active')}</option><option value="INACTIVE">{tr('Inactive')}</option></select>
      <Button variant="outline" onClick={()=>{setSearch('');setStatus('');setPage(1);}}><RefreshCcw/>{tr('Reset')}</Button>
    </div><div className="table-scroll" role="region" aria-label={tr(config.title)} tabIndex={0} aria-busy={loading}><table>
      <thead><tr><th>No.</th>{config.columns.map(([,label])=><th key={label}>{tr(label)}</th>)}<th>{tr('Actions')}</th></tr></thead>
      <tbody>{!loading&&!error&&data.map((item,index)=><tr key={item.id}><td data-label="No.">{(pageInfo.page-1)*10+index+1}</td>{config.columns.map(([key,label])=>{
        const value=getValue(item,key);return <td key={key} data-label={tr(label)}>{key==='status'?<Badge status={value}>{tr(value==='ACTIVE'?'Active':'Inactive')}</Badge>:key==='subjects'||key==='programmes'?(Array.isArray(value)?value.length:0):key.toLowerCase().includes('updatedat')||key==='createdAt'?value?new Intl.DateTimeFormat(language==='bm'?'ms-MY':'en-MY',{dateStyle:'medium'}).format(new Date(value)):'—':key==='level'?tr(value||'—'):value||'—'}</td>;
      })}<td data-label={tr("Actions")} className="row-actions"><IconButton title={tr('View')} onClick={()=>setModal({...item,view:true})}><Eye/></IconButton>
        {resource==='programmes'&&item.catalogueKey?<NavLink className="icon-button" title={t('Edit / arkib dalam katalog','Edit / archive in catalogue')} aria-label={t('Edit / arkib dalam katalog','Edit / archive in catalogue')} to={catalogueLink(item)}><Edit3 size={16}/></NavLink>:<><IconButton title={tr('Edit')} onClick={()=>setModal(item)}><Edit3/></IconButton><IconButton title={tr('Delete')} className="danger" onClick={()=>remove(item)}><Trash2/></IconButton></>}
      </td></tr>)}
      {(loading||error||!data.length)&&<tr><td colSpan={config.columns.length+2}>{loading?<p role="status">{tr('Loading…')}</p>:error?<p>{t('Data tidak dapat dimuatkan.','Unable to load data.')}</p>:<EmptyState title={tr('No matching records')} text={tr('Try changing your search or filters.')}/>}</td></tr>}</tbody>
    </table></div><div className="table-footer"><span>{t('Jumlah rekod','Total records')}: {pageInfo.total} · {t('Halaman','Page')} {pageInfo.page} / {pageInfo.pages}</span><AdminPagination page={pageInfo.page} pages={pageInfo.pages} onPage={setPage}/></div></section>
    {modal&&(resource==='universities'?<UniversityForm item={modal} token={token} onClose={()=>setModal(null)} onSaved={message=>{setModal(null);show(message);refresh();}}/>:<ResourceModal config={config} item={modal} token={token} onClose={()=>setModal(null)} onSaved={message=>{setModal(null);show(message);refresh();}}/>)}
  </Shell>;
}
function ResourceModal({ config, item, token, onClose, onSaved }) {
  const [language]=useEducationLanguage(),tr=s=>adminText(language,s),t=(bm,en)=>language==='bm'?bm:en;
  const isView = item.view;
  const [form, setForm] = useState(() => Object.fromEntries(config.fields.map(([key, , type]) => [key, key === 'password' ? '' : type === 'json' ? JSON.stringify(item[key] || [], null, 2) : Array.isArray(item[key]) ? item[key].join(', ') : item[key] ?? (key === 'status' ? 'ACTIVE' : '')])));
  const [choices, setChoices] = useState({ universities: [], pathways: [] }); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  useEffect(() => { if (config.endpoint !== 'programmes') return; Promise.all(['universities', 'pathways'].map((key) => api('/admin/' + key + '?limit=100', { token }).then((d) => [key, d.data]))).then((rows) => setChoices(Object.fromEntries(rows))).catch((e) => setError(e.message)); }, [config.endpoint, token]);
  const update = (e) => setForm((old) => ({ ...old, [e.target.name]: e.target.value }));
  async function submit(e) {
    e.preventDefault(); setSaving(true); setError('');
    try {
      const body = { ...form };
      if(config.endpoint==='programmes'){delete body.officialCode;if(item.id)delete body.programmeCode;}
      ['subjects', 'careers', 'careerOpportunities'].forEach((key) => { if (typeof body[key] === 'string') body[key] = body[key].split(',').map((v) => v.trim()).filter(Boolean); });
      ['universityId', 'pathwayId'].forEach((key) => { if (key in body) body[key] = body[key] ? Number(body[key]) : null; });
      if (!body.password) delete body.password;
      await api('/admin/' + config.endpoint + (item.id ? '/' + item.id : ''), { token, method: item.id ? 'PUT' : 'POST', body });
      onSaved(t(item.id?'Rekod dikemas kini.':'Rekod ditambah.',item.id?'Record updated.':'Record created.'));
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  return <ModalFrame onClose={onClose} label={`${tr(config.label)} ${tr('Details')}`}><form className="modal record-editor" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}><div className="modal-head"><h2>{isView ? tr(config.label)+' '+tr('Details') : tr(item.id?'Edit':'Add New')+' '+tr(config.label)}</h2><IconButton title={tr("Close")} onClick={onClose}><X /></IconButton></div>{error && <div className="form-error">{error}</div>}<div className="modal-body">{config.fields.filter(([key,,type]) => !(isView && key === 'password')&&type!=='internal-code').map(([key, label, type]) => <label className="input-label" key={key}>{tr(label)}{type === 'official-code' ? <><input aria-label={tr("Official Programme Code")} readOnly value={item.displayOfficialCode||''} placeholder={tr("Not assigned")} /><small>{t('Baca sahaja di sini; urus kod rasmi melalui katalog program dengan sumber yang sesuai.','Read-only here; manage official codes through the programme catalogue with supporting sources.')}{item.officialCodeOrigin==='REVIEWED_DUPLICATE_MAPPING'&&` Displayed from reviewed retained programme #${item.officialCodeReferenceId}; this record is unchanged.`}</small></> : isView ? <span className="view-value">{typeof item[key] === 'object' ? JSON.stringify(item[key], null, 2) : String(item[key] ?? '—')}</span> : ['textarea', 'json'].includes(type) ? <textarea name={key} value={form[key]} onChange={update} /> : ['university', 'pathway'].includes(type) ? <select name={key} value={form[key]} onChange={update}><option value="">{tr("No link")}</option>{choices[type === 'university' ? 'universities' : 'pathways'].map((c) => <option key={c.id} value={c.id}>{c.name} ({c.status})</option>)}</select> : key === 'level'&&config.endpoint==='programmes' ? <><select name={key} value={form[key]} onChange={update} required><option value="">{t('Pilih peringkat','Select level')}</option>{form[key]&&!programmeLevels.includes(form[key])&&<option value={form[key]}>{form[key]} ({t('rekod sedia ada','existing record')})</option>}{programmeLevels.map(v=><option key={v} value={v}>{tr(v)}</option>)}</select><small>{t('STPM dan Matrikulasi diurus sebagai Laluan Pendidikan.','STPM and Matriculation are managed as Education Pathways.')}</small></> : key === 'status' ? <select name={key} value={form[key]} onChange={update}><option value="ACTIVE">{tr("Active")}</option><option value="INACTIVE">{tr("Inactive")}</option></select> : <input type={type === 'password' ? 'password' : key === 'email' ? 'email' : 'text'} name={key} value={form[key]} onChange={update} required={['name', 'email', 'packageId', 'pathwayId', 'programmeCode', 'universityCode'].includes(key) || (key === 'password' && !item.id)} />}</label>)}{config.endpoint==='programmes'&&<details className="programme-technical-details" open={!item.id}><summary>{tr("Admin technical details")}</summary><label className="input-label">{tr("Internal Catalogue Identifier")}<input aria-label={tr("Internal Catalogue Identifier")} name="programmeCode" readOnly={!!item.id||isView} required={!item.id} value={form.programmeCode||''} onChange={update}/></label><p>{t('Pengecam dalaman, bukan kod rasmi universiti. Pengecam sedia ada ialah baca sahaja.','Internal identifier, not an official university programme code. Existing identifiers are read-only.')}</p>{item.id&&<p>Programme record ID: {item.id}</p>}</details>}</div><div className="modal-actions"><Button variant="outline" onClick={onClose}>{tr("Cancel")}</Button>{!isView && <Button type="submit" disabled={saving}>{tr(saving ? 'Saving…' : 'Save Changes')}</Button>}</div></form></ModalFrame>;
}

function ReportsPage(){return <Shell role="ADMIN"><AdminReports/></Shell>;}

function SettingsPage({role="STUDENT"}) {
  const [language]=useEducationLanguage(),tr=s=>adminText(language,s);
  const { token } = useAuth(); const [form, setForm] = useState({ currentPassword: '', password: '', confirmPassword: '' }); const [saving, setSaving] = useState(false); const [flash, show] = useFlash();
  async function save(e) { e.preventDefault(); setSaving(true); try { const d = await api('/auth/password', { token, method: 'PUT', body: form }); show(d.message); setForm({ currentPassword: '', password: '', confirmPassword: '' }); } catch (e) { show(e.message, 'error'); } finally { setSaving(false); } }
  return <Shell role={role}><PageHeader title={tr("Settings")} subtitle={language==='bm'?'Urus akaun EduPath anda.':'Manage your EduPath account.'} /><Flash flash={flash} /><section className="settings-card panel"><h2><ShieldCheck />{tr("Change Password")}</h2><form onSubmit={save}>{[['currentPassword', 'Current password'], ['password', 'New password'], ['confirmPassword', 'Confirm new password']].map(([key, label]) => <label className="input-label" key={key}>{tr(label)}<input type="password" name={key} autoComplete={key==='currentPassword'?'current-password':'new-password'} value={form[key]} required minLength={key === 'currentPassword' ? 1 : 8} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>)}<Button type="submit" disabled={saving}>{tr(saving ? 'Saving…' : 'Save Password')}</Button></form>{role==='STUDENT'&&<p>{language==='bm'?'Pemberitahuan e-mel dan kemas kini cadangan automatik belum dikonfigurasi. Pelan tersimpan boleh dilihat dalam Sejarah Cadangan.':'Email notifications and automated recommendation updates are not configured. Your saved plans remain available in Recommendation History.'}</p>}</section></Shell>;
}

export default function App() { return <Routes><Route path="/student/course-preview" element={<Protected role="STUDENT"><CoursePreviewPage /></Protected>} /><Route path="/" element={<Navigate to="/login" replace />} /><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage register />} /><Route path="/student/dashboard" element={<Protected role="STUDENT"><StudentDashboard /></Protected>} /><Route path="/student/profile" element={<Protected role="STUDENT"><ProfilePage /></Protected>} /><Route path="/student/academic-results" element={<Protected role="STUDENT"><AcademicPage /></Protected>} /><Route path="/student/career-assessment" element={<Protected role="STUDENT"><AssessmentPage /></Protected>} /><Route path="/student/recommendations" element={<Protected role="STUDENT"><LegacyRecommendationRedirect /></Protected>} /><Route path="/student/history" element={<Protected role="STUDENT"><HistoryPage /></Protected>} /><Route path="/student/roadmap" element={<Protected role="STUDENT"><RoadmapPage /></Protected>} /><Route path="/student/roadmap/:id" element={<Protected role="STUDENT"><RoadmapPage /></Protected>} /><Route path="/student/recommendations/:id" element={<Protected role="STUDENT"><LegacyRecommendationRedirect /></Protected>} /><Route path="/student/universities" element={<Protected role="STUDENT"><UniversitiesPage /></Protected>} /><Route path="/student/favorites" element={<Protected role="STUDENT"><FavoritesPage /></Protected>} /><Route path="/student/reminders" element={<Protected role="STUDENT"><Shell role="STUDENT"><Reminders/></Shell></Protected>} />
<Route path="/student/settings" element={<Protected role="STUDENT"><SettingsPage /></Protected>} /><Route path="/admin/dashboard" element={<Protected role="ADMIN"><AdminDashboard /></Protected>} /><Route path="/admin/students" element={<Protected role="ADMIN"><AdminResourcePage key="students" resource="students" /></Protected>} /><Route path="/admin/academic-information" element={<Protected role="ADMIN"><AcademicHub /></Protected>} /><Route path="/admin/subject-packages" element={<Protected role="ADMIN"><AdminResourcePage key="subject-packages" resource="subject-packages" /></Protected>} /><Route path="/admin/pathways" element={<Protected role="ADMIN"><AdminResourcePage key="pathways" resource="pathways" /></Protected>} /><Route path="/admin/entry-requirements" element={<Protected role="ADMIN"><Shell role="ADMIN"><AdminRequirementManager /></Shell></Protected>} /><Route path="/admin/catalogue" element={<Protected role="ADMIN"><Shell role="ADMIN"><ProgrammeCatalogue admin /></Shell></Protected>} /><Route path="/admin/programmes" element={<Protected role="ADMIN"><AdminResourcePage key="programmes" resource="programmes" /></Protected>} /><Route path="/admin/universities" element={<Protected role="ADMIN"><AdminResourcePage key="universities" resource="universities" /></Protected>} /><Route path="/admin/settings" element={<Protected role="ADMIN"><SettingsPage role="ADMIN"/></Protected>}/><Route path="/admin/reports" element={<Protected role="ADMIN"><ReportsPage /></Protected>} /><Route path="*" element={<Navigate to="/login" replace />} /></Routes>; }
