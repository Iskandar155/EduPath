import {useEffect,useRef,useState,useCallback} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {AlarmClock,Bell,CalendarDays,Check,BookOpen,Map,Target,FileText,GraduationCap,ChartColumn,PlayCircle,PauseCircle,CheckCircle2,CheckSquare,Search,CalendarCheck,Eye,CalendarPlus,ChevronRight,Clock3,History,Pencil,Plus,Trash2} from 'lucide-react';
import {useAuth} from './auth';
import {api} from './api';
import {useEducationLanguage} from './useEducationLanguage';
import AccessibleDialog from './AccessibleDialog';
import {categories,localMinute,notificationGroup,reminderGroup,reminderZone} from '../shared/reminders.js';
import {reminderContent} from '../shared/systemReminders.js';
import {useRefresh} from './useReminderRefresh';
import {refreshReminders} from './reminderEvents';
export {default as ReminderBell} from './NotificationBell';
import './reminders.css';

const base='/student/reminders';
const alerts=base+'?tab=notifications';
const groups={
  suggested:['Cadangan EduPath','Suggested by EduPath'],
  overdue:['Tertunggak','Overdue'],today:['Hari ini','Due today'],upcoming:['Akan datang','Upcoming'],
  completed:['Selesai','Completed'],disabled:['Dimatikan','Disabled']
};
function groupFor(row,now){
  // A system suggestion has a delivery time, not a missed academic deadline.
  if(row.systemType&&!row.completedAt&&new Date(row.dueAt)<=now)return 'suggested';
  return reminderGroup(row,now);
}
const categoryLabels={
  ACADEMIC:['Akademik','Academics'],ROADMAP:['Peta laluan','Roadmap'],REQUIREMENTS:['Syarat','Requirements'],
  PREPARATION:['Persediaan','Preparation'],CAREER:['Kerjaya','Career'],OTHER:['Lain-lain','Other']
};
const templates=[
  ['ACADEMIC',['Kemas kini keputusan akademik','Update Academic Results'],['Semak dan kemas kini gred Tingkatan 3.','Review and update my Form 3 grades.']],
  ['ROADMAP',['Semak peta laluan pendidikan','Review Education Roadmap'],['Baca semula pilihan selepas SPM dan ijazah.','Revisit my post-SPM and degree options.']],
  ['REQUIREMENTS',['Semak syarat program','Check Course Requirements'],['Semak syarat kemasukan terkini di laman rasmi.','Check current entry requirements at the official source.']],
  ['PREPARATION',['Persediaan akademik','Academic Preparation'],['Rancang ulang kaji subjek yang memerlukan perhatian.','Plan revision for subjects that need attention.']],
  ['CAREER',['Semak matlamat kerjaya','Review Career Goals'],['Bandingkan minat saya dengan matlamat kerjaya.','Compare my interests with my career goals.']]
];
const empty={title:'',description:'',category:'OTHER',date:'',time:'',enabled:true};

