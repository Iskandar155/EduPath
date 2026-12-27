import {createContext,useCallback,useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {Bell,Check,CheckCheck,ClipboardList,Compass,GraduationCap,Trash2,X} from 'lucide-react';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {api} from './api';
import {reminderZone} from '../shared/reminders.js';
import {reminderContent} from '../shared/systemReminders.js';
import {useRefresh} from './useReminderRefresh';
import {refreshReminders} from './reminderEvents';
import {claimToasts} from './toastClaim';
import './notifications.css';

const base='/student/reminders';
const icons={CAREER:Compass,ACADEMIC:ClipboardList,ROADMAP:GraduationCap};
// Retain the last observed ID across SPA navigation, not across a page reload.
const cursors=new Map();

function Toast({note,t,format,open,dismiss}){
  const item=reminderContent(note.reminder,t);
  const Icon=icons[item.category]||Bell;
  const [leaving,setLeaving]=useState(false);
  useEffect(()=>{
    const timer=setTimeout(()=>leaving?dismiss():setLeaving(true),leaving?180:6000);
    return ()=>clearTimeout(timer);
  },[leaving,dismiss]);
  return <aside className={'nt-toast'+(leaving?' closing':'')} aria-live="polite">
    <div className="nt-row"><Icon size={18}/>EduPath · {t('Notifikasi','Notification')}
      <button aria-label={t('Tutup','Close')} onClick={()=>setLeaving(true)}><X size={18}/></button>
    </div>
    <div className="toast-copy"><strong>{item.title}</strong>
    <p>{item.description}</p></div>
    <div className="nt-row"><time dateTime={note.createdAt}>{format(note)}</time>
      <button onClick={()=>open(note)}>{t('Lihat peringatan','View reminder')}</button>
    </div>
  </aside>;
}

export const ReminderSummary=createContext([]);

export default function ReminderBell({onRecent}){
  const {user,token}=useAuth();
  return <NotificationCenter key={user.id} userId={user.id} token={token} onRecent={onRecent}/>;
}

function NotificationCenter({userId,token,onRecent}){
  const [lang]=useEducationLanguage();
  const t=(bm,en)=>lang==='bm'?bm:en;
  const formatter=new Intl.DateTimeFormat(lang==='bm'?'ms-MY':'en-MY',{timeZone:reminderZone,dateStyle:'medium',timeStyle:'short'});
  const format=n=>formatter.format(new Date(n.createdAt));
  const navigate=useNavigate();
  const [shown,setShown]=useState(false);
  const [inbox,setInbox]=useState(null);
  useEffect(()=>{if(inbox)onRecent?.(inbox.recent||[]);},[inbox,onRecent]);
  const [failed,setFailed]=useState(false);
  const [queue,setQueue]=useState([]);
  const [busy,setBusy]=useState(false);
  const root=useRef(null),trigger=useRef(null),serial=useRef(0);
  const dismiss=useCallback(()=>setQueue(q=>q.slice(1)),[]);
  const load=useCallback(async()=>{
    const version=++serial.current;
    try{
      const data=await api(base+'/unread',{token});
      if(version!==serial.current||!root.current)return;
      setInbox(data);
      setFailed(false);
      const notes=data.recent||[];
      const latest=notes[0]?.id||0;
      const previous=cursors.get(userId)??latest;
      cursors.set(userId,Math.max(previous,latest));
      if(data.popups===false){setQueue([]);return;}
      setQueue(q=>q.filter(id=>notes.some(n=>n.id===id&&!n.readAt)));
      if(latest>previous&&!document.hidden){
        // If storage is blocked, keep the inbox rather than duplicate a popup.
        const ids=await claimToasts(userId,previous,notes).catch(()=>[]);
        if(version!==serial.current)return;
        setQueue(q=>[...q,...ids]);
      }
    }catch{if(version===serial.current)setFailed(true);}
  },[token,userId]);
  useRefresh(load);

  useEffect(()=>{
    if(!shown)return;
    const outside=e=>{if(!root.current?.contains(e.target))setShown(false);};
    const escape=e=>{
      if(e.key==='Escape'){setShown(false);trigger.current?.focus();}
    };
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[shown]);

  async function change(path,method='PATCH',to){
    if(busy)return;
    setBusy(true);
    try{
      if(path)await api(base+'/notifications/'+path,{method,token});
      refreshReminders();
      if(to){setShown(false);navigate(to);}
    }catch{setFailed(true);}
    finally{setBusy(false);}
  }
  const open=n=>change(n.readAt?null:n.id+'/read','PATCH',reminderContent(n.reminder,t).to);
  const label=t('Notifikasi','Notifications');
  const {count,recent=[]}=inbox||{};
  const toast=recent.find(n=>n.id===queue[0]&&!n.readAt);
  return <div className="nt-root" ref={root}>
    <button ref={trigger} className="icon-button bell rm-bell" title={label}
      aria-expanded={shown} aria-controls={shown?'student-notifications':undefined}
      aria-label={count==null?label:label+' · '+count+t(' belum dibaca',' unread')}
      onClick={()=>{if(!shown){setQueue([]);load();}setShown(!shown);}}>
      <Bell size={23}/>{count>0&&<b>{count>99?'99+':count}</b>}
    </button>
    {shown&&<section className="nt-panel" id="student-notifications" aria-label={label}>
      <div className="nt-row"><strong><Bell size={17} aria-hidden/> {label}</strong>
        {count>0&&<button disabled={busy} onClick={()=>change('read-all')}><CheckCheck size={16}/>
          {t('Tandakan semua dibaca','Mark all as read')}</button>}</div>
      <div className="nt-list">
        {failed&&<div role="alert"><button onClick={load}>{t('Tidak dapat dikemas kini. Cuba lagi','Unable to update. Retry')}</button></div>}
        {!failed&&!recent.length&&<p>{inbox?t('Tiada notifikasi','No notifications yet'):t('Memuatkan…','Loading…')}</p>}
        {recent.slice(0,5).map(n=>{
          const item=reminderContent(n.reminder,t);
          const Icon=icons[item.category]||Bell;
          return <div key={n.id} className={'nt-item'+(!n.readAt?' new':'')}>
            <Icon size={18}/>
            <button className="nt-open" disabled={busy} onClick={()=>open(n)}>
              <strong>{item.title}</strong><span>{item.description}</span>
              <small>{n.readAt?t('Dibaca','Read'):t('Belum dibaca','Unread')} · <time dateTime={n.createdAt}>{format(n)}</time></small>
            </button>
            <div>{!n.readAt&&<button disabled={busy} aria-label={t('Tandakan dibaca','Mark as read')} onClick={()=>change(n.id+'/read')}><Check size={17}/></button>}
              <button disabled={busy} aria-label={t('Padam notifikasi','Delete notification')} onClick={()=>change(n.id,'DELETE')}><Trash2 size={16}/></button></div>
          </div>;
        })}
      </div>
      <Link to={base+'?tab=notifications'} onClick={()=>setShown(false)}>{t('Lihat semua notifikasi','View all notifications')}</Link>
    </section>}
    {toast&&!shown&&<Toast key={toast.id} note={toast} {...{t,format,open,dismiss}}/>}
  </div>;
}
