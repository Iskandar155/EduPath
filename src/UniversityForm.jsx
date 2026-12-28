import {useState} from 'react';
import {NavLink} from 'react-router-dom';
import {X,Plus} from 'lucide-react';
import {ArrowLeft,ArrowRight,Landmark,BookOpen,Save,Settings,Image} from 'lucide-react';
import {universityAsset} from './universityAssets';
import {useEducationLanguage} from './useEducationLanguage';
import {api} from './api';
import {careerKey,universityFormValues,universityPayload} from '../shared/universityForm.js';
import './universityForm.css';

export default function UniversityForm({item,token,used=[],onClose,onSaved}){
 const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en,view=!!item.view;
 const [form,setForm]=useState(()=>universityFormValues(item));
 const [careers,setCareers]=useState(()=>Array.isArray(item.careerOpportunities)?[...item.careerOpportunities]:[]);
 const [draft,setDraft]=useState(''),[error,setError]=useState(''),[tagError,setTagError]=useState(''),[saving,setSaving]=useState(false);
 const [general,tab]=useState(!!item.general);
 const editable=Array.isArray(item.entryRequirements)||item.entryRequirements==null;
 const [lines,setLines]=useState(()=>editable?item.entryRequirements||[]:[]);
 const changed=editable&&JSON.stringify(lines)!==JSON.stringify(item.entryRequirements||[]);
 const codes=['UiTM','UTM','UTHM','UPSI'].filter(c=>!used.includes(c)||item.universityCode===c);
 const full=!item.id&&!codes.length,asset=universityAsset(form.universityCode);
 const info=t('Maklumat Universiti','University Information'),requirements=t('Syarat Kemasukan Am','General Admission Requirements');
 const close=()=>{if(!saving)onClose();};
 function addCareer(){
  const value=draft.trim().replace(/\s+/g,' ');if(!value)return careers;
  if(value.length>200||careers.length>=100){setTagError(t('Maksimum 200 aksara setiap kerjaya dan 100 kerjaya.','Maximum 200 characters per career and 100 careers.'));return null;}
  if(careers.some(c=>careerKey(c)===careerKey(value))){setTagError(t('Kerjaya ini sudah ditambah.','This career has already been added.'));return null;}
  const next=[...careers,value];setCareers(next);setDraft('');setTagError('');return next;
 }
 async function submit(e){e.preventDefault();if(view||saving||full)return;if(changed&&lines.some(line=>!line.trim())){tab(true);setError(t('Lengkapkan setiap syarat.','Complete each requirement.'));return;}const next=addCareer();if(!next)return;setSaving(true);setError('');
  try{await api('/admin/universities'+(item.id?'/'+item.id:''),{token,method:item.id?'PUT':'POST',body:{...universityPayload(form,next),...(changed?{entryRequirements:lines}:{})}});onSaved(t('Maklumat universiti disimpan.','University information saved.'));}
  catch(e){setError(e.message);}finally{setSaving(false);}
 }
 function field(key,bm,en,{required=false,maxLength,type='text',wide=false}={}){
  const label=t(bm,en),props={name:key,'aria-label':label,value:form[key],required,maxLength,onChange:e=>setForm(old=>({...old,[key]:e.target.value})),disabled:saving||full||(key==='universityCode'&&!!item.id)};
  return <label className={'input-label'+(wide?' university-wide':'')} key={key}>{label}{view?<span className="view-value">{key==='status'?t(form[key]==='ACTIVE'?'Aktif':'Tidak aktif',form[key]==='ACTIVE'?'Active':'Inactive'):form[key]||'—'}</span>:key==='status'?<select {...props}><option value="ACTIVE">{t('Aktif','Active')}</option><option value="INACTIVE">{t('Tidak aktif','Inactive')}</option></select>:key==='universityCode'?<select {...props}><option value="">{t('Pilih universiti','Select university')}</option>{codes.map(code=><option key={code}>{code}</option>)}</select>:type==='textarea'?<textarea {...props} rows={3}/>:<input {...props} type={type}/>}</label>;
 }
 return <>
  <button className="eppr-back" disabled={saving} onClick={close}><ArrowLeft/>{t('Kembali ke Universiti','Back to Universities')}</button>
  <nav className="eppr-tabs">
   <button aria-pressed={!general} onClick={()=>tab(false)}><Landmark/>{info}</button>
   <button aria-pressed={general} onClick={()=>tab(true)}><BookOpen/>{requirements}</button>
  </nav>
  <section className="eps-register eppr-sheet">
   <form onInvalidCapture={()=>tab(false)} onSubmit={submit} aria-busy={saving}>
    {error&&<p role="alert">{error}</p>}
    {full&&<p role="status">{t('Semua kod universiti yang dibenarkan telah digunakan. Tiada kod tersedia untuk rekod baharu.','All four supported university codes are in use. No code is available for a new record.')}</p>}
    <div className="eppr-light uni-info" hidden={general}>
     <div><h2><Settings/>{info}</h2>
      <div className="eppr-fields">
       {field('name','Nama Universiti','University Name',{required:true,maxLength:150})}
       {field('universityCode','Singkatan','Abbreviation',{required:true})}
       {field('location','Kampus Utama','Main Campus',{maxLength:100})}
       {field('state','Negeri','State',{required:true,maxLength:80})}
       {field('website','Laman Web','Website',{required:true,type:'url',maxLength:255})}
       {field('about','Penerangan','Description',{type:'textarea',maxLength:10000})}
      </div>
      <details className="uni-more" onInvalidCapture={e=>e.currentTarget.open=true}>
       <summary>{t('Butiran lain dan status','More details and status')} · {form.status==='ACTIVE'?t('Aktif','Active'):t('Tidak aktif','Inactive')}</summary>
       <div className="eppr-fields">
        {field('type','Jenis Universiti','University Type',{required:true,maxLength:50})}
        {field('established','Tahun Ditubuhkan','Year Established',{maxLength:10})}
        {field('status','Status Universiti','University Status')}
       </div>
       <div className="university-wide university-careers"><label className="input-label" htmlFor={view?undefined:'university-career'}>{t('Peluang Kerjaya','Career Opportunities')}</label>
      <ul aria-label={t('Kerjaya ditambah','Added careers')} className="university-career-tags">{careers.map((career,index)=><li key={index}><span>{career}</span>{!view&&<button type="button" disabled={saving} aria-label={t('Buang ','Remove ')+career} onClick={()=>{setCareers(old=>old.filter((_,i)=>i!==index));setTagError('');}}><X size={14}/></button>}</li>)}</ul>
      {!view&&!full?<><div className="university-career-entry"><input id="university-career" value={draft} disabled={saving} maxLength={200} aria-describedby="university-career-hint" onChange={e=>{setDraft(e.target.value);setTagError('');}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();addCareer();}}} placeholder={t('Taip nama kerjaya','Type a career name')}/><button type="button" className="button outline" onClick={addCareer} disabled={saving}><Plus size={16}/>{t('Tambah','Add')}</button></div><small id="university-career-hint">{t('Tekan Enter atau Tambah untuk menambah tag.','Press Enter or Add to create a tag.')}</small>{tagError&&<p className="form-error" role="alert">{tagError}</p>}</>:!careers.length&&<span className="view-value">—</span>}
     </div>
      </details>
     </div>
     <aside>{[['logo',t('Logo Universiti','University Logo')],['campus',t('Imej Kampus','Campus Image')]].map(([key,title])=>
      <section key={key}><h3><Image/>{title}</h3>{asset?<><img alt={title} src={asset[key]}/><a href={asset[key]} target="_blank" rel="noreferrer">{t('Lihat imej','View image')}</a></>:t('Tiada imej','No image')}</section>)}</aside>
    </div>
    {general&&<div className="eppr-light uni-general">
     <strong>{form.universityCode} · {form.name}</strong>
     <h2><BookOpen/>{requirements}</h2>
     <p>{t('Rujukan umum tanpa pengesahan laluan. Syarat program dan kampus diurus secara berasingan.','General reference only, not verified by route. Manage programme and campus conditions separately.')}</p>
     {!editable?t('Rekod berstruktur dikekalkan.','Structured records preserved.'):<>
      <div className="req-line"><b>No.</b><b>{t('Butiran syarat','Requirement details')}</b></div>
      {!lines.length&&<p>{t('Tiada syarat am direkodkan.','No general requirements recorded.')}</p>}
      {lines.map((line,i)=><div className="req-line" key={i}><b>{i+1}</b>
       {view?<span>{line}</span>:<><textarea rows={1} maxLength={200} aria-label={requirements+' '+(i+1)} value={line} disabled={saving} onChange={e=>setLines(lines.map((l,j)=>i===j?e.target.value:l))}/>
        <button type="button" disabled={saving} aria-label={t('Buang','Remove')+' '+(i+1)} onClick={()=>{if(window.confirm(t('Buang syarat ini daripada borang?','Remove this requirement from the form?')))setLines(lines.filter((_,j)=>i!==j))}}><X/></button></>}
      </div>)}
      {!view&&<button className="eps-primary" type="button" disabled={saving||full||lines.length>=100} onClick={()=>setLines([...lines,''])}><Plus/>{t('Tambah Syarat','Add Requirement')}</button>}
     </>}
     {item.id&&<NavLink to={'/admin/entry-requirements?provider='+item.universityCode}>{t('Urus Syarat Kemasukan Program','Manage Programme Entry Requirements')}</NavLink>}
    </div>}
    <footer>
     <button type="button" disabled={saving} onClick={close}>{view?t('Tutup','Close'):t('Batal','Cancel')}</button>
     {!view&&<button className="eps-primary" type="submit" disabled={saving||full}><Save/>{saving?t('Menyimpan…','Saving…'):t('Simpan Perubahan','Save Changes')}</button>}
     <button type="button" onClick={()=>tab(!general)}>{general?info:t('Seterusnya: Syarat Am','Next: General Requirements')}<ArrowRight/></button>
    </footer>
   </form>
  </section>
 </>;
}
