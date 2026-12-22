import {useEffect,useRef,useState} from 'react';
import {UserCircle2,IdCard,Mail,Phone,CalendarDays,Users,Flag,Pencil,Save} from 'lucide-react';
import {useAuth} from './auth';
import {api} from './api';
import {useEducationLanguage} from './useEducationLanguage';
import {personalProfileValues} from './personalProfile.js';
import './student-profile.css';

export default function StudentProfile(){
 const {token,setUser}=useAuth(),[language,setLanguage]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [saved,setSaved]=useState(null),[form,setForm]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[reload,setReload]=useState(0),[photo,setPhoto]=useState(null);
 const file=useRef(null);
 useEffect(()=>{let active=true;setLoading(true);setError('');api('/student/profile',{token}).then(({user})=>{if(active){setSaved(user);setForm(personalProfileValues(user));}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[token,reload]);
 function accept(user){setSaved(user);setUser(user);}
 async function save(e){e.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
  try{const result=await api('/student/profile',{token,method:'PUT',body:form});accept(result.user);setForm(personalProfileValues(result.user));setNotice(t('Maklumat peribadi disimpan.','Personal information saved.'));}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 function choosePhoto(event){const next=event.target.files?.[0];setError('');setPhoto(null);if(!next)return;
  if(!['image/jpeg','image/png','image/webp'].includes(next.type)||next.size>3*1024*1024){setError(t('Pilih imej JPG, PNG atau WebP tidak melebihi 3 MB.','Choose a JPG, PNG or WebP image no larger than 3 MB.'));event.target.value='';return;}setPhoto(next);
 }
 async function upload(){if(!photo||busy)return;setBusy(true);setError('');setNotice('');const body=new FormData();body.append('photo',photo);
  try{const result=await api('/student/profile/photo',{token,method:'POST',body,formData:true});accept(result.user);setPhoto(null);file.current.value='';setNotice(t('Gambar profil dikemas kini.','Profile picture updated.'));}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const fields=[['name','Nama Penuh','Full Name',UserCircle2,{required:true,minLength:3,maxLength:120,autoComplete:'name'}],['icNumber','Nombor IC / Pasport','IC / Passport Number',IdCard,{maxLength:30}],['email','E-mel','Email',Mail,{type:'email',required:true,maxLength:191,autoComplete:'email'}],['phone','Nombor Telefon','Phone Number',Phone,{type:'tel',required:true,minLength:7,maxLength:30,autoComplete:'tel'}],['dateOfBirth','Tarikh Lahir','Date of Birth',CalendarDays,{type:'date',autoComplete:'bday'}],['gender','Jantina','Gender',UserCircle2,{options:[['Female','Perempuan','Female'],['Male','Lelaki','Male'],['Prefer not to say','Tidak mahu menyatakan','Prefer not to say']]}],['nationality','Kewarganegaraan','Nationality',Flag,{options:[['Malaysia','Malaysia','Malaysia'],['Other','Lain-lain','Other']]}],['race','Bangsa','Race',Users,{options:[['Malay','Melayu','Malay'],['Chinese','Cina','Chinese'],['Indian','India','Indian'],['Other','Lain-lain','Other']]}]];
 return <section className="personal-profile" lang={language==='bm'?'ms':'en'}>
  <header className="page-header"><div><h1>{t('Profil Saya','My Profile')}</h1><p>{t('Lihat dan kemas kini maklumat peribadi anda.','View and update your personal information.')}</p></div><div className="career-language" aria-label="Language / Bahasa"><button type="button" aria-pressed={language==='bm'} onClick={()=>setLanguage('bm')}>BM</button><button type="button" aria-pressed={language==='en'} onClick={()=>setLanguage('en')}>EN</button></div></header>
  {error&&<div className="form-error" role="alert">{error}{!saved&&!loading&&<button type="button" className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Cuba Lagi','Retry')}</button>}</div>}
  {notice&&<p className="career-notice" role="status">{notice}</p>}
  {loading?<p role="status">{t('Memuatkan profil…','Loading your profile…')}</p>:form&&saved&&<div className="personal-profile-layout">
   <form className="profile-form panel" onSubmit={save} aria-busy={busy}><h2>{t('Maklumat Peribadi','Personal Information')}</h2><div className="personal-profile-fields">
    {fields.map(([key,bm,en,Icon,{options,...props}])=><label className="input-label" key={key}>{t(bm,en)}<span className="input-shell"><Icon size={19} aria-hidden="true"/>{options?<select aria-label={t(bm,en)} name={key} value={form[key]} disabled={busy} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}><option value="">{t('Pilih','Select')}</option>{form[key]&&!options.some(([value])=>value===form[key])&&<option value={form[key]}>{form[key]}</option>}{options.map(([value,bm,en])=><option key={value} value={value}>{t(bm,en)}</option>)}</select>:<input {...props} aria-label={t(bm,en)} name={key} value={form[key]} disabled={busy} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/>}</span></label>)}
   </div><label className="input-label personal-profile-bio">{t('Tentang Saya','About Me')}<textarea name="bio" value={form.bio} disabled={busy} maxLength={1000} rows={3} onChange={e=>setForm(old=>({...old,bio:e.target.value}))}/><small>{form.bio.length}/1000</small></label>
   <div className="form-actions"><button type="button" className="button outline" disabled={busy} onClick={()=>{setForm(personalProfileValues(saved));setPhoto(null);if(file.current)file.current.value='';setError('');setNotice('');}}>{t('Batal','Cancel')}</button><button type="submit" className="button" disabled={busy}><Save size={18}/>{busy?t('Menyimpan…','Saving…'):t('Simpan Perubahan','Save Changes')}</button></div></form>
   <aside className="profile-card panel" aria-label={t('Ringkasan profil','Profile summary')}>
    <div className="identity-band" aria-hidden/><div className="profile-photo">{saved.avatar?<img className="avatar" src={saved.avatar} alt={t('Gambar profil','Profile picture')}/>:<div className="avatar profile-avatar-placeholder" role="img" aria-label={t('Gambar profil belum ditambah','Profile picture not added')}><UserCircle2 size={64}/></div>}
     <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={choosePhoto}/><button type="button" className="profile-photo-button" disabled={busy} aria-label={t('Tukar gambar profil','Change profile picture')} onClick={()=>file.current?.click()}><Pencil size={17}/></button>
    </div>{photo&&<div className="profile-upload"><small>{photo.name}</small><button type="button" className="button outline" disabled={busy} onClick={upload}>{t('Muat Naik Gambar','Upload Image')}</button></div>}
    <h2>{saved.name}</h2><span className="badge green">{t('Pelajar','Student')}</span>
    <dl>{[[IdCard,t('ID Pelajar','Student ID'),saved.studentProfile?.studentId],[Mail,t('E-mel','Email'),saved.email],[Phone,t('Telefon','Phone'),saved.phone],[CalendarDays,t('Ahli Sejak','Member Since'),saved.createdAt?new Date(saved.createdAt).toLocaleDateString(language==='bm'?'ms-MY':'en-MY',{day:'numeric',month:'short',year:'numeric'}):null]].map(([Icon,label,value])=><div key={label}><dt><Icon size={17} aria-hidden="true"/>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>
   </aside>
  </div>}
 </section>;
}
