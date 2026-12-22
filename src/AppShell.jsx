import {useEffect, useRef, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {Bell, Compass, Menu, X} from 'lucide-react';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {HeaderWave, TrailSign} from './WorkspaceArt';
import {AdminNavigation} from './AdminWorkspace';
import StudentNavigation from './StudentNavigation';
import {ReminderBell} from './Reminders';
import {ReminderSummary} from './NotificationBell';
import AccountMenu from './AccountMenu';
import Logo from './Logo';
import {IconButton, LanguageSwitch} from './Interface';

function Sidebar({admin, language, onLogout}) {
  const bm = language === 'bm';
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const drawerRef = useRef(null);
  const menuRef = useRef(null);
  const Navigation = admin ? AdminNavigation : StudentNavigation;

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
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKey); menuRef.current?.focus({preventScroll:true}); };
  }, [open]);

  return <>
    <IconButton ref={menuRef} title={bm ? 'Buka navigasi' : 'Open navigation'}
      aria-expanded={open} aria-controls="main-navigation" className="mobile-menu"
      onClick={() => setOpen(true)}><Menu /></IconButton>
    <aside id="main-navigation" ref={drawerRef} role={open ? 'dialog' : undefined}
      aria-modal={open || undefined} aria-label={bm ? 'Navigasi utama' : 'Main navigation'}
      className={`sidebar ${admin ? '' : 'student-sidebar'}${open ? ' open' : ''}`}>
      <div className="mobile-close">
        <IconButton title={bm ? 'Tutup navigasi' : 'Close navigation'} onClick={() => setOpen(false)}><X /></IconButton>
      </div>
      <Logo />
      <Navigation language={language} onNavigate={() => setOpen(false)} onLogout={onLogout} />
      {!admin && <TrailSign />}
    </aside>
    <button type="button" tabIndex={-1} aria-label={bm ? 'Tutup lapisan navigasi' : 'Close navigation overlay'}
      className="sidebar-overlay" onClick={() => setOpen(false)} />
  </>;
}

function AdminNotice({bm}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const notice = useRef(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!trigger.current?.contains(event.target) && !notice.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);
  return <>
    <IconButton ref={trigger} className="bell" title={bm ? 'Pemberitahuan' : 'Notifications'}
      aria-expanded={open} aria-controls={open ? 'admin-notice' : undefined}
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}
      onClick={() => setOpen(!open)}><Bell size={21} /></IconButton>
    {open && <div ref={notice} id="admin-notice" className="info-banner notification-popover" role="status">
      {bm ? 'Pemberitahuan belum disediakan. Semak papan pemuka untuk perkembangan terkini.'
        : 'Notifications are not configured. Check your dashboard for updates.'}
    </div>}
  </>;
}

function WorkspaceTitle({bm, admin}) {
  const [lead, accent] = admin
    ? (bm ? ['Pentadbiran', 'EduPath'] : ['EduPath', 'Administration'])
    : (bm ? ['Teroka', 'Masa Depan Anda'] : ['Explore', 'Your Future']);
  return <div className="workspace-label">
    {!admin && <Compass aria-hidden="true" />}
    <span>{lead} <em>{accent}</em></span>
  </div>;
}

function Topbar({role, bm, collapsed, toggle, onRecent, onLogout}) {
  const {user} = useAuth();
  const admin = role === 'ADMIN';
  return <header className="topbar topbar--account">
    <HeaderWave />
    <IconButton className="rail-toggle" aria-controls="main-navigation" aria-expanded={!collapsed}
      title={bm ? 'Togol navigasi' : 'Toggle navigation'} onClick={toggle}>
      <Menu size={22} />
    </IconButton>
    <Logo compact />
    <WorkspaceTitle admin={admin} bm={bm} />
    <div className="topbar-spacer" />
    {admin ? <AdminNotice bm={bm} /> : <ReminderBell onRecent={onRecent} />}
    <AccountMenu user={user} role={role} onLogout={onLogout} />
    <LanguageSwitch />
  </header>;
}

export default function Shell({role, children}) {
  const [language] = useEducationLanguage();
  const {logout} = useAuth();
  const navigate = useNavigate();
  const [recent, setRecent] = useState([]);
  const [collapsed, setCollapsed] = useState(false);
  const admin = role === 'ADMIN';
  const bm = language === 'bm';
  function signOut(replace) {
    logout();
    navigate('/login', {replace});
  }
  return <div className={`app-shell ed-shell ${admin ? 'admin-shell' : 'student-shell'}${collapsed ? ' rail-closed' : ''}`}>
    <a className="skip-content" href="#workspace" onClick={event => { event.preventDefault(); document.getElementById('workspace')?.focus(); }}>{bm ? 'Langkau ke kandungan' : 'Skip to content'}</a>
    <Sidebar admin={admin} language={language} onLogout={() => signOut(false)} />
    <div className="main">
      <Topbar role={role} bm={bm} onRecent={setRecent} collapsed={collapsed}
        toggle={() => setCollapsed(value => !value)} onLogout={() => signOut(true)} />
      <main className="content" id="workspace" tabIndex={-1}>
        <ReminderSummary.Provider value={recent}>{children}</ReminderSummary.Provider>
      </main>
    </div>
  </div>;
}
