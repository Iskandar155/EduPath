import {useEffect,useRef,useState} from 'react';
import {UserCircle2,IdCard,Mail,Phone,CalendarDays,Users,Flag,Pencil,Save,Camera,UserRoundCog,UserRound,FileText} from 'lucide-react';
import {useAuth} from './auth';
import {api,retryMessage} from './api';
import ProfilePhoto from './ProfilePhoto';
import {useEducationLanguage} from './useEducationLanguage';
import {personalProfileValues} from './personalProfile.js';
import './student-profile.css';

export default function StudentProfile(){
 const {token,setUser,rotateToken}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [saved,setSaved]=useState(null),[form,setForm]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[reload,setReload]=useState(0),[photo,setPhoto]=useState(null);
 const [editing,setEditing]=useState(false);
 const changingEmail=editing && form?.email.trim().toLowerCase()!==saved?.email.trim().toLowerCase();
 const file=useRef(null);
 useEffect(()=>{let active=true;setLoading(true);setError('');api('/student/profile',{token}).then(({user})=>{if(active){setSaved(user);setForm(personalProfileValues(user));}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[token,reload]);
 function accept(user){setSaved(user);setUser(user);}
 async function save(e){e.preventDefault();if(!editing||busy)return;setBusy(true);setError('');setNotice('');
  const body=changingEmail?{...form,currentPassword:e.currentTarget.elements.currentPassword.value}:form;
  try{
   const result=await api('/student/profile',{token,method:'PUT',body});
   if(result.token)rotateToken(result.token);
   accept(result.user);setForm(personalProfileValues(result.user));setEditing(false);
   setNotice(t('Maklumat peribadi disimpan.','Personal information saved.'));
  }catch(e){
   setError(e.code==='BIRTH_REVIEW'?t('Hubungi pengendali untuk membetulkan tarikh lahir anda.','Contact the operator to correct your date of birth.'):e.status===429?retryMessage(t,e.retryAfter):changingEmail?
    t('E-mel tidak dapat dikemas kini. Semak alamat dan kata laluan semasa.','Email could not be updated. Check the address and current password.'):e.message);
  }finally{setBusy(false);}
 }
 function choosePhoto(event){const next=event.target.files?.[0];setError('');setPhoto(null);if(!next)return;
  if(!['image/jpeg','image/png','image/webp'].includes(next.type)||next.size>3*1024*1024){setError(t('Pilih imej JPG, PNG atau WebP tidak melebihi 3 MB.','Choose a JPG, PNG or WebP image no larger than 3 MB.'));event.target.value='';return;}setPhoto(next);
 }
 async function upload(){if(!photo||busy)return;setBusy(true);setError('');setNotice('');const body=new FormData();body.append('photo',photo);
  try{const result=await api('/student/profile/photo',{token,method:'POST',body,formData:true});accept(result.user);setPhoto(null);file.current.value='';setNotice(t('Gambar profil dikemas kini.','Profile picture updated.'));}catch(e){setError(e.status===400?t('Pilih imej JPG, PNG atau WebP yang sah sehingga 3 MB dan 64 megapiksel.',e.message):e.message);}finally{setBusy(false);}
 }
 async function removePhoto(){
  if(busy||!window.confirm(t('Buang gambar profil?','Remove profile picture?')))return;
  setBusy(true);setError('');setNotice('');
  try{
   const result=await api('/student/profile/photo',{token,method:'DELETE'});
   accept(result.user);setNotice(t('Gambar profil dibuang.','Profile picture removed.'));
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const fields=[['name','Nama Penuh','Full Name',UserCircle2,{required:true,minLength:3,maxLength:120,autoComplete:'name'}],['icNumber','Nombor IC / Pasport','IC / Passport Number',IdCard,{maxLength:30}],['email','E-mel','Email',Mail,{type:'email',required:true,maxLength:191,autoComplete:'email'}],['phone','Nombor Telefon','Phone Number',Phone,{type:'tel',required:true,minLength:7,maxLength:30,autoComplete:'tel'}],['dateOfBirth','Tarikh Lahir','Date of Birth',CalendarDays,{type:'date',autoComplete:'bday'}],['gender','Jantina','Gender',UserCircle2,{options:[['Female','Perempuan','Female'],['Male','Lelaki','Male'],['Prefer not to say','Tidak mahu menyatakan','Prefer not to say']]}],['nationality','Kewarganegaraan','Nationality',Flag,{options:[['Malaysia','Malaysia','Malaysia'],['Other','Lain-lain','Other']]}],['race','Bangsa','Race',Users,{options:[['Malay','Melayu','Malay'],['Chinese','Cina','Chinese'],['Indian','India','Indian'],['Other','Lain-lain','Other']]}]];
 function toggleEdit(){
  setForm(personalProfileValues(saved));
  setError('');setNotice('');setEditing(!editing);
 }
 return <section className="personal-profile" lang={language==='bm'?'ms':'en'}>
  <header className="pp-hero">
   <UserRoundCog aria-hidden strokeWidth={1.5}/>
   <div><h1>{t('Profil Saya','My Profile')}</h1>
    <p>{t('Urus maklumat peribadi anda dan pastikan profil anda sentiasa terkini.','Manage your personal information and keep your profile up to date.')}</p>
   </div>
  </header>
  {error&&<div role="alert">{error}{!saved&&!loading&&<button type="button" onClick={()=>setReload(n=>n+1)}>{t('Cuba Lagi','Retry')}</button>}</div>}
  {notice&&<p role="status">{notice}</p>}
  {loading?<p role="status">{t('Memuatkan profil…','Loading your profile…')}</p>:form&&saved&&<div className="personal-profile-layout">
   <aside className="profile-card" aria-label={t('Ringkasan profil','Profile summary')}>
    <div className="pp-photo">
     <ProfilePhoto user={saved} alt={t('Gambar profil','Profile picture')} fallback={
      <div className="avatar" role="img" aria-label={t('Gambar profil belum ditambah','Profile picture not added')}><UserCircle2 size="80%" strokeWidth={1.25}/></div>}/>
     <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={choosePhoto}/>
     <button type="button" disabled={busy} aria-label={t('Tukar gambar profil','Change profile picture')} onClick={()=>file.current?.click()}><Camera aria-hidden/></button>
    </div>
    {photo&&<div className="pp-upload"><small>{photo.name}</small>
     <button type="button" disabled={busy} onClick={upload}>{t('Muat Naik Gambar','Upload Image')}</button>
     <button type="button" disabled={busy} onClick={()=>{setPhoto(null);file.current.value='';}}>{t('Batal','Cancel')}</button>
    </div>}
    {saved.avatar&&!photo&&<div className="pp-upload"><button type="button" disabled={busy} onClick={removePhoto}>{t('Buang gambar','Remove photo')}</button></div>}
    <h2>{saved.name}</h2>
    <div className="pp-contact">
     <div><Mail aria-hidden/><span>{saved.email||'—'}</span></div>
     <div><Phone aria-hidden/><span>{saved.phone||'—'}</span></div>
    </div>
    <svg className="pp-wave" viewBox="0 0 380 70" preserveAspectRatio="none" aria-hidden>
     <path fill="#083473" d="M0 45Q200 100 380 0V70H0Z"/>
     <path fill="#ffeb00" d="M0 20C130 54 240 110 380 0V70H0Z"/>
    </svg>
   </aside>
   <form className="profile-form" onSubmit={save} aria-busy={busy}>
    <div className="pp-title">
     <h2><UserRound aria-hidden/>{t('Maklumat Peribadi','Personal Information')}</h2>
     <button type="button" disabled={busy} onClick={toggleEdit}>{!editing&&<Pencil aria-hidden/>}{editing?t('Batal','Cancel'):t('Edit Profil','Edit Profile')}</button>
     {editing&&<button type="submit" disabled={busy}><Save aria-hidden/>{busy?t('Menyimpan…','Saving…'):t('Simpan Perubahan','Save Changes')}</button>}
    </div>
    <div className="pp-fields">
     {fields.map(([key,bm,en,Icon,{options,...props}])=>{
      const binding={name:key,'aria-label':t(bm,en),disabled:busy,value:form[key],onChange:e=>setForm(old=>({...old,[key]:e.target.value}))};
      return <label key={key}>{t(bm,en)}
       <span><Icon aria-hidden/>{options?
        <select {...binding} disabled={!editing||busy}>
         <option value="">{editing?t('Pilih','Select'):'—'}</option>
         {form[key]&&!options.some(([value])=>value===form[key])&&<option value={form[key]}>{form[key]}</option>}
         {options.map(([value,bm,en])=><option key={value} value={value}>{t(bm,en)}</option>)}
        </select>:<input {...props} {...binding} readOnly={!editing} placeholder="—"/>}</span>
      </label>;
     })}
     {changingEmail&&<label>{t('Sahkan kata laluan semasa','Confirm current password')}
      <span><UserRoundCog aria-hidden/><input required type="password" autoComplete="current-password" name="currentPassword" maxLength={72} disabled={busy}/></span>
     </label>}
    </div>
    <label className="pp-bio">{t('Tentang Saya','About Me')}
     <span><FileText aria-hidden/><textarea name="bio" value={form.bio} readOnly={!editing} disabled={busy} maxLength={1000} rows={3} placeholder="—" onChange={e=>setForm(old=>({...old,bio:e.target.value}))}/></span>
     <small>{form.bio.length}/1000</small>
    </label>
   </form>
  </div>}
 </section>;
}
