import {useEffect,useState} from 'react';
import {NavLink,useLocation} from 'react-router-dom';
import {Home,Users,BookOpen,Route,GraduationCap,Building2,ClipboardCheck,FileBarChart,Settings,LogOut,ArrowRight,ChevronLeft,ChevronRight} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {academicSections,adminText,paginationWindow} from './adminPresentation';
const icons={'subject-packages':BookOpen,pathways:Route,programmes:GraduationCap,universities:Building2};
export const adminNavigation=[
  {title:'Main',items:[['Dashboard','dashboard',Home],['Manage Students','students',Users]]},
  {title:'Academic Management',items:[...academicSections.map(s=>[s.en,s.key,icons[s.key]]),['Entry Requirements','entry-requirements',ClipboardCheck]]},
  {title:'System',items:[['Reports','reports',FileBarChart],['Settings','settings',Settings]]}
];
// Keep the route registry shared; split student management and reports visually.
const navigationSections=[
  {title:'Main',items:adminNavigation[0].items.filter(([,key])=>key==='dashboard')},
  {title:'Student Management',items:adminNavigation[0].items.filter(([,key])=>key==='students')},
  adminNavigation[1],
  {title:'Reports',items:[['Generate Reports','reports',FileBarChart]]},
  {title:'System',items:adminNavigation[2].items.filter(([,key])=>key!=='reports')}
];
export function AdminNavigation({onNavigate,onLogout}){
  const [language]=useEducationLanguage(),location=useLocation(),tr=s=>adminText(language,s);
  return <nav className="admin-navigation" aria-label={language==='bm'?'Navigasi Admin':'Admin navigation'}>{navigationSections.map(group=><section key={group.title} className="admin-nav-group">
    <h2>{group.title==='Academic Management'?<NavLink to="/admin/academic-information" onClick={onNavigate}>{tr(group.title)}</NavLink>:tr(group.title)}</h2>
    {group.items.map(([label,path,Icon])=>{const active=location.pathname===`/admin/${path}`||(path==='programmes'&&location.pathname==='/admin/catalogue');return <NavLink key={path} to={'/admin/'+path} onClick={onNavigate} aria-current={active?'page':undefined} className={'side-link'+(active?' active':'')}><Icon size={19}/><span>{tr(label)}</span></NavLink>;})}
    {group.title==='System'&&<button className="side-link logout" onClick={onLogout}><LogOut size={19}/><span>{tr('Logout')}</span></button>}
  </section>)}</nav>;
}

export function AcademicManagement(){
  const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
  const [counts,setCounts]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{let live=true;setError('');setCounts(null);api('/admin/dashboard',{token}).then(d=>{if(live)setCounts(d.referenceCounts);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,reload]);
  return <div className="academic-management"><header className="page-header"><div><h1>{t('Pengurusan Akademik','Academic Management')}</h1><p>{t('Urus rujukan pendidikan EduPath di satu tempat.','Manage EduPath’s education references in one place.')}</p></div></header>
    {error&&<p role="alert" className="form-error">{error} <button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Cuba Lagi','Retry')}</button></p>}
    <div className="academic-management-grid subject-directory">{academicSections.map(s=>{const Icon=icons[s.key],c=counts?.[s.key];return <NavLink className="academic-management-card" key={s.key} to={'/admin/'+s.key}>
      <div className="academic-card-heading"><Icon size={21}/><h2>{language==='bm'?s.bm:s.en}</h2><ArrowRight size={17}/></div>
      <p>{t(...s.description)}</p><div className="academic-card-metrics"><strong data-count={s.key}>{c?.total??'—'}</strong><span>{t('rekod','records')} · {c?.active??'—'} {t('aktif','active')}</span></div>
    </NavLink>;})}</div>
    <NavLink className="academic-requirements-link" to="/admin/entry-requirements"><ClipboardCheck size={20}/><span>{t('Syarat Kemasukan','Entry Requirements')}<small>{t('Urus subjek, gred dan syarat program.','Manage subjects, grades and programme conditions.')}</small></span><ArrowRight size={17}/></NavLink>
  </div>;
}
export function ProgrammeTools(){const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;return <details className="admin-programme-tools"><summary>{t('Alat program dan katalog','Programme & catalogue tools')}</summary><p>{t('Semak kelengkapan, penawaran dan sumber. STPM dan Matrikulasi ialah laluan pendidikan, bukan ijazah universiti.','Review completeness, offerings and sources. STPM and Matriculation are education pathways, not university degrees.')}</p><div><NavLink className="button outline" to="/admin/catalogue">{t('Katalog dan kelengkapan data','Catalogue & data completeness')}</NavLink><NavLink className="button outline" to="/admin/entry-requirements">{t('Syarat Kemasukan','Entry Requirements')}</NavLink><NavLink className="button outline" to="/admin/pathways">{t('Laluan Pendidikan','Education Pathways')}</NavLink></div></details>;}
export function AdminPagination({page,pages,onPage}){const [language]=useEducationLanguage(),tr=s=>adminText(language,s),items=paginationWindow(page,pages);return <nav className="admin-pagination" aria-label={language==='bm'?'Halaman rekod':'Record pages'}>
  <button aria-label={tr('Previous')} disabled={page<=1} onClick={()=>onPage(page-1)}><ChevronLeft size={17}/></button>
  {items.map((p,i)=><span key={p}>{i>0&&p-items[i-1]>1&&<span className="pagination-gap">…</span>}<button aria-current={p===page?'page':undefined} onClick={()=>onPage(p)}>{p}</button></span>)}
  <button aria-label={tr('Next')} disabled={page>=pages} onClick={()=>onPage(page+1)}><ChevronRight size={17}/></button>
  </nav>;}
