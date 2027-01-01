import {useCallback,useRef,useState} from 'react';
import {Bell,CalendarCheck,Check,Eye,EyeOff,Globe,KeyRound,LockKeyhole,Settings} from 'lucide-react';
import {useEducationLanguage} from './useEducationLanguage';
import {useAuth} from './auth';
import {api,retryMessage} from './api';
import {useRefresh} from './useReminderRefresh';
import {refreshReminders} from './reminderEvents';
import './student-settings.css';
import RoadmapConsent from './RoadmapConsent';

export function PasswordPanel({token,t,actionIcon}){
 const {rotateToken}=useAuth();
 const [seconds,setSeconds]=useState(0);
 const [visible,setVisible]=useState({});
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const messages={
  limited:retryMessage(t,seconds),
  success:t('Kata laluan berjaya dikemas kini.','Password updated successfully.'),
  incorrect:t('Kata laluan semasa tidak betul.','Current password is incorrect.'),
  mismatch:t('Kata laluan baharu tidak sepadan.','New passwords do not match.'),
  invalid:t('Gunakan sekurang-kurangnya 8 aksara dan maksimum 72 bait UTF-8.','Use at least 8 characters and no more than 72 UTF-8 bytes.'),
  error:t('Gagal menukar kata laluan. Sila cuba lagi.','Could not change your password. Please try again.')
 };
 async function save(event){
  event.preventDefault();
  if(busy)return;
  const form=event.currentTarget,body=Object.fromEntries(new FormData(form));
  if(body.password.length<8||new TextEncoder().encode(body.password).length>72)return setMessage('invalid');
  if(body.password!==body.confirmPassword)return setMessage('mismatch');
  setBusy(true);setMessage('');
  try{
   const result=await api('/auth/password',{token,method:'PUT',body});
   rotateToken(result.token);
   form.reset();setVisible({});setMessage('success');
  }catch(e){setSeconds(e.retryAfter);setMessage(e.status===429?'limited':e.code==='CURRENT_PASSWORD_INCORRECT'?'incorrect':e.status===422?'invalid':'error');}
  finally{setBusy(false);}
 }
 return <section className="ss-password">
  <h2><LockKeyhole/>{t('Akaun & Keselamatan','Account & Security')}</h2>
  <div className="ss-intro"><KeyRound/><div><h3>{t('Tukar Kata Laluan','Change Password')}</h3>
   <p>{t('Kemas kini kata laluan untuk melindungi akaun anda.','Update your password to keep your account secure.')}</p></div></div>
  <form onSubmit={save} onInput={()=>setMessage('')}>
   {[
    ['currentPassword',t('Kata Laluan Semasa','Current Password')],
    ['password',t('Kata Laluan Baharu','New Password')],
    ['confirmPassword',t('Sahkan Kata Laluan Baharu','Confirm New Password')]
   ].map(([name,label])=>{
    const Icon=visible[name]?EyeOff:Eye;
    return <div key={name}>
     <label htmlFor={name}>{label}</label>
     <div className="ss-input">
      <input required readOnly={busy} id={name} name={name} autoComplete={name==='currentPassword'?'current-password':'new-password'} type={visible[name]?'text':'password'}/>
      <button type="button" aria-label={(visible[name]?t('Sembunyikan ','Hide '):t('Tunjukkan ','Show '))+label}
        aria-controls={name} onClick={()=>setVisible({...visible,[name]:!visible[name]})}><Icon/></button>
     </div>
    </div>;
   })}
   {message&&<p role={message==='success'?'status':'alert'}>{messages[message]}</p>}
   <button className="ss-gold" disabled={busy}>{actionIcon}{busy?t('Menyimpan…','Saving…'):t('Kemas Kini Kata Laluan','Update Password')}</button>
  </form>
 </section>;
}

