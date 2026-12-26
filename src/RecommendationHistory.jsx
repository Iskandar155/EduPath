import {useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Award,BookOpen,BriefcaseBusiness,CalendarCheck,ChartNoAxesColumnIncreasing,ChevronRight,Clock3,ClipboardList,Download,Eye,FileText,GraduationCap,Pencil,Search,Target} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import StudentScopeNotice from './StudentScopeNotice';
import {historyOutsideScope,scopeName} from '../shared/studentScope.js';
import {V2_QUESTIONS,V2_VERSION} from '../shared/assessmentV2.js';
import {CATEGORY_NAMES} from '../shared/assessment.js';
import {courseLevel} from './CourseDetails';
import './recommendation-history.css';

// Read only frozen values. Related live programme and student rows can change.
function savedRecord(record,language,t){
 const trace=record.decisionTrace||{};
 const unified=trace.unifiedRoadmap,course=trace.courseRoadmap,classic=trace.roadmapSnapshot;
 const plan=unified||course;
 const branch=classic?.recommended?.field?classic.recommended:classic?.interest||classic?.recommended;
 const catalogue=trace.catalogueSnapshot;
 const manual=plan?.request?.mode==='CUSTOM'||plan?.selection?.source==='MANUAL';
 const assessment=plan?.selection?.assessment||classic?.careerAssessment;
 const v2=assessment?.questionnaireVersion===V2_VERSION||
  (assessment?.version===V2_VERSION&&assessment.status==='COMPLETED');
 const missing=t('Tidak direkodkan','Not recorded');
 const field=plan?.selection?.field||classic?.interest?.field||branch?.field||trace.inputSnapshot?.analysis?.primary;
 const interest=field?(CATEGORY_NAMES[field]?.[language]||scopeName(field,language)):(Array.isArray(record.interestAreas)?record.interestAreas.map(f=>scopeName(f,language)).join(', '):null)||missing;
 const academics=plan?.academicEvidence?.results??classic?.academics??trace.inputSnapshot?.academicResults;
 const subjects=Array.isArray(academics)?academics.length+' '+t('subjek',academics.length===1?'subject':'subjects'):missing;
 const assessmentLabel=manual?t('Pilihan sendiri','Manual selection'):v2?V2_QUESTIONS.length+' '+t('soalan','questions'):
  trace.assessmentAttemptId||assessment?.completedAt?t('Selesai','Completed'):missing;
 const type=manual?t('Laluan Sendiri','Custom Roadmap'):t('Laluan Pendidikan','Education Roadmap');
 const date=new Date(record.createdAt).toLocaleString(language==='bm'?'ms-MY':'en-MY',{
  day:'2-digit',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'
 });
 // Older snapshots may store the package ID and subjects without a display name.
 const packages=unified?.schoolPackages?.filter(p=>p?.packageId || p?.name)??branch?.packages??
  (catalogue?.subjectPackage?[catalogue.subjectPackage]:null);
 const post=unified?.postSpm??course?.pathways??branch?.postSpm??(catalogue?.pathway?[catalogue.pathway]:null);
 const destination=course?.programme||catalogue?.programme;
 const degrees=unified?.degrees??branch?.degrees??(destination?[destination]:null);
 const groups=[
  {Icon:BookOpen,title:t('Pakej Subjek Tingkatan 4','Form 4 Subject Package'),items:packages},
  {Icon:GraduationCap,title:t('Prauniversiti','Pre-University'),items:post,
   caption:[...new Set(post?.map(p=>courseLevel(p.level,t)).filter(Boolean))].join(' / ')},
  {Icon:GraduationCap,title:destination?t('Program','Programme'):t('Ijazah','Degree'),items:degrees,
   caption:[...new Set(degrees?.map(p=>p.university?.code||p.university?.universityCode||p.provider?.code).filter(Boolean))].join(' / ')}
 ];
 return {id:record.id,createdAt:record.createdAt,manual,type,date,interest,subjects,assessmentLabel,groups,
  outside:historyOutsideScope(record),
  href:classic?'/student/roadmap?plan='+record.id:'/student/roadmap/'+record.id,
  search:[date,type,interest].join(' ').toLowerCase()};
}

function Inputs({item,t,compact=false}){
 return <span className="rh-inputs">
  <span><ChartNoAxesColumnIncreasing/><span>{t('Keputusan T3','Form 3 Results')}<b>{item.subjects}</b></span></span>
  <span><Target/><span>{t('Penilaian Kerjaya','Career Assessment')}<b>{item.assessmentLabel}</b></span></span>
  <span><BriefcaseBusiness/><span>{compact?t('Minat','Interest'):t('Minat Pilihan','Selected Interest')}<b>{item.interest}</b></span></span>
 </span>;
}

function Details({item,t,onDownload,downloading}){
 return <>
  <div className="rh-date"><CalendarCheck/><time dateTime={item.createdAt}>{item.date}</time></div>
  {item.outside&&<StudentScopeNotice historical/>}
  <section className="rh-block">
   <h3><ClipboardList/>{t('Input Digunakan','Inputs Used')}</h3>
   <Inputs item={item} t={t}/>
  </section>
  <section className="rh-block">
   <h3><Award/>{t('Cadangan Anda','Your Recommendation')}</h3>
   <div className="rh-stages">
    {item.groups.map(({title,Icon,items,caption},i)=><div key={title}>
     {i>0&&<ArrowRight aria-hidden/>}
     <Icon aria-hidden/><h4>{title}</h4>{caption&&<span>({caption})</span>}
     <strong>{items?.length??'—'}</strong>
     <span>{items?t('cadangan',items.length===1?'recommendation':'recommendations'):t('Tidak direkodkan','Not recorded')}</span>
    </div>)}
   </div>
  </section>
  <div className="rh-actions">
   <Link to={item.href}><Eye/>{t('Lihat Peta Laluan','View Roadmap')}<ArrowRight/></Link>
   <button disabled={downloading} onClick={onDownload}><Download/>{downloading?t('Memuat turun…','Downloading…'):t('Muat Turun PDF','Download PDF')}</button>
  </div>
 </>;
}

