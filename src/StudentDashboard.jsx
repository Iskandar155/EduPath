import {V2_VERSION} from '../shared/assessmentV2.js';
import {scopeName} from '../shared/studentScope.js';
import {useEffect,useState} from 'react';
import {NavLink} from 'react-router-dom';
import {ArrowRight,ClipboardCheck,FileText,Heart,Lightbulb,UserCircle2,GraduationCap} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {dashboardRecommendation} from './dashboardPresentation.js';
import './student-dashboard.css';
import StudentScopeNotice from './StudentScopeNotice';

const nextSteps={
 assessment:['Lengkapkan Penilaian Kerjaya','Complete Career Assessment','Kenali minat dan kecenderungan anda.','Discover your interests and preferences.'],
 resumeAssessment:['Sambung Draf Penilaian','Continue Assessment Draft','Draf baharu tidak memadam penilaian yang sudah selesai.','Your new draft does not replace completed assessments.'],
 academics:['Kemas Kini Keputusan Akademik','Update Academic Results','Simpan sekurang-kurangnya 3 gred Tingkatan 3 untuk memulakan perancangan. Sesetengah laluan memerlukan subjek tertentu.','Save at least 3 Form 3 grades to start planning. Some pathways need specific subjects.'],
 reviewAcademics:['Semak Keputusan Akademik','Review Academic Results','Pastikan gred terkini sebelum menjana pelan baharu.','Check your latest grades before generating a new plan.'],
 profile:['Lengkapkan Profil Saya','Complete My Profile','Lengkapkan maklumat peribadi yang belum diisi.','Fill in your missing personal details.'],
 roadmap:['Terokai Peta Laluan Pendidikan','Explore Education Roadmap','Semak pilihan pendidikan dan cadangan yang disimpan.','Review your education options and saved guidance.'],
 universities:['Semak Program Universiti','Review University Programmes','Bandingkan program dan syarat kemasukan.','Compare programmes and entry requirements.'],
 favorites:['Simpan Universiti Pilihan','Save Preferred Universities','Terokai program dan simpan universiti yang diminati.','Explore programmes and save universities that interest you.']
};