const endpoint='/student/reminders/preferences';
function NotificationPreferences({token,t}){
 const [prefs,setPrefs]=useState(null),[failed,setFailed]=useState(false);
 const [saving,setSaving]=useState(false),[result,setResult]=useState('');
 const serial=useRef(0);
 const load=useCallback(async()=>{
  const n=++serial.current;
  try{
   const data=await api(endpoint,{token});
   if(n===serial.current){setPrefs(data);setFailed(false);}
  }catch{if(n===serial.current)setFailed(true);}
 },[token]);
 useRefresh(load);
 async function change(key){
  if(saving)return;
  setSaving(true);setResult('');
  try{
   const data=await api(endpoint,{token,method:'PATCH',body:{[key]:!prefs[key]}});
   serial.current++;setPrefs(data);setResult('saved');refreshReminders();
  }catch{setResult('error');load();}
  finally{setSaving(false);}
 }
 return <section className="ss-notes">
  <h2><Bell/>{t('Pilihan Notifikasi','Notification Preferences')}</h2>
  <p>{t('Urus notifikasi yang anda ingin terima.','Manage the types of notifications you want to receive.')}</p>
  {failed?<p role="alert">{t('Tidak dapat memuatkan tetapan.','Could not load settings.')} <button onClick={load}>{t('Cuba lagi','Retry')}</button></p>:
   !prefs?<p role="status">{t('Memuatkan…','Loading…')}</p>:
   [
    ['reminders',CalendarCheck,t('Notifikasi Peringatan','Reminder Notifications'),
     prefs.reminders?t('Terima notifikasi apabila tiba masa tugasan.','Receive notifications when your reminders are due.'):t('Dijeda. Peringatan tertunggak akan dihantar apabila diaktifkan semula.','Paused. Pending alerts will arrive when you turn this back on.')],
    ['popups',Bell,t('Notifikasi Dalam Aplikasi','In-App Notifications'),
     t('Papar mesej timbul tanpa mengubah peti masuk.','Show pop-ups without changing your inbox.')]
   ].map(([key,Icon,label,help])=><button key={key} type="button" role="switch" aria-checked={prefs[key]} aria-label={label}
    aria-describedby={'ss-'+key} disabled={saving} onClick={()=>change(key)}>
    <Icon/><span><strong>{label}</strong><span id={'ss-'+key}>{help}</span></span><i aria-hidden/>
   </button>)}
  {result==='saved'&&<small role="status">{t('Pilihan disimpan.','Preferences saved.')}</small>}
  {result==='error'&&<small role="alert">{t('Gagal menyimpan. Sila cuba lagi.','Could not save. Please try again.')}</small>}
 </section>;
}

export default function StudentSettings(){
 const {user,token}=useAuth();
 const [lang,setLang]=useEducationLanguage(),t=(bm,en)=>lang==='bm'?bm:en;
 return <div className="ss-page" lang={lang==='bm'?'ms':'en'} key={user.id}>
  <header>
   <img alt="" src="/images/settings-hero.webp"/>
   <div><Settings/><h1>{t('Tetapan','Settings')}</h1></div>
   <p>{t('Urus pilihan akaun dan notifikasi anda.','Manage your account preferences and notifications.')}</p>
  </header>
  <PasswordPanel token={token} t={t}/>
  <section className="ss-lang">
   <h2><Globe/>{t('Pilihan Bahasa','Language Preferences')}</h2>
   <p>{t('Pilih bahasa untuk antara muka EduPath.','Choose your preferred language for the platform interface.')}</p>
   <div>{[['bm','Bahasa Melayu'],['en','English']].map(([id,label])=>
    <button key={id} lang={id==='bm'?'ms':'en'} aria-pressed={lang===id} onClick={()=>setLang(id)}>
     {lang===id&&<Check/>}{label}
    </button>)}</div>
  </section>
  <NotificationPreferences token={token} t={t}/>
  <RoadmapConsent token={token} t={t} settings/>
 </div>;
}
