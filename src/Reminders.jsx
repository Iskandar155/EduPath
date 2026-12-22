import {useEffect,useRef,useState,useCallback} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {AlarmClock,Bell,CalendarDays,Check,CheckCheck,ChevronRight,Clock3,History,Pencil,Plus,Trash2} from 'lucide-react';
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
    if(!item.id)return empty;
    const {title,description,category,enabled}=item;
    const [date,time]=localMinute(item.dueAt).split(' ');
    return {title,description,category,enabled,date,time};
  });
  const [template,setTemplate]=useState('');
  const input=name=>({required:true,value:form[name],onChange:e=>setForm({...form,[name]:e.target.value})});
  function preset(value){
    setTemplate(value);
    const selected=templates.find(([key])=>key===value);
    const [category,title,description]=selected||[];
    setForm({...form,category:category||'OTHER',title:title?t(...title):'',description:description?t(...description):''});
  }
  return <AccessibleDialog className="rm-dialog" title={item.id?t('Edit peringatan','Edit reminder'):t('Cipta peringatan','Create reminder')}
    closeLabel={t('Tutup','Close')} onClose={close}>
    <form onSubmit={e=>{e.preventDefault();save(item.id?'/'+item.id:'',item.id?'PUT':'POST',template?{...form,templateKey:template}:form);}}>
      {!item.id&&<label>{t('Templat','Template')}
        <select value={template} onChange={e=>preset(e.target.value)}>
          <option value="">{t('Peringatan sendiri','Custom reminder')}</option>
          {templates.map(([key,title])=><option key={key} value={key}>{t(...title)}</option>)}
        </select>
      </label>}
      <label>{t('Tajuk','Title')}<input {...input('title')} maxLength={120}/></label>
      <label>{t('Penerangan','Description')}<textarea {...input('description')} rows={3} maxLength={1000}/></label>
      <label>{t('Kategori','Category')}<select {...input('category')}>
        {categories.map(k=><option key={k} value={k}>{t(...categoryLabels[k])}</option>)}
      </select></label>
      <div className="rm-schedule">
        <label>{t('Tarikh','Date')}<input type="date" min="2000-01-01" max="2099-12-31" {...input('date')}/></label>
        <label>{t('Masa','Time')}<input type="time" {...input('time')}/></label>
      </div>
      <small>{t('Waktu Malaysia. Masa yang telah berlalu akan mencetuskan notifikasi segera.','Malaysia time. Past times trigger a notification immediately.')}</small>
      <label className="rm-toggle"><input type="checkbox" checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/>
        {t('Aktifkan peringatan','Enable reminder')}</label>
      {error&&<p role="alert">{error}</p>}
      <button className="rm-primary" disabled={busy||!form.title.trim()||!form.description.trim()}>{t('Simpan peringatan','Save reminder')}</button>
    </form>
  </AccessibleDialog>;
}

