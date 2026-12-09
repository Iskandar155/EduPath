import {useState} from 'react';
import {NavLink} from 'react-router-dom';
import {X,Plus} from 'lucide-react';
import AccessibleDialog from './AccessibleDialog';
import {useEducationLanguage} from './useEducationLanguage';
import {api} from './api';
import {careerKey,universityFormValues,universityPayload} from '../shared/universityForm.js';
import './universityForm.css';

export default function UniversityForm({item,token,onClose,onSaved}){
 const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en,view=!!item.view;
 const [form,setForm]=useState(()=>universityFormValues(item));
 const [careers,setCareers]=useState(()=>Array.isArray(item.careerOpportunities)?[...item.careerOpportunities]:[]);
 const [draft,setDraft]=useState(''),[error,setError]=useState(''),[tagError,setTagError]=useState(''),[saving,setSaving]=useState(false);
 const close=()=>{if(!saving)onClose();};
 function addCareer(){
  const value=draft.trim().replace(/\s+/g,' ');if(!value)return careers;
  if(value.length>200||careers.length>=100){setTagError(t('Maksimum 200 aksara setiap kerjaya dan 100 kerjaya.','Maximum 200 characters per career and 100 careers.'));return null;}
  if(careers.some(c=>careerKey(c)===careerKey(value))){setTagError(t('Kerjaya ini sudah ditambah.','This career has already been added.'));return null;}
  const next=[...careers,value];setCareers(next);setDraft('');setTagError('');return next;
 }
 async function submit(e){e.preventDefault();if(view||saving)return;const next=addCareer();if(!next)return;setSaving(true);setError('');
  try{await api('/admin/universities'+(item.id?'/'+item.id:''),{token,method:item.id?'PUT':'POST',body:universityPayload(form,next)});onSaved(t('Maklumat universiti disimpan.','University information saved.'));}
  catch(e){setError(e.message);}finally{setSaving(false);}
 }
 function field(key,bm,en,{required=false,maxLength,type='text',wide=false}={}){
  const label=t(bm,en),props={name:key,'aria-label':label,value:form[key],required,maxLength,onChange:e=>setForm(old=>({...old,[key]:e.target.value})),disabled:saving};
  return <label className={'input-label'+(wide?' university-wide':'')} key={key}>{label}{view?<span className="view-value">{key==='status'?t(form[key]==='ACTIVE'?'Aktif':'Tidak aktif',form[key]==='ACTIVE'?'Active':'Inactive'):form[key]||'—'}</span>:key==='status'?<select {...props}><option value="ACTIVE">{t('Aktif','Active')}</option><option value="INACTIVE">{t('Tidak aktif','Inactive')}</option></select>:key==='universityCode'?<select {...props}><option value="">{t('Pilih universiti','Select university')}</option>{['UiTM','UTM','UTHM','UPSI'].map(code=><option key={code}>{code}</option>)}</select>:type==='textarea'?<textarea {...props} rows={3}/>:<input {...props} type={type}/>}</label>;
 }
 return <AccessibleDialog className="university-form-dialog" title={view?t('Butiran Universiti','University Details'):item.id?t('Edit Universiti','Edit University'):t('Tambah Universiti Baharu','Add New University')} closeLabel={t('Tutup','Close')} onClose={close}>
  <form onSubmit={submit} className="university-form" aria-busy={saving}>
   <div className="university-form-body">
    {error&&<p className="form-error" role="alert">{error}</p>}
    <fieldset><legend>{t('Maklumat Asas','Basic Information')}</legend><div className="university-form-grid">
     {field('universityCode','Kod Universiti','University Code',{required:true})}
     {field('name','Nama Universiti','University Name',{required:true,maxLength:150})}
     {field('type','Jenis Universiti','University Type',{required:true,maxLength:50})}
     {field('established','Tahun Ditubuhkan','Year Established',{maxLength:10})}
    </div></fieldset>
    <fieldset><legend>{t('Lokasi & Laman Web','Location & Website')}</legend><div className="university-form-grid">
     {field('state','Negeri','State',{required:true,maxLength:80})}
     {field('location','Lokasi','Location',{maxLength:100})}
     {field('website','Laman Web Rasmi','Official Website',{required:true,type:'url',maxLength:255,wide:true})}
    </div></fieldset>
    <fieldset><legend>{t('Maklumat Tambahan','Additional Information')}</legend><div className="university-form-grid">
     {field('about','Tentang Universiti','About University',{type:'textarea',maxLength:10000,wide:true})}
     <div className="university-wide university-careers"><label className="input-label" htmlFor={view?undefined:'university-career'}>{t('Peluang Kerjaya','Career Opportunities')}</label>
      <ul aria-label={t('Kerjaya ditambah','Added careers')} className="university-career-tags">{careers.map((career,index)=><li key={index}><span>{career}</span>{!view&&<button type="button" disabled={saving} aria-label={t('Buang ','Remove ')+career} onClick={()=>{setCareers(old=>old.filter((_,i)=>i!==index));setTagError('');}}><X size={14}/></button>}</li>)}</ul>
      {!view?<><div className="university-career-entry"><input id="university-career" value={draft} disabled={saving} maxLength={200} aria-describedby="university-career-hint" onChange={e=>{setDraft(e.target.value);setTagError('');}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();addCareer();}}} placeholder={t('Taip nama kerjaya','Type a career name')}/><button type="button" className="button outline" onClick={addCareer} disabled={saving}><Plus size={16}/>{t('Tambah','Add')}</button></div><small id="university-career-hint">{t('Tekan Enter atau Tambah untuk menambah tag.','Press Enter or Add to create a tag.')}</small>{tagError&&<p className="form-error" role="alert">{tagError}</p>}</>:!careers.length&&<span className="view-value">—</span>}
     </div>
    </div></fieldset>
    <fieldset><legend>{t('Status','Status')}</legend>{field('status','Status Universiti','University Status')}</fieldset>
    <p className="university-requirements-link">{t('Syarat kemasukan diurus mengikut program.','Entry requirements are managed by programme.')} <NavLink to="/admin/entry-requirements">{t('Urus Syarat Kemasukan Program','Manage Programme Entry Requirements')}</NavLink></p>
   </div>
   <footer className="university-form-footer"><button type="button" className="button outline" disabled={saving} onClick={close}>{view?t('Tutup','Close'):t('Batal','Cancel')}</button>{!view&&<button className="button" type="submit" disabled={saving}>{saving?t('Menyimpan…','Saving…'):t('Simpan Perubahan','Save Changes')}</button>}</footer>
  </form>
 </AccessibleDialog>;
}
