import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Compass,Users,Layers,Network,GraduationCap,Landmark,ChartColumnIncreasing,Zap,
 ClipboardList,ChevronRight,CalendarDays,CircleCheck,UserPlus,Pencil} from 'lucide-react';
import {ResponsiveContainer,LineChart,Line,Legend,XAxis,YAxis,Tooltip} from 'recharts';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {adminText} from './adminPresentation';
import './admin-dashboard.css';

const overview=[
 ['students','Total Students',Users],['subject-packages','Subject Packages',Layers],
 ['pathways','Education Pathways',Network],['programmes','Programmes',GraduationCap],
 ['universities','Universities',Landmark]
];
const actions=[
 ['students','Manage Students',Users],['programmes','Manage Programmes',GraduationCap],
 ['universities','Manage Universities',Landmark],['reports','Generate Reports',ChartColumnIncreasing]
];

function ActivityChart({metrics,t}){
 const series=[
  [t('Keputusan Akademik','Academic Results'),metrics.academicRecords],
  [t('Penilaian Kerjaya','Career Assessments'),metrics.assessments],
  [t('Peta Laluan Pendidikan','Education Roadmaps'),metrics.roadmapCount]
 ];
 // Integer ticks with headroom for value labels, even for an empty installation.
 const peak=Math.max(1,...series.map(([,value])=>value));
 const interval=Math.ceil(peak*1.15/5);
 const limit=interval*5;
 return <section className="epdash-panel epdash-chart">
  <h2><ChartColumnIncreasing/>{t('Aktiviti Pelajar','Student Activity')}</h2>
  <div className="epdash-plot">
   <span>{t('Bilangan','Count')}</span>
   <div className="epdash-axis" aria-hidden>{Array.from({length:6},(_,i)=><span key={i}>{limit-i*interval}</span>)}</div>
   <div className="epdash-bars">
    {series.map(([label,value])=><div key={label} className="epdash-column">
     <div className="epdash-bar" style={{height:value/limit*100+'%'}}><b>{value}</b></div>
     <span>{label}</span>
    </div>)}
   </div>
  </div>
 </section>;
}

function RegistrationDetails({data,tr,t}){
 const [open,setOpen]=useState(false);
 const m=data.metrics;
 return <details className="epdash-extra epdash-panel" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{tr('Student Registration Trend')} · {t('7 hari','7 days')}</summary>
  {open&&<>
   <div className="epdash-counts">
    {[[tr('Active Students'),m.activeStudents],[tr('Inactive Students'),m.inactiveStudents],
      [tr('New Registrations')+' (30 '+t('hari','days')+')',m.newRegistrations],[tr('Recommendations'),m.recommendationCount]]
      .map(([name,value])=><span key={name}>{name}: <b>{value}</b></span>)}
   </div>
   <ResponsiveContainer width="100%" height={230}>
    <LineChart data={data.trends}><XAxis stroke="white" dataKey="date"/><YAxis stroke="white" allowDecimals={false} width={34}/>
     <Tooltip contentStyle={{background:'#001332'}}/><Legend/>
     <Line type="monotone" dataKey="students" name={tr('New Students')} stroke="#ffdf00" strokeWidth={3}/>
     <Line type="monotone" dataKey="active" name={tr('Active Students')} stroke="#47efef" strokeWidth={3}/>
    </LineChart>
   </ResponsiveContainer>
   {data.activities.map((entry,index)=><p key={index}>{tr(entry.activity)} · {entry.user} · {entry.details} · {new Intl.DateTimeFormat(t('ms-MY','en-MY'),{timeZone:'Asia/Kuala_Lumpur',dateStyle:'medium',timeStyle:'short'}).format(new Date(entry.time))}</p>)}
   <Link to="/admin/students">{tr('View Students')} <ChevronRight/></Link>
  </>}
 </details>;
}

export default function AdminDashboardContent(){
 const {token}=useAuth(),[language]=useEducationLanguage();
 const bm=language==='bm',t=(ms,en)=>bm?ms:en,tr=s=>adminText(language,s);
 const [data,setData]=useState(null),[failed,setFailed]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{
  let active=true;
  setFailed(false);
  const timeout=setTimeout(()=>{if(active)setFailed(true);},15000);
  api('/admin/dashboard',{token}).then(result=>{
   if(!active)return;
   const m=result?.metrics;
   const counts=[m?.totalStudents,m?.academicRecords,m?.assessments,m?.roadmapCount,
    ...overview.slice(1).map(([key])=>result?.referenceCounts?.[key]?.total)];
   if(!counts.every(Number.isSafeInteger)||!Array.isArray(result.recentEvents)||
      !Array.isArray(result.activities)||!Array.isArray(result.trends)) {
    setFailed(true);
    return;
   }
   setData(result);
   setFailed(false);
  }).catch(()=>{if(active)setFailed(true);}).finally(()=>clearTimeout(timeout));
  return ()=>{active=false;clearTimeout(timeout);};
 },[token,reload]);
 const events={
  registration:[UserPlus,tr('New student registered')],
  academic:[CircleCheck,t('Keputusan akademik dikemas kini','Academic results updated')],
  programme:[Pencil,t('Maklumat program dikemas kini','Programme information updated')]
 };
 const date=new Intl.DateTimeFormat(bm?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur',dateStyle:'medium'});
 return <div className="epdash-home" lang={bm?'ms':'en'}>
  <header className="epdash-hero">
   <img src="/images/admin-dashboard-hero.webp" alt=""/>
   <h1><Compass/>{t('Papan Pemuka','Admin')} <em>{t('Admin','Dashboard')}</em></h1>
   <p>{t('Pantau aktiviti pelajar dan urus maklumat akademik EduPath.','Monitor student activity and manage EduPath academic information.')}</p>
  </header>
  {failed?<div className="epdash-panel epdash-notice" role="alert">{t('Data papan pemuka tidak dapat dimuatkan.','Unable to load dashboard data.')} <button onClick={()=>setReload(x=>x+1)}>{t('Cuba lagi','Retry')}</button></div>:
   !data?<div className="epdash-panel epdash-notice" role="status">{t('Memuatkan statistik dan aktiviti…','Loading statistics and activity…')}</div>:<>
   <h2>{t('Ringkasan Sistem','System Overview')}</h2>
   <div className="epdash-overview">{overview.map(([path,label,Icon])=>
    <Link key={path} className="epdash-panel" to={'/admin/'+path}>
     <Icon/><span>{tr(label)}<b>{path==='students'?data.metrics.totalStudents:data.referenceCounts[path].total}</b></span>
    </Link>)}</div>
   <div className="epdash-middle">
    <ActivityChart metrics={data.metrics} t={t}/>
    <section className="epdash-panel epdash-actions">
     <h2><Zap/>{tr('Quick Actions')}</h2>
     {actions.map(([path,label,Icon])=><Link to={'/admin/'+path} key={path}><Icon/><span>{tr(label)}</span><ChevronRight/></Link>)}
    </section>
   </div>
   <section className="epdash-panel epdash-recent">
    <h2><ClipboardList/>{tr('Recent Activity')}</h2>
    {data.recentEvents.length?data.recentEvents.map(({kind,time},index)=>{
     const [Icon,label]=events[kind];
     return <div key={kind+time+index}><Icon/><span>{label}</span><time dateTime={time}><CalendarDays/>{date.format(new Date(time))}</time></div>;
    }):<p>{t('Belum ada aktiviti direkodkan.','No activity recorded yet.')}</p>}
   </section>
   <RegistrationDetails {...{data,tr,t}}/>
  </>}
 </div>;
}