export default function Reminders(){
  const {token}=useAuth();
  const [lang,setLang]=useEducationLanguage();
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
      setEdit(null);
      refreshReminders();
      if(destination)navigate(destination);
    }catch(e){
      setError(e.status===422?t('Semak butiran, tarikh dan masa.','Check the details, date and time.'):
        t('Perubahan tidak dapat disimpan. Sila cuba lagi.','Could not save your change. Please try again.'));
      load();
    }finally{setBusy(false);}
  }

  function card(r){
    const key=groupFor(r,now),note=r.notification;
    const path='/'+r.id;
    const command=body=>save(path,'PATCH',body);
    const notificationPath='/notifications/'+note?.id;
    const isUnread=inbox&&!history&&!note.readAt;
    const timestamp=history?r.completedAt:inbox?note.createdAt:r.dueAt;
    return <article key={r.id} id={'rm-'+r.id} tabIndex={-1}
      className={'rm-card '+key+(isUnread?' unread':'')} aria-label={r.title}>
      <div className="agenda-date" aria-hidden>
        {r.systemType?<AlarmClock/>:<CalendarDays/>}
        {new Intl.DateTimeFormat(lang==='bm'?'ms-MY':'en-MY',{timeZone:reminderZone,day:'numeric',month:'short'}).format(new Date(timestamp))}
      </div>
      <div className="agenda-copy">
      <div className="rm-meta"><span>{r.systemType?t('Sistem','System'):r.templateKey?t('Templat','Predefined'):t('Sendiri','Custom')} · {t(...categoryLabels[r.category])}</span>
        <span className="rm-tag">{inbox&&!history?(isUnread?t('Belum dibaca','Unread'):t('Dibaca','Read')):
          key==='suggested'?t('Aktif','Active'):t(...groups[key])}</span>
      </div>
      <h3>{r.title}</h3><p>{r.description}</p>
      <time dateTime={timestamp}><Clock3 size={15}/>
        {history&&t('Selesai pada','Completed on')} {dateFormat.format(new Date(timestamp))}</time></div>
      <div className="rm-actions">
        {history?<Link to={base+'?id='+r.id}>{t('Lihat peringatan','View reminder')}<ChevronRight/></Link>:
        inbox?<><button disabled={busy} onClick={()=>isUnread?save(notificationPath+'/read','PATCH',undefined,r.to):navigate(r.to)}>
          {t('Buka peringatan','Open reminder')}<ChevronRight/></button>
          {isUnread&&<button disabled={busy} onClick={()=>save(notificationPath+'/read')}><Check/>{t('Tandakan dibaca','Mark as read')}</button>}
          <button className="rm-remove" disabled={busy} onClick={()=>save(notificationPath,'DELETE')}><Trash2/>{t('Padam notifikasi','Delete notification')}</button>
        </>:<>
          {r.systemType&&<Link to={r.to}>{t('Buka','Open')}<ChevronRight/></Link>}
          {!r.completedAt&&<>
            <button disabled={busy} onClick={()=>command({action:'complete'})}><Check/>{t('Tandakan selesai','Mark completed')}</button>
            {r.enabled&&new Date(r.dueAt)<=now&&<button disabled={busy} onClick={()=>command({action:'snooze',minutes:15})}>
              <AlarmClock/>{t('Tunda 15 minit','Snooze 15 min')}</button>}
            {!r.systemType&&<>
              <button disabled={busy} onClick={()=>{setError('');setEdit(r);}}><Pencil/>{t('Edit','Edit')}</button>
              <button disabled={busy} onClick={()=>command({action:'enable',enabled:!r.enabled})}>{r.enabled?t('Matikan','Disable'):t('Aktifkan','Enable')}</button>
            </>}
          </>}
          {!r.systemType&&<button disabled={busy} className="rm-remove" onClick={()=>{
            if(window.confirm(t('Padam peringatan dan notifikasinya?','Delete this reminder and its notification?')))save(path,'DELETE');
          }}><Trash2/>{t('Padam','Delete')}</button>}
        </>}
      </div>
    </article>;
  }

  return <section className="rm-page">
    <header className="rm-header">
      <div><h1>{t('Peringatan Saya','My Reminders')}</h1>
        <p>{t('Jadual peribadi anda · Waktu Malaysia (GMT+8)','Your personal schedule · Malaysia time (GMT+8)')}</p></div>
      <div className="rm-tools">
        {['bm','en'].map(l=><button key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}
        <button className="rm-primary" disabled={busy} onClick={()=>{setError('');setEdit({});if(inbox)setParams({});}}>
          <Plus/>{t('Cipta peringatan','Create reminder')}</button>
      </div>
    </header>
    <nav className="planner-tabs" aria-label={t('Paparan','Views')}>
      <Link to={base} aria-current={!inbox?'page':undefined}><CalendarDays/>{t('Peringatan','Reminders')}</Link>
      <Link to={alerts} aria-current={inbox&&!history?'page':undefined}><Bell/>{t('Notifikasi','Notifications')}{unread>0&&' ('+unread+')'}</Link>
      <Link to={base+'?tab=history'} aria-current={history?'page':undefined}><History/>{t('Sejarah notifikasi','Notification history')}</Link>
    </nav>
    {failed&&<p role="alert">{t('Gagal memuatkan peringatan.','Unable to load reminders.')} <button onClick={load}>{t('Cuba lagi','Retry')}</button></p>}
    {!edit&&error&&<p role="alert">{error}</p>}
    {!failed&&!data&&<p role="status">{t('Memuatkan…','Loading…')}</p>}
    {data&&(inbox?<section>
      {history&&<p>{t('Notifikasi untuk peringatan yang telah selesai.','Notifications for completed reminders.')}</p>}
      {!history&&unread>0&&<button className="rm-all" disabled={busy} onClick={()=>save('/notifications/read-all')}><CheckCheck/>{t('Tandakan semua dibaca','Mark all as read')}</button>}
      {messages.length?<div className="rm-grid">{messages.map(card)}</div>:
        <p className="rm-empty">{history?t('Belum ada sejarah notifikasi.','No notification history yet.'):
          t('Notifikasi akan muncul apabila tiba masa peringatan anda.','Notifications will appear when your reminders are due.')}</p>}
    </section>:<>
      {!items.length&&<p className="rm-empty">{t('Cipta peringatan pertama anda menggunakan templat atau tajuk sendiri.',
        'Create your first reminder from a template or use your own title.')}</p>}
      {Object.entries(groups).map(([key,label])=>{
        const rows=items.filter(r=>groupFor(r,now)===key);
        return rows.length>0&&<section key={key}>
          <h2>{t(...label)} <small>{rows.length}</small></h2>
          <div className="rm-grid">{rows.map(card)}</div>
        </section>;
      })}
    </>)}
    {edit&&<Editor item={edit} {...{t,save,busy,error}} close={()=>{if(!busy){setEdit(null);setError('');}}}/>}
  </section>;
}
