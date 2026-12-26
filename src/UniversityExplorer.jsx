import {useState,useRef,useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {useBookmarks} from './BookmarkButton';
import {GraduationCap,MapPin,Heart,ArrowRight,ExternalLink,CalendarDays,Info,Search,Check,BookOpen} from 'lucide-react';
import {useEducationLanguage} from './useEducationLanguage';
import {useAuth} from './auth';
import {api} from './api';
import {UniversityLogo} from './UniversityMedia';
import {universityAsset} from './universityAssets';
import UniversityCourses from './UniversityCourses';
import UniversityProgramme from './UniversityProgramme';
import EducationDisclaimer from './EducationDisclaimer';
import './university-explorer.css';

const order=['UiTM','UTM','UTHM','UPSI'];
function Banner({view,t}){
 const description={
  overview:t('Terokai program di universiti terpilih di Malaysia, termasuk syarat kemasukan, tempoh dan mod pengajian.','Explore programme options at selected Malaysian universities, including entry requirements, duration and mode of study.'),
  grid:t('Terokai program yang ditawarkan oleh universiti terpilih.','Explore programmes offered by selected universities.'),
  detail:t('Terokai maklumat program dan syarat kemasukan.','Explore programme information and admission requirements.')
 };
 return <header className="ux-banner">
  <img alt="" src={'/images/university-'+view+'.webp'}/>
  <GraduationCap aria-hidden/>
  <h1>{view==='detail'?t('Butiran Program','Programme Details'):t('Universiti','Universities')}</h1>
  <p>{description[view]}</p>
 </header>;
}

function Campus({asset}){
 return <img className="ux-photo" alt="" src={asset.campus.replace('.jpg','-640.webp')} style={{objectPosition:asset.campusPosition}}/>;
}

export default function UniversityExplorer(){
 const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const bookmarks=useBookmarks();
 const params=new URLSearchParams(useLocation().search);
 const code=params.get('code'),courseId=params.get('course');
 const [universities,setUniversities]=useState([]),[selected,setSelected]=useState(null);
 const [listing,setListing]=useState(false),[detail,setDetail]=useState(null),[query,setQuery]=useState('');
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [favorite,setFavorite]=useState(false),[saving,setSaving]=useState(false);
 const request=useRef(0),previous=useRef(null);
 async function open(key,requested){
  const n=++request.current;
  setLoading(true);setSelected(null);setError('');setDetail(null);
  try{
   const data=await api('/universities/'+encodeURIComponent(key),{token});
   if(n===request.current){setSelected(data.university);setFavorite(data.favorite);}
   if(requested&&n===request.current){
    setListing(true);
    const {course}=await api('/courses/'+encodeURIComponent(requested)+'?view=planning',{token});
    if(n===request.current&&course.programme.university?.id===data.university.id)showCourse(course,null);
   }
  }catch(e){if(n===request.current)setError(e.message);}
  finally{if(n===request.current)setLoading(false);}
 }
 useEffect(()=>{
  let active=true;
  api('/universities',{token}).then(({universities})=>{
   if(!active)return;
   const sorted=[...universities].sort((a,b)=>order.indexOf(a.universityCode)-order.indexOf(b.universityCode));
   setUniversities(sorted);
   const choice=sorted.find(u=>u.universityCode.toLowerCase()===code?.toLowerCase())||sorted[0];
   if(choice)open(choice.universityCode,courseId);else setLoading(false);
  }).catch(e=>{if(active){setError(e.message);setLoading(false);}});
  return ()=>{active=false;request.current++;};
 },[token,code,courseId,reload]);
 async function toggleFavorite(){
  if(saving)return;
  const n=request.current;setSaving(true);setError('');
  try{
   const data=await api('/student/favorites/'+selected.id,{token,method:'POST'});
   if(n===request.current)setFavorite(data.favorite);
  }catch(e){if(n===request.current)setError(e.message);}
  finally{setSaving(false);}
 }
 function showCourse(course,button){
  previous.current={button,scroll:window.scrollY};
  setDetail(course);window.scrollTo(0,0);
 }
 function back(){
  setDetail(null);
  requestAnimationFrame(()=>{previous.current.button?.focus({preventScroll:true});window.scrollTo(0,previous.current.scroll);});
 }
 const view=detail?'detail':listing?'grid':'overview';
 const matches=universities.filter(u=>(u.name+' '+u.universityCode).toLowerCase().includes(query.toLowerCase().trim()));
 const asset=universityAsset(selected?.universityCode);
 return <div className={'ux-page ux-'+view} lang={language==='bm'?'ms':'en'}>
  <Banner view={view} t={t}/>
  {error&&<p role="alert">{error} <button onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></p>}
  {detail&&<UniversityProgramme bookmarks={bookmarks} course={detail} asset={asset} back={back} t={t}/>}
  <div hidden={!!detail}>
   <div className="ux-columns">
    <section className="ux-box ux-selector">
     <div><h2>{listing&&<GraduationCap/>}{t('Pilih Universiti','Select University')}</h2>
      <label className="ux-search"><Search/><input type="search" aria-label={t('Cari universiti','Search university')} placeholder={t('Cari universiti…','Search university…')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
     </div>
     {matches.map(u=>{
      const uni=universityAsset(u.universityCode),active=u.id===selected?.id;
      return <button key={u.id} aria-pressed={active} onClick={()=>open(u.universityCode)}>
       <Campus asset={uni}/><UniversityLogo code={uni.code}/>
       <strong>{uni.code}</strong><span>{u.name}</span>{active&&<Check/>}
      </button>;
     })}
     {!matches.length&&!loading&&<p>{t('Tiada padanan.','No matching universities.')}</p>}
    </section>
    <section className="ux-box ux-main">
     {loading?<p role="status">{t('Memuatkan…','Loading…')}</p>:!selected?<p>{t('Tiada universiti tersedia.','No universities available.')}</p>:<>
      <div className="ux-brand" data-provider={asset.code}>
       {!listing&&<Campus asset={asset}/>}
       <UniversityLogo code={asset.code} large/>
       <h2>{!listing&&<b>{asset.code}</b>}{asset.name}</h2>
       <button className="ux-favorite" aria-pressed={favorite} disabled={saving} title={favorite?t('Buang daripada kegemaran','Remove from favorites'):t('Tambah kegemaran','Add to favorites')} onClick={toggleFavorite}><Heart fill={favorite?'currentColor':'none'}/></button>
      </div>
      <div className="ux-tabs">
       <button aria-pressed={!listing} onClick={()=>setListing(false)}><Info/>{t('Gambaran Umum','Overview')}</button>
       <button aria-pressed={listing} onClick={()=>setListing(true)}><GraduationCap/>{t('Program & Syarat','Programmes & Requirements')}</button>
      </div>
      {listing?<UniversityCourses bookmarks={bookmarks} key={selected.id} provider={asset.code} t={t} onOpen={showCourse}/>:<div className="ux-about">
       <p>{selected.about}</p>
       <div>{[[MapPin,t('Lokasi','Location'),[selected.location,selected.state].filter(Boolean).join(', ')],[CalendarDays,t('Ditubuhkan','Established'),selected.established],[BookOpen,t('Program','Programmes'),selected.programmeCount]].map(([Icon,label,value])=>
        <section key={label}><Icon/><div><b>{label}</b>{value||'—'}</div></section>)}</div>
       <a className="ux-gold" href={asset.website} target="_blank" rel="noreferrer"><ExternalLink/>{t('Laman Rasmi','Official Website')}<ArrowRight/></a>
       <details><summary>{t('Peluang kerjaya & maklumat kampus','Career opportunities & campus information')}</summary>
        <p>{t('Lokasi universiti tidak mengesahkan kampus bagi setiap program. Bidang berikut bukan jaminan pekerjaan.','University location does not confirm the campus of each programme. These fields are not employment guarantees.')}</p>
        <ul>{selected.careerOpportunities?.map(c=><li key={c}>{c}</li>)}</ul>
        {t(asset.caption.bm,asset.caption.en)} · {asset.campusPage?<a href={asset.campusPage} target="_blank" rel="noreferrer">{t('Sumber foto','Photo source')}</a>:t('Foto dibekalkan pengguna','Photo supplied by user')}
       </details>
      </div>}
     </>}
    </section>
   </div>
  </div>
  <EducationDisclaimer t={t}/>
 </div>;
}