function Editor({item,t,close,save,busy,error}){
  const [form,setForm]=useState(()=>{
    if(!item.id)return {...empty,...(item.templateKey?{title:item.title,description:item.description,category:item.category}:{})};
    const {title,description,category,enabled}=item;
    const [date,time]=localMinute(item.dueAt).split(' ');
    return {title,description,category,enabled,date,time};
  });
  const [template,setTemplate]=useState(item.templateKey||'');
  const input=name=>({required:true,value:form[name],onChange:e=>setForm({...form,[name]:e.target.value})});
  function preset(value){
    setTemplate(value);
    const selected=templates.find(([key])=>key===value);
    const [category,title,description]=selected||[];
    setForm({...form,category:category||'OTHER',title:title?t(...title):'',description:description?t(...description):''});
  }
  return <AccessibleDialog className="rp-dialog" title={<><CalendarPlus/>{item.id?t("Edit Peringatan","Edit Reminder"):t("Tambah Peringatan","Add New Reminder")}</>}
    closeLabel={t('Tutup','Close')} onClose={close}>
    <form onSubmit={e=>{e.preventDefault();save(item.id?'/'+item.id:'',item.id?'PUT':'POST',!item.id&&template?{...form,templateKey:template}:form);}}>
      <div className="rp-pair">{!item.id&&<label>{t('Templat','Template')}
        <select value={template} onChange={e=>preset(e.target.value)}>
          <option value="">{t('Peringatan sendiri','Custom reminder')}</option>
          {templates.map(([key,title])=><option key={key} value={key}>{t(...title)}</option>)}
        </select>
      </label>}
      <label>{t('Kategori','Category')}<select {...input('category')}>
        {categories.map(k=><option key={k} value={k}>{t(...categoryLabels[k])}</option>)}
      </select></label>
      </div>
      <label>{t('Tajuk','Title')}<input {...input('title')} maxLength={120}/></label>
      <label>{t('Penerangan','Description')}<textarea {...input('description')} rows={2} maxLength={1000}/></label>
      <div className="rp-pair">
        <label>{t('Tarikh','Date')}<input type="date" min="2000-01-01" max="2099-12-31" {...input('date')}/></label>
        <label>{t('Masa','Time')}<input type="time" {...input('time')}/></label>
      </div>
      <small>{t('Waktu Malaysia. Masa yang telah berlalu akan mencetuskan notifikasi segera.','Malaysia time. Past times trigger a notification immediately.')}</small>
      <label className="rp-toggle"><input type="checkbox" checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/>
        {t('Aktifkan peringatan','Enable reminder')}</label>
      {error&&<p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={close}>{t('Batal','Cancel')}</button>
      <button className="rp-gold" disabled={busy||!form.title.trim()||!form.description.trim()}><Check/>{t('Simpan peringatan','Save reminder')}</button></footer>
    </form>
  </AccessibleDialog>;
}

const icons={ACADEMIC:BookOpen,ROADMAP:Map,REQUIREMENTS:FileText,PREPARATION:GraduationCap,CAREER:Target,OTHER:CalendarDays};
const typeName=(r,t)=>r.systemType?t('Sistem','System'):r.templateKey?t('Templat','Predefined'):t('Sendiri','Custom');
const matches=(r,q)=>[r.title,r.description].join(' ').toLowerCase().includes(q.trim().toLowerCase());
function SearchBox({query,change,label}){
 return <label className="rp-search"><Search/><input type="search" aria-label={label} placeholder={label} value={query} onChange={e=>change(e.target.value)}/></label>;
}
function IconButton({label,Icon,click,busy}){
 return <button type="button" title={label} aria-label={label} disabled={busy} onClick={click}><Icon/></button>;
}

function Agenda({items,now,t,save,busy,open,format,selected}){
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[sort,setSort]=useState('soon');
 const [more,setMore]=useState(false);
 const counts={all:items.length};
 for(const row of items){
  const group=groupFor(row,now);
  counts[group]=(counts[group]||0)+1;
 }
 const labels={all:[t('Semua','All'),CalendarDays],upcoming:[t(...groups.upcoming),Clock3],completed:[t(...groups.completed),CheckCircle2],disabled:[t(...groups.disabled),PauseCircle]};
 const rows=items.filter(r=>matches(r,search)&&(filter==='all'||groupFor(r,now)===filter))
  .sort((a,b)=>{
   if(sort==='name')return a.title.localeCompare(b.title);
   if(sort==='later')return b.dueAt.localeCompare(a.dueAt);
   const inactive=r=>r.completedAt?2:r.enabled?0:1;
   return inactive(a)-inactive(b)||a.dueAt.localeCompare(b.dueAt);
  });
 return <div className="rp-layout">
  <section className="rp-box rp-agenda">
   <div className="rp-bar">
    {Object.entries(labels).map(([id,[label,Icon]])=><button key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>
     {id!=='all'&&<Icon/>}{label} ({counts[id]||0})</button>)}
    <select value={sort} aria-label={t('Susun','Sort by')} onChange={e=>setSort(e.target.value)}>
     <option value="soon">{t('Tarikh (Terdekat)','Due Date (Soonest)')}</option><option value="later">{t('Tarikh (Terakhir)','Due Date (Latest)')}</option><option value="name">{t('Nama','Name')} A–Z</option>
    </select>
   </div>
   <div className="rp-bar">
    <SearchBox query={search} change={setSearch} label={t('Cari peringatan…','Search reminders…')}/>
    <select aria-label={t('Status','Status')} value={filter} onChange={e=>setFilter(e.target.value)}>
     <option value="all">{t('Semua status','All statuses')}</option>
     {Object.entries(groups).map(([k,v])=><option key={k} value={k}>{t(...v)} ({counts[k]||0})</option>)}
    </select>
   </div>
   {!rows.length&&<p className="rp-empty">{items.length?t('Tiada padanan.','No matching reminders.'):t('Gunakan templat atau cipta peringatan pertama anda.','Use a template or create your first reminder.')}</p>}
   {rows.map((r,index)=>{
    const path='/'+r.id,key=groupFor(r,now),Icon=r.completedAt?CheckSquare:icons[r.category];
    const update=body=>save(path,'PATCH',body);
    return <article key={r.id} id={'rm-'+r.id} tabIndex={-1} aria-label={r.title}
      className={'rp-task '+key+((selected?String(r.id)===selected:index===0)?' chosen':'')}>
     <Icon/>
     <div><details open={String(r.id)===selected||undefined}>
      <summary><strong>{r.title}</strong></summary>
      <p>{r.description}</p><small>{t(...categoryLabels[r.category])}</small>
     </details>
     <time dateTime={r.dueAt}><CalendarDays/>{format(r.dueAt)} <b>{key==='suggested'?t('Aktif','Active'):t(...groups[key])}</b></time></div>
     <span className={'rp-kind '+(r.systemType?'system':r.templateKey?'template':'personal')}>{typeName(r,t)}</span>
     <div className="rp-buttons">
      {r.systemType&&<Link to={r.to} aria-label={t('Buka','Open')} title={t('Buka','Open')}><ChevronRight/></Link>}
      {!r.completedAt&&<>
       <IconButton busy={busy} Icon={CheckCircle2} label={t('Tandakan selesai','Mark completed')} click={()=>update({action:'complete'})}/>
       {r.enabled&&new Date(r.dueAt)<=now&&<IconButton busy={busy} Icon={AlarmClock} label={t('Tunda 15 minit','Snooze 15 min')} click={()=>update({action:'snooze',minutes:15})}/>}
       {!r.systemType&&<>
        <IconButton busy={busy} Icon={Pencil} label={t('Edit','Edit')} click={()=>open(r)}/>
        <IconButton busy={busy} Icon={r.enabled?PauseCircle:PlayCircle} label={r.enabled?t('Matikan','Disable'):t('Aktifkan','Enable')} click={()=>update({action:'enable',enabled:!r.enabled})}/>
       </>}
      </>}
      {!r.systemType&&<IconButton busy={busy} Icon={Trash2} label={t('Padam','Delete')} click={()=>{
       if(window.confirm(t('Padam peringatan dan notifikasinya?','Delete this reminder and its notification?')))save(path,'DELETE');
      }}/>}
     </div>
    </article>;
   })}
  </section>
  <aside>
   <button className="rp-gold rp-new" aria-label={t('Cipta peringatan','Create reminder')} disabled={busy} onClick={()=>open({})}><Plus/>{t('Tambah Peringatan','Add New Reminder')}</button>
   <section className="rp-box rp-templates">
    <h2><GraduationCap/>{t('Templat Peringatan','Reminder Templates')}<button aria-expanded={more} onClick={()=>setMore(!more)}>{more?t('Kurang','Less'):t('Semua','See All')} <ChevronRight/></button></h2>
    {templates.slice(0,more?templates.length:3).map(([category,title,description])=>{
     const Icon=icons[category];
     return <button key={category} disabled={busy} onClick={()=>open({templateKey:category,category,title:t(...title),description:t(...description)})}>
      <Icon/>{t(...title)}<span>{t('Guna','Use')}</span>
     </button>;
    })}
   </section>
   <section className="rp-box">
    <h2><ChartColumn/>{t('Ringkasan Peringatan','Reminder Overview')}</h2>
    <div className="rp-summary">{Object.entries(labels).map(([key,[label,Icon]])=>
     <button key={key} onClick={()=>{setFilter(key);setSearch('');}}><Icon/><b>{counts[key]||0}</b>{key==='all'?t('Jumlah','Total'):label}</button>)}</div>
   </section>
  </aside>
 </div>;
}
function Inbox({messages,t,save,busy,format,unread}){
 const [filter,setFilter]=useState('all'),[id,setId]=useState(null);
 const detail=useRef(null),navigate=useNavigate();
 const rows=messages.filter(r=>filter==='all'||(filter==='read')===!!r.notification.readAt);
 const current=rows.find(r=>r.id===id)||rows[0];
 const note=current?.notification,path='/notifications/'+note?.id;
 const Icon=current&&icons[current.category];
 function select(r){
  setId(r.id);
  if(window.matchMedia('(max-width: 900px)').matches){
   detail.current?.focus({preventScroll:true});
   detail.current?.scrollIntoView({block:'start'});
  }
 }
 return <div className="rp-layout rp-inbox">
  <section className="rp-box">
   <h2><Bell/>{t('Notifikasi','Notifications')}</h2>
   <div className="rp-bar">
    {[
     ['all',t('Semua','All'),messages.length],['unread',t('Belum dibaca','Unread'),unread],['read',t('Dibaca','Read'),messages.length-unread]
    ].map(([key,label,count])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label} ({count})</button>)}
    <button disabled={busy||!unread} onClick={()=>save('/notifications/read-all')}>{t('Tandakan semua dibaca','Mark all as read')}</button>
   </div>
   {!rows.length&&<p className="rp-empty">{messages.length?t('Tiada padanan.','No matches.'):t('Notifikasi akan muncul apabila tiba masa peringatan anda.','Notifications will appear when your reminders are due.')}</p>}
   {rows.map(r=>{
    const Glyph=icons[r.category];
    return <button className="rp-message" key={r.id} aria-pressed={r.id===current.id} onClick={()=>select(r)}>
     <Glyph/><span><strong>{r.title}</strong><small>{r.description}</small></span>
     <time>{format(r.notification.createdAt)}</time>
     {r.notification.readAt?<Check aria-label={t('Dibaca','Read')}/>:<i aria-label={t('Belum dibaca','Unread')}/>}
    </button>;
   })}
  </section>
  <article className="rp-box rp-detail" ref={detail} tabIndex={-1} aria-label={current?.title}>
   <h2><CalendarCheck/>{t('Butiran Notifikasi','Notification Details')}</h2>
   {current?<div>
    <header><Icon/><div><h3>{current.title}</h3><time>{format(note.createdAt)}</time></div></header>
    <span>{t(...categoryLabels[current.category])} · {typeName(current,t)}</span>
    <b>{note.readAt?t('Dibaca','Read'):t('Belum dibaca','Unread')}</b>
    <p>{current.description}</p>
    <footer>
     <button className="rp-gold" aria-label={t('Buka peringatan','Open reminder')} disabled={busy} onClick={()=>note.readAt?navigate(current.to):save(path+'/read','PATCH',undefined,current.to)}><ChevronRight/>{current.systemType?t('Buka','Open'):t('Lihat Peringatan','View Reminder')}</button>
     {!note.readAt&&<button disabled={busy} onClick={()=>save(path+'/read')}>{t('Tandakan dibaca','Mark as read')}</button>}
     <IconButton Icon={Trash2} label={t('Padam notifikasi','Delete notification')} busy={busy} click={()=>save(path,'DELETE')}/>
    </footer>
   </div>:<p className="rp-empty">{t('Tiada notifikasi dipilih.','No notification selected.')}</p>}
  </article>
 </div>;
}

