import { useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import {courseLevel} from './CourseDetails';
import {ArrowRight,Search,RefreshCw,GraduationCap,Laptop,Network,Briefcase,Calculator,Wrench} from 'lucide-react';
import {programmeDuration} from './studentProgramme';
const icons={COMPUTING:Laptop,ICT:Network,BUSINESS_STUDIES:Briefcase,ACCOUNTING:Calculator,ENGINEERING:Wrench};
import {STUDENT_FIELDS} from '../shared/studentScope.js';
import StudentScopeNotice from './StudentScopeNotice';
import {BookmarkButton,courseKey} from './BookmarkButton';
export default function UniversityCourses({provider,t,onOpen,bookmarks}) {
  const {token}=useAuth(),[filters,setFilters]=useState({search:'',campus:'',level:'',studyMode:'',faculty:'',field:'',page:1}),[data,setData]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0),[facets,setFacets]=useState({});
  useEffect(()=>{let active=true;setData(null);setError('');const q=new URLSearchParams({provider,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v!==''))});
    api('/courses?view=planning&'+q,{token}).then(r=>{if(active){setData(r);setFacets(r.facets||{});}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[provider,JSON.stringify(filters),token,reload]);
  const change=(key,value)=>{setFilters(f=>({...f,[key]:value,page:1}));};
  const filterInput=([key,label,facet])=><select aria-label={label} key={key} value={filters[key]} onChange={e=>change(key,e.target.value)}>
    <option value="">{label}</option>
    {(facets[facet]||[filters[key]].filter(Boolean)).map(v=><option value={v} key={v}>{key==='level'?courseLevel(v,t):key==='field'&&STUDENT_FIELDS[v]?t(STUDENT_FIELDS[v].bm,STUDENT_FIELDS[v].en):v}</option>)}
  </select>;
  const active=filters.campus||filters.studyMode||filters.faculty;
  const page=n=>setFilters(f=>({...f,page:n}));
  return <section className="ux-list">
   <div className="ux-tools">
    <label className="ux-search"><Search/><input type="search" maxLength={200} aria-label={t('Cari nama atau kod kursus','Search course name or code')} placeholder={t('Cari program…','Search programmes…')} value={filters.search} onChange={e=>change('search',e.target.value)}/></label>
    {filterInput(['field',t('Semua bidang','All Fields'),'fields'])}
    {filterInput(['level',t('Semua peringkat','All Levels'),'levels'])}
   </div>
   <div className="ux-options">
    <details><summary>{t('Lebih banyak penapis','More filters')}{active?' • '+t('Aktif','Active'):''}</summary>
     <div>{[['campus',t('Semua kampus','All campuses'),'campuses'],['studyMode',t('Semua mod','All study modes'),'studyModes'],['faculty',t('Semua fakulti','All faculties'),'faculties']].map(filterInput)}</div>
    </details>
    <button aria-label={t('Muat semula','Refresh')} onClick={()=>setReload(n=>n+1)}><RefreshCw/></button>
   </div>
   {error?<p role="alert">{error}</p>:!data?<p role="status">{t('Memuatkan kursus…','Loading courses…')}</p>:<>
    {!data.courses.length&&<p>{t('Tiada kursus sepadan dengan penapis ini.','No courses match these filters.')}</p>}
    <div className="ux-courses" key={filters.page}>
     {data.courses.map(o=>{
      const Icon=icons[o.scopeField]||GraduationCap;
      const {programme:p,facts:f}=o;
      return <article key={o.id} data-offering-id={o.id}>
       <Icon aria-hidden/>
       <div><BookmarkButton store={bookmarks} target={courseKey(o.id)} t={t}/><h3>{p.name}</h3>
        <p>{[p.officialCode,courseLevel(p.level,t),f.studyMode,programmeDuration(o,t)].filter(Boolean).join(' · ')}</p>
        <p>{[f.campus,o.academicSession].filter(Boolean).join(' · ')}</p>
        <button className="ux-gold" onClick={e=>onOpen(o,e.currentTarget)}>{t('Butiran & Syarat','Details & Requirements')}<ArrowRight/></button>
       </div>
      </article>;
     })}
    </div>
    <footer><span>{data.programmeTotal} {t('program','programmes')} · {data.total} {t('penawaran','offerings')}</span>
     <button disabled={data.page<=1} onClick={()=>page(data.page-1)}>{t('Sebelum','Previous')}</button>
     <span>{data.page} / {data.pages||1}</span>
     <button disabled={data.page>=data.pages} onClick={()=>page(data.page+1)}>{t('Seterusnya','Next')}</button>
    </footer>
   </>}
   <details><summary>{t('Skop katalog','Catalogue scope')}</summary><StudentScopeNotice/></details>
  </section>;
}