export default function StudentDashboardContent(){
 const {token,user}=useAuth(),[language,setLanguage]=useEducationLanguage();
 const t=(bm,en)=>language==='bm'?bm:en;
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError('');
  api('/student/dashboard',{token}).then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[token,revision]);
 // Refresh read-only summaries when returning to this tab after editing elsewhere.
 useEffect(()=>{const refresh=()=>{if(!document.hidden)setRevision(n=>n+1);};document.addEventListener('visibilitychange',refresh);return()=>document.removeEventListener('visibilitychange',refresh);},[]);
 const s=data?.statistics;
 return <section className="student-dashboard" aria-busy={loading}>
  <header className="page-header"><div><h1>{t('Papan Pemuka','Dashboard')}</h1><p>{t('Langkah kecil hari ini, hala tuju lebih jelas esok.','Small steps today, a clearer direction tomorrow.')}</p></div><div className="career-language" aria-label={t('Bahasa','Language')}>{['bm','en'].map(l=><button key={l} type="button" className={language===l?'active':''} aria-pressed={language===l} onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div></header>
  <StudentScopeNotice/>{data?.careerAssessment?.version===V2_VERSION&&data.careerAssessment.status==='COMPLETED'&&<section className="sd-card" data-dashboard-interest-v2><h2>{t('Minat Kerjaya','Career Interests')}</h2><p>{t('Minat teratas yang direkodkan','Recorded top interests')}: {(data.careerAssessment.primaryTies||[]).map(f=>scopeName(f,language)).join(' / ')}</p><p>{t('Minat kendiri, bukan kebolehan atau kebarangkalian kemasukan.','Expressed interest, not aptitude or admission probability.')}</p><NavLink to={'/student/career-assessment?attempt='+data.careerAssessment.attemptId+'&view=history'}>{t('Lihat semua lima skor minat','View all five interest scores')}</NavLink></section>}<div className="sd-top"><section className="sd-welcome"><span className="sd-eyebrow">{t('PERJALANAN ANDA','YOUR JOURNEY')}</span><h2>{t('Selamat kembali','Welcome back')}, {user?.name?.trim().split(/\s+/)[0]||t('Pelajar','Student')}!</h2><p>{t('Kenali kekuatan anda dan rancang langkah selepas Tingkatan 3.','Discover your strengths and plan your steps beyond Form 3.')}</p><NavLink className="button sd-primary" to="/student/roadmap">{t('Terokai Peta Laluan Pendidikan','Explore Education Roadmap')}<ArrowRight size={18}/></NavLink></section>
  <section className="sd-card sd-progress"><h2>{t('Kemajuan Saya','My Progress')}</h2>{loading?<p role="status">{t('Memuatkan kemajuan…','Loading progress…')}</p>:error?<p>{t('Kemajuan belum tersedia.','Progress is unavailable.')}</p>:s&&<>
   <Progress icon={ClipboardCheck} href="/student/career-assessment" label={t('Penilaian Kerjaya','Career Assessment')} value={s.assessmentProgress} detail={s.assessmentComplete?t('Penilaian selesai dan disimpan','Completed assessment saved'):t('Belum dihantar','Not submitted yet')}/>
   {s.hasDraft&&<p className="sd-draft">{t('Draf semasa','Current draft')}: {s.draftProgress==null?t('Belum bermula','Not started'):`${s.draftProgress}%`}{s.draftProgress===100?t(' — sedia untuk dihantar',' — ready to submit'):''}</p>}
   {s.legacyAssessment&&<p className="sd-draft">{t('Berdasarkan satu set jawapan sistem terdahulu.','Based on one legacy answer set.')}</p>}
   <NavLink to="/student/academic-results" className="sd-progress-link"><FileText size={18}/><span>{t('Keputusan Akademik','Academic Results')}</span><strong>{s.results} {t('subjek','subjects')}</strong></NavLink>
   <Progress icon={UserCircle2} href="/student/profile" label={t('Profil Saya','My Profile')} value={s.profileProgress} detail={t(`${s.profileFieldsFilled}/${s.profileFieldsTotal} maklumat asas diisi`,`${s.profileFieldsFilled}/${s.profileFieldsTotal} core details filled`)}/>
  </>}</section></div>
  {error&&<div className="form-error" role="alert">{error} <button type="button" className="button outline" onClick={()=>setRevision(n=>n+1)}>{t('Cuba Lagi','Retry')}</button></div>}
  {!loading&&!error&&s&&<>
   <section className="sd-stats" aria-label={t('Ringkasan','Summary')}>
    <Metric icon={ClipboardCheck} href="/student/career-assessment" value={s.assessmentCompleted} label={t('Penilaian Kerjaya Selesai','Career Assessments Completed')} detail={t(`${s.assessmentAttempts} percubaan disimpan`,`${s.assessmentAttempts} saved attempts`)}/>
    <Metric icon={Lightbulb} href="/student/history" value={s.recommendations} label={t('Cadangan Tersimpan','Recommendations Available')} detail={t('Lihat sejarah cadangan','View recommendation history')}/>
    <Metric icon={Heart} href="/student/favorites" value={s.favorites} label={t('Pilihan Disimpan','Saved Favorites')} detail={t('Universiti pilihan anda','Your preferred universities')}/>
   </section>
   <div className="sd-bottom"><section className="sd-card sd-recommendations"><div className="sd-section-heading"><h2>{t('Cadangan Terkini','Latest Recommendations')}</h2><NavLink to="/student/history">{t('Lihat Semua','View All')}<ArrowRight size={16}/></NavLink></div>
    {data.latestRecommendations?.length?<><div className="sd-recommendation-list">{data.latestRecommendations.slice(0,3).map(dashboardRecommendation).map(item=><NavLink className="sd-recommendation" key={item.id} to={item.href}><span className="sd-icon"><GraduationCap size={21}/></span><div><h3>{item.title||t('Pelan pendidikan peribadi anda','Your personalised education plan')}</h3>{item.university&&<p>{item.university}</p>}{item.outsideCurrentScope&&<small>{t('Sejarah: di luar skop semasa / pemetaan belum disahkan','History: outside current scope / mapping unconfirmed')}</small>}<small>{t('Disimpan','Saved')} {new Date(item.createdAt).toLocaleDateString(language==='bm'?'ms-MY':'en-MY',{day:'numeric',month:'short',year:'numeric'})}</small></div><ArrowRight size={17}/></NavLink>)}</div><p className="sd-guidance">{t('Panduan perancangan pendidikan, bukan jaminan kemasukan universiti.','Education planning guidance, not a guarantee of university admission.')}</p></>:<div className="sd-empty"><GraduationCap size={28}/><h3>{t('Belum ada cadangan','No recommendations yet')}</h3><p>{t('Lengkapkan penilaian kerjaya dan simpan keputusan akademik, kemudian terokai peta laluan anda.','Complete your career assessment and save your academic results, then explore your roadmap.')}</p></div>}
   </section><section className="sd-card sd-next"><h2>{t('Langkah Seterusnya','Next Steps')}</h2><ol>{data.tasks.map(task=>{const copy=nextSteps[task.id];return copy?<li key={task.id}><NavLink to={task.href}><div><h3>{t(copy[0],copy[1])}</h3><p>{t(copy[2],copy[3])}</p></div><ArrowRight size={17}/></NavLink></li>:null;})}</ol></section></div>
  </>}
 </section>;
}
function Metric({icon:Icon,href,value,label,detail}){return <NavLink className="sd-metric" to={href}><span className="sd-icon"><Icon size={21}/></span><div><strong>{value}</strong><h2>{label}</h2><p>{detail}</p></div></NavLink>;}
function Progress({icon:Icon,href,label,value,detail}){return <div className="sd-progress-item"><NavLink className="sd-progress-link" to={href}><Icon size={18}/><span>{label}</span><strong>{value}%</strong></NavLink><div className="sd-bar" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${value}%`}}/></div><small>{detail}</small></div>;}
