import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Heart,GraduationCap,Building2,Signpost,Search,Bookmark,Eye,ArrowRight,Trash2,CalendarDays,Monitor,MapPin,BookOpen} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {universityAsset} from './universityAssets';
import {UniversityLogo} from './UniversityMedia';
import {programmeDuration} from './studentProgramme';
import {courseLevel} from './CourseDetails';
import {pathwayDisplayName} from './pathwayCompare';
import {useBookmarks} from './BookmarkButton';

function SavedRow({item,remove,disabled,t}){
 const {course:c,pathway:p,university:u,name}=item;
 const code=c?.code||u?.universityCode,asset=universityAsset(code);
 const url=p?'/student/roadmap?tab=compare&pathway='+encodeURIComponent(item.key):
  '/student/universities?code='+encodeURIComponent(code)+(c?'&course='+encodeURIComponent(c.id):'');
 const facts=c?[[GraduationCap,courseLevel(c.level,t)],[CalendarDays,programmeDuration(c,t)],[Monitor,c.facts.studyMode],[MapPin,c.facts.campus],[BookOpen,c.academicSession]]:
  u?[[MapPin,[u.location,u.state].filter(Boolean).join(', ')]]:
  [[GraduationCap,p.type],[BookOpen,p.programmeCount+' '+t('program',p.programmeCount===1?'programme':'programmes')]];
 return <article className="fv-row">
  {asset?<img className="fv-campus" alt="" src={asset.campus.replace('.jpg','-640.webp')} style={{objectPosition:asset.campusPosition}}/>:
   <div className="fv-sign"><Signpost aria-hidden/></div>}
  <div className="fv-info">
   <header>{code&&<UniversityLogo code={code}/>}<div>{code&&<b>{code}</b>}<h2>{name}</h2></div></header>
   {p?.description&&<p>{p.description}</p>}
   <div className="fv-facts">{facts.map(([Icon,value],i)=>value&&<span key={i}><Icon/>{value}</span>)}</div>
  </div>
  <div className="fv-actions">
   <span><Bookmark fill="currentColor"/>{t('Disimpan','Saved')}</span>
   <Link to={url}><Eye/>{t('Lihat Butiran','View Details')}<ArrowRight/></Link>
   <button disabled={disabled} aria-label={t('Buang daripada kegemaran: ','Remove from favorites: ')+name} onClick={remove}><Trash2/></button>
  </div>
 </article>;
}

export default function MyFavorites(){
 const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const store=useBookmarks();
 const [universities,setUniversities]=useState(null),[retry,setRetry]=useState(0);
 const [failed,setFailed]=useState(false),[busy,setBusy]=useState(false);
 const [tab,setTab]=useState(0),[search,setSearch]=useState(''),[sort,setSort]=useState('new');
 useEffect(()=>{
  let live=true;
  setFailed(false);
  api('/student/favorites',{token}).then(r=>{if(live)setUniversities(r.favorites);}).catch(()=>{if(live)setFailed(true);});
  return ()=>{live=false;};
 },[token,retry]);
 async function remove(item){
  if(!item.university)return store.toggle(item.key);
  setBusy(true);
  try{
   await api('/student/favorites/'+item.universityId,{token,method:'DELETE'});
   setUniversities(list=>list.filter(x=>x.id!==item.id));
  }catch{setFailed(true);}
  finally{setBusy(false);}
 }
 const items=store.items||[];
 const tabs=[
  [GraduationCap,t('Program','Programmes'),items.filter(i=>i.course),t('Cari program disimpan…','Search saved programme…'),'/student/universities'],
  [Building2,t('Universiti','Universities'),(universities||[]).filter(i=>i.university),t('Cari universiti disimpan…','Search saved university…'),'/student/universities'],
  [Signpost,t('Laluan','Pathways'),items.filter(i=>i.pathway),t('Cari laluan disimpan…','Search saved pathway…'),'/student/roadmap?tab=compare']
 ];
 const [Icon,title,rows,placeholder,explore]=tabs[tab];
 const visible=rows.map(i=>({...i,name:i.pathway?pathwayDisplayName(i.pathway,language):i.course?.name||i.university.name}))
  .filter(i=>[i.name,i.course?.officialCode,i.course?.facts.campus,i.course?.code,i.university?.universityCode,i.pathway?.name].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):(sort==='new'?1:-1)*b.createdAt.localeCompare(a.createdAt));
 const loading=tab===1?!universities:!store.items;
 return <div className="fv-page" lang={language==='bm'?'ms':'en'}>
  <header className="fv-hero"><img src="/images/favorites-hero.webp" alt=""/><Heart aria-hidden/>
   <div><h1>{t('Kegemaran Saya','My Favorites')}</h1><p>{t('Simpan program, universiti dan laluan pilihan anda di satu tempat untuk rujukan mudah.','Keep your preferred programmes, universities and pathways in one place for easy reference later.')}</p></div>
  </header>
  <div className="fv-tabs">{tabs.map(([Symbol,label,list],i)=>
   <button key={i} aria-pressed={tab===i} onClick={()=>{setTab(i);setSearch('');}}><Symbol/><span>{label} ({(i===1?universities:store.items)?list.length:'…'})</span></button>)}</div>
  <div className="fv-tools"><label><Search/><input type="search" aria-label={placeholder} placeholder={placeholder} value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label>{t('Susun:','Sort by:')}<select value={sort} onChange={e=>setSort(e.target.value)}>
    <option value="new">{t('Tarikh (Terbaharu)','Date Added (Newest)')}</option><option value="old">{t('Tarikh (Terlama)','Date Added (Oldest)')}</option><option value="name">{t('Nama','Name')} (A–Z)</option>
   </select></label>
  </div>
  {(tab===1?failed:store.error)?<p role="alert">{t('Kegemaran tidak tersedia.','Favorites unavailable.')} <button onClick={()=>tab===1?setRetry(n=>n+1):store.refresh()}>{t('Cuba lagi','Retry')}</button></p>:
   loading?<p role="status">{t('Memuatkan…','Loading…')}</p>:
   visible.length?visible.map(item=><SavedRow key={item.key||item.id} item={item} remove={()=>remove(item)} disabled={busy||!!store.pending} t={t}/>):
   <section className="fv-empty"><Icon/><h2>{rows.length?t('Tiada padanan','No matches'):t('Belum ada kegemaran','No favorites yet')}</h2>
    {rows.length?<button onClick={()=>setSearch('')}>{t('Kosongkan carian','Clear search')}</button>:<Link to={explore}>{t('Teroka','Explore')} {title} <ArrowRight/></Link>}
   </section>}
 </div>;
}