function Archive({messages,t,save,busy,format,now}){
 const [query,setQuery]=useState(''),[category,setCategory]=useState(''),[when,setWhen]=useState(''),[order,setOrder]=useState('new');
 const [page,setPage]=useState(1);
 const rows=messages.filter(r=>matches(r,query)&&(!category||r.category===category)&&
  (!when||(when==='today'?localMinute(now).slice(0,10)===localMinute(r.notification.createdAt).slice(0,10):
   now-new Date(r.notification.createdAt)<=Number(when)*86400000)))
  .sort((a,b)=>(order==='new'?1:-1)*(b.notification.createdAt.localeCompare(a.notification.createdAt)||b.notification.id-a.notification.id));
 const pages=Math.max(1,Math.ceil(rows.length/5)),index=Math.min(pages,page),start=(index-1)*5;
 const change=setter=>e=>{setter(e.target.value);setPage(1);};
 return <section className="rp-box rp-archive">
  <h2><History/>{t('Sejarah Notifikasi','Notification History')}</h2>
  <div className="rp-bar">
   <SearchBox query={query} change={q=>{setQuery(q);setPage(1);}} label={t('Cari notifikasi…','Search notifications…')}/>
   <select aria-label={t('Kategori','Category')} value={category} onChange={change(setCategory)}>
    <option value="">{t('Semua jenis','All Types')}</option>{categories.map(key=><option key={key} value={key}>{t(...categoryLabels[key])}</option>)}
   </select>
   <select aria-label={t('Tarikh','Date')} value={when} onChange={change(setWhen)}>
    <option value="">{t('Semua tarikh','All Dates')}</option><option value="today">{t('Hari ini','Today')}</option>
    {[7,30].map(n=><option key={n} value={n}>{t(n+' hari lalu','Last '+n+' days')}</option>)}
   </select>
   <select aria-label={t('Susun','Sort')} value={order} onChange={change(setOrder)}>
    <option value="new">{t('Terbaharu','Newest First')}</option><option value="old">{t('Terlama','Oldest First')}</option>
   </select>
  </div>
  {!rows.length?<p className="rp-empty">{messages.length?t('Tiada padanan.','No matches.'):t('Notifikasi peringatan yang selesai akan muncul di sini.','Notifications for completed reminders will appear here.')}</p>:<>
   <div className="rp-table">
    <header><span>{t('Notifikasi','Notification')}</span><span>{t('Jenis','Type')}</span><span>{t('Diterima','Received')}</span><span>Status</span><span>{t('Tindakan','Action')}</span></header>
    {rows.slice(start,start+5).map(r=>{
     const Icon=icons[r.category];
     return <article key={r.id} aria-label={r.title}>
      <strong><Icon/>{r.title}</strong>
      <span>{t(...categoryLabels[r.category])}</span>
      <time>{format(r.notification.createdAt)}</time>
      <div><b>{r.notification.readAt?t('Dibaca','Read'):t('Belum dibaca','Unread')}</b><small>{t(...groups.completed)}</small></div>
      <div><Link aria-label={t('Lihat peringatan','View reminder')} to={base+'?id='+r.id}><Eye/>{t('Lihat','View')}</Link>
       <IconButton busy={busy} label={t('Padam notifikasi','Delete notification')} Icon={Trash2} click={()=>{
        if(window.confirm(t('Padam notifikasi ini?','Delete this notification?')))save('/notifications/'+r.notification.id,'DELETE');
       }}/></div>
     </article>;
    })}
   </div>
   <footer><span>{t('Memaparkan','Showing')} {start+1}–{Math.min(start+5,rows.length)} {t('daripada','of')} {rows.length}</span>
    <button disabled={index===1} onClick={()=>setPage(index-1)}>{t('Sebelum','Previous')}</button>
    <b>{index}</b><button disabled={index===pages} onClick={()=>setPage(index+1)}>{t('Seterusnya','Next')}</button>
   </footer>
  </>}
 </section>;
}
export default function Reminders(){
  const {token}=useAuth();
  const [lang]=useEducationLanguage();
  const t=(bm,en)=>lang==='bm'?bm:en;
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const history=params.get('tab')==='history';
  const inbox=history||params.get('tab')==='notifications';
  const selected=params.get('id');
  const [data,setData]=useState(null);
  const [edit,setEdit]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [failed,setFailed]=useState(false);
  const serial=useRef(0);
  const load=useCallback(async()=>{
    const version=++serial.current;
    try{
      const result=await api(base,{token});
      if(version===serial.current){setData(result);setFailed(false);}
    }catch{if(version===serial.current)setFailed(true);}
  },[token]);
  useRefresh(load);
  const items=(data?.reminders||[]).map(row=>reminderContent(row,t));
  const now=new Date(data?.now);
  const active=items.filter(r=>notificationGroup(r,now)==='active');
  const unread=active.filter(r=>!r.notification.readAt).length;
  const messages=history
    ?items.filter(r=>notificationGroup(r,now)==='history').sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt))
    :active.sort((a,b)=>b.notification.id-a.notification.id);
  const dateFormat=new Intl.DateTimeFormat(lang==='bm'?'ms-MY':'en-MY',{timeZone:reminderZone,dateStyle:'medium',timeStyle:'short'});
  const target=items.find(r=>String(r.id)===selected)?.id;
  useEffect(()=>{
    if(target&&!inbox){
      const el=document.getElementById('rm-'+target);
      el?.focus({preventScroll:true});
      el?.scrollIntoView({block:'center'});
    }
  },[target,inbox]);
  async function save(path,method='PATCH',body,destination){
    if(busy)return;
    setBusy(true);setError('');
    try{
      await api(base+path,{token,method,body});
      if(method==='PUT')setParams({id:String(edit.id)},{replace:true});
      if(method==='DELETE'&&path==='/'+selected)setParams({},{replace:true});
      setEdit(null);
      refreshReminders();
      if(destination)navigate(destination);
    }catch(e){
      setError(e.status===422?t('Semak butiran, tarikh dan masa.','Check the details, date and time.'):
        t('Perubahan tidak dapat disimpan. Sila cuba lagi.','Could not save your change. Please try again.'));
      load();
    }finally{setBusy(false);}
  }

  const common={t,save,busy,now,format:date=>dateFormat.format(new Date(date))};
  const open=item=>{setEdit(item);setError('');};
  return <section className={'rm-page rp'+(!inbox?' rp-home':'')} lang={lang==='bm'?'ms':'en'}>
    <header className="rp-hero">
     <img alt="" src={inbox||edit?'/images/notifications-hero.webp':'/images/reminders-hero.webp'}/>
     <span><CalendarDays/><Bell/></span>
     <div><h1>{t('Peringatan Saya & Notifikasi','My Reminders & Notifications')}</h1>
      <p>{history?t('Semak semula notifikasi terdahulu anda.','Review your previous in-app notifications.'):
       inbox?t('Ikuti peringatan dan aktiviti penting anda.','Stay updated with your reminders and important activity.'):
       t('Urus tarikh penting dan tugasan anda dengan peringatan peribadi dan notifikasi dalam aplikasi.','Keep track of important dates and tasks with personalised reminders and in-app notifications.')}</p>
     </div>
    </header>
    <nav aria-label={t('Paparan','Views')}>
      <Link to={base} aria-current={!inbox?'page':undefined}><CalendarDays/>{t('Peringatan Saya','My Reminders')}</Link>
      <Link to={alerts} aria-current={inbox&&!history?'page':undefined}><Bell/>{t('Notifikasi','Notifications')}{unread>0&&<b>{unread}</b>}</Link>
      <Link to={base+'?tab=history'} aria-current={history?'page':undefined}><History/>{t('Sejarah notifikasi','Notification history')}</Link>
    </nav>
    {failed&&<p role="alert">{t('Gagal memuatkan peringatan.','Unable to load reminders.')} <button onClick={load}>{t('Cuba lagi','Retry')}</button></p>}
    {!edit&&error&&<p role="alert">{error}</p>}
    {!failed&&!data&&<p role="status">{t('Memuatkan…','Loading…')}</p>}
    {data&&(history?<Archive {...common} messages={messages}/>:inbox?<Inbox {...common} messages={messages} unread={unread}/>:
      <Agenda key={selected} {...common} items={items} open={open} selected={selected}/>)}
    {edit&&<Editor item={edit} {...{t,save,busy,error}} close={()=>{if(!busy){setEdit(null);setError('');}}}/>}
  </section>;
}
