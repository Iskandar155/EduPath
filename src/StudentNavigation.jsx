import {NavLink} from 'react-router-dom';
import {AlarmClock,Home,UserCircle2,ClipboardCheck,Target,GraduationCap,Building2,FileText,Heart,Settings,LogOut} from 'lucide-react';
import './student-navigation.css';

export const studentNavigation=[
 {title:'MAIN',items:[
  ['Dashboard','/student/dashboard',Home],
  ['My Profile','/student/profile',UserCircle2],
  ['Academic Results','/student/academic-results',ClipboardCheck],
  ['Career Assessment','/student/career-assessment',Target]
 ]},
 {title:'PLANNING',items:[
  ['Education Roadmap','/student/roadmap',GraduationCap],
  ['Universities','/student/universities',Building2],
  ['Recommendation History','/student/history',FileText],
  ['My Favorites','/student/favorites',Heart],
  ['My Reminders','/student/reminders',AlarmClock]
 ]},
 {title:'SYSTEM',items:[['Settings','/student/settings',Settings]]}
];

function StudentMenuItem({item,language,onNavigate}){
 const [label,href,Icon]=item;
 return <NavLink to={href} onClick={onNavigate} className={({isActive})=>'side-link student-menu-item'+(isActive?' active':'')}>
  <Icon size={20} strokeWidth={1.8} aria-hidden="true"/>
  <span>{language==='bm'?({'/student/dashboard':'Papan Pemuka','/student/profile':'Profil Saya',
   '/student/academic-results':'Keputusan Akademik','/student/career-assessment':'Penilaian Kerjaya',
   '/student/universities':'Universiti','/student/history':'Sejarah Cadangan',
   '/student/favorites':'Kegemaran Saya','/student/settings':'Tetapan',
   '/student/roadmap':'Peta Laluan Pendidikan','/student/reminders':'Peringatan Saya'}[href]||label):label}</span>
 </NavLink>;
}

export default function StudentNavigation({onNavigate,onLogout,language='en'}){
 const bm=language==='bm';
 function section(group,footer=false){return <section className={'student-nav-group'+(footer?' student-nav-system':'')} key={group.title} aria-labelledby={'student-nav-'+group.title.toLowerCase()}>
  <h2 id={'student-nav-'+group.title.toLowerCase()}>{bm?{MAIN:'UTAMA',PLANNING:'PERANCANGAN',SYSTEM:'SISTEM'}[group.title]:group.title}</h2>
  <div className="student-nav-items">{group.items.map(item=><StudentMenuItem key={item[1]} item={item} language={language} onNavigate={onNavigate}/>)}</div>
  {footer&&<button type="button" className="side-link student-menu-item logout" onClick={onLogout}><LogOut size={20} strokeWidth={1.8} aria-hidden="true"/><span>{bm?'Log keluar':'Logout'}</span></button>}
 </section>;}
 return <nav className="student-navigation" aria-label={bm?'Navigasi pelajar':'Student navigation'}>
  <div className="student-nav-scroll">{studentNavigation.slice(0,2).map(group=>section(group))}</div>
  {section(studentNavigation[2],true)}
 </nav>;
}
