import { useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import {courseLevel} from './CourseDetails';
import StudentProgrammeCard from './StudentProgrammeCard';
import ProgrammeDisclosureGroup from './ProgrammeDisclosureGroup';
import {STUDENT_FIELDS} from '../shared/studentScope.js';
import StudentScopeNotice from './StudentScopeNotice';
export default function UniversityCourses({provider,t}) {
  const {token}=useAuth(),[filters,setFilters]=useState({search:'',campus:'',level:'',studyMode:'',faculty:'',field:'',page:1}),[data,setData]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0),[facets,setFacets]=useState({});
  useEffect(()=>{let active=true;setData(null);setError('');const q=new URLSearchParams({provider,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v!==''))});
    api('/courses?view=planning&'+q,{token}).then(r=>{if(active){setData(r);setFacets(r.facets||{});}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[provider,JSON.stringify(filters),token,reload]);
  const change=(key,value)=>{setFilters(f=>({...f,[key]:value,page:1}));};
  const filterInput=([key,label,facet])=><label key={key}>{label}<select value={filters[key]} onChange={e=>change(key,e.target.value)}><option value="">{t('Semua','All')}</option>{(facets[facet]||[filters[key]].filter(Boolean)).map(v=><option value={v} key={v}>{key==='level'?courseLevel(v,t):key==='field'&&STUDENT_FIELDS[v]?t(STUDENT_FIELDS[v].bm,STUDENT_FIELDS[v].en):v}</option>)}</select></label>;
  return <section className="panel catalogue-module"><header className="career-header"><h2>{t('Program Akademik dan Syarat Kemasukan','Academic Programmes and Entry Requirements')}</h2><button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Muat semula','Refresh')}</button></header>
    <StudentScopeNotice/><div className="catalogue-filters catalogue-search-filters"><label>{t('Cari nama atau kod kursus','Search course name or code')}<input value={filters.search} onChange={e=>change('search',e.target.value)}/></label>
      {filterInput(['level',t('Peringkat','Level'),'levels'])}
    </div>
    <details className="catalogue-extra-filters"><summary>{t('Lebih banyak penapis','More filters')}{Object.entries(filters).filter(([k,v])=>['campus','studyMode','faculty','field'].includes(k)&&v).length>0?' · '+t('Penapis aktif','Filters active'):''}</summary><div className="catalogue-filters">{[['campus',t('Kampus','Campus'),'campuses'],['studyMode',t('Mod pengajian','Study mode'),'studyModes'],['faculty',t('Fakulti','Faculty'),'faculties'],['field',t('Bidang','Field'),'fields']].map(filterInput)}</div></details>
    {error?<p className="form-error" role="alert">{error}</p>:!data?<p role="status">{t('Memuatkan kursus…','Loading courses…')}</p>:<>
      <p>{data.programmeTotal} {t('program','programmes')} · {data.total} {t('penawaran program','programme offerings')}</p>
      {!data.courses.length&&<p>{t('Tiada kursus sepadan dengan penapis ini.','No courses match these filters.')}</p>}
      <ProgrammeDisclosureGroup className="programme-grid">{data.courses.map(o=><StudentProgrammeCard key={o.id} course={o} t={t}/>)}</ProgrammeDisclosureGroup>
      <div className="career-actions"><button className="button outline" disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:f.page-1}))}>{t('Sebelum','Previous')}</button><span>{data.page}/{data.pages||1}</span><button className="button outline" disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:f.page+1}))}>{t('Seterusnya','Next')}</button></div>
    </>}
  </section>;
}