export default function RecommendationHistory({downloadPdf}){
 const {token}=useAuth(),[language]=useEducationLanguage();
 const t=(bm,en)=>language==='bm'?bm:en;
 const [records,setRecords]=useState(null),[error,setError]=useState(false),[reload,setReload]=useState(0);
 const [query,setQuery]=useState(''),[oldest,setOldest]=useState(false),[selected,setSelected]=useState(null);
 const [downloading,setDownloading]=useState(false),[pdfError,setPdfError]=useState(false);
 const detail=useRef(null);
 useEffect(()=>{
  let active=true;
  setRecords(null);setError(false);
  api('/student/recommendations',{token}).then(data=>{if(active)setRecords(data.recommendations);})
   .catch(()=>{if(active)setError(true);});
  return ()=>{active=false;};
 },[token,reload]);
 const items=useMemo(()=>(records||[]).map(r=>savedRecord(r,language,(bm,en)=>language==='bm'?bm:en)),[records,language]);
 const visible=items.filter(r=>r.search.includes(query.trim().toLowerCase()));
 // The API provides newest first, with a deterministic order for simultaneous saves.
 if(oldest)visible.reverse();
 const item=visible.find(r=>r.id===selected)||visible[0];
 function choose(id){
  setSelected(id);setPdfError(false);
  if(window.matchMedia('(max-width:1100px)').matches){
   detail.current.focus({preventScroll:true});
   detail.current.scrollIntoView({block:'start'});
  }
 }
 async function download(){
  setDownloading(true);setPdfError(false);
  try{
   await downloadPdf('/student/recommendations/'+item.id+'/download?lang='+language,token,'EduPath-'+item.id,()=>setPdfError(true));
  }finally{setDownloading(false);}
 }
 return <div className="rh-page" lang={language==='bm'?'ms':'en'}>
  <header className="rh-banner">
   <img alt="" src="/images/recommendation-history-hero.webp"/>
   <span aria-hidden><ClipboardList/><Clock3/></span>
   <div><h1>{t('Sejarah Cadangan','Recommendation History')}</h1>
    <p>{t('Lihat cadangan pendidikan terdahulu berdasarkan keputusan akademik dan minat kerjaya anda.','View your past education recommendations based on your academic results and career interests.')}</p>
   </div>
  </header>
  {error?<div className="rh-empty" role="alert">{t('Sejarah tidak dapat dimuatkan.','Unable to load history.')} <button onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></div>:
   !records?<p role="status">{t('Memuatkan sejarah…','Loading history…')}</p>:
   !items.length?<section className="rh-empty"><h2>{t('Tiada cadangan tersimpan','No saved recommendations')}</h2>
    <p>{t('Simpan peta laluan pertama anda untuk melihatnya di sini.','Save your first education roadmap to see it here.')}</p>
    <Link to="/student/roadmap">{t('Buka Peta Laluan Pendidikan','Open Education Roadmap')}<ArrowRight/></Link>
   </section>:<div className="rh-layout">
    <section className="rh-panel">
     <h2><FileText/>{t('Rekod Cadangan Saya','My Recommendation Records')}</h2>
     <div className="rh-tools">
      <label><Search/><input type="search" aria-label={t('Cari rekod','Search records')} placeholder={t('Cari rekod…','Search records…')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label={t('Susun mengikut tarikh','Sort by date')} value={oldest?'asc':'desc'} onChange={e=>setOldest(e.target.value==='asc')}>
       <option value="desc">{t('Terkini dahulu','Newest first')}</option>
       <option value="asc">{t('Terlama dahulu','Oldest first')}</option>
      </select>
     </div>
     <div className="rh-list">
      {visible.map(r=><div className="history-row" key={r.id} data-selected={item.id===r.id}>
       <button type="button" onClick={()=>choose(r.id)} aria-pressed={item.id===r.id} aria-controls="rh-details">
        <span className="rh-line"><CalendarCheck/><time dateTime={r.createdAt}>{r.date}</time>
         <span className={r.manual?'rh-custom':''}>{r.manual?<Pencil/>:<GraduationCap/>}{r.type}</span>
        </span>
        <Inputs item={r} t={t} compact/>
       </button>
       <Link aria-label={t('Lihat','View')} title={t('Lihat Peta Laluan','View Roadmap')} to={r.href}><ChevronRight/></Link>
      </div>)}
      {!visible.length&&<p role="status">{t('Tiada rekod sepadan.','No matching records.')}</p>}
     </div>
    </section>
    <section id="rh-details" ref={detail} tabIndex={-1} className="rh-panel" aria-labelledby="rh-heading">
     <h2 id="rh-heading"><FileText/>{t('Butiran Cadangan','Recommendation Details')}</h2>
     {item?<Details item={item} t={t} downloading={downloading} onDownload={download}/>:<p>{t('Cuba carian lain.','Try another search.')}</p>}
     {pdfError&&<p role="alert">{t('Muat turun PDF gagal. Sila cuba lagi.','PDF download failed. Please try again.')}</p>}
    </section>
   </div>}
 </div>;
}
