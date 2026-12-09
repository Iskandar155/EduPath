import {useEffect,useState} from 'react';
import {programmeLevels} from './adminPresentation';
import {api} from './api';
import {useAuth} from './auth';
export default function ReferenceProgrammeEditor({offering,t,onClose,onSaved}){
  const {token}=useAuth(),[form,setForm]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{let live=true;
    if(!offering){setForm({confirm:true,universityCode:'UiTM',name:'',officialCode:'',level:'FOUNDATION',fieldOfStudy:'',campus:'',duration:'',hidden:false});return;}
    api('/admin/course-details/'+offering.id,{token}).then(r=>{if(live)setForm({confirm:true,version:r.version,universityCode:r.offering.programme.university.universityCode,name:r.offering.programme.name,officialCode:r.offering.programme.officialCode||'',level:r.offering.programme.level,fieldOfStudy:r.offering.programme.fieldOfStudy,campus:r.currentFacts.campus||'',duration:r.currentFacts.duration||'',hidden:r.offering.programme.status!=='ACTIVE'});}).catch(e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[offering?.id,token]);
  async function save(e){e.preventDefault();if(busy)return;
    if(!window.confirm(form.hidden?t('Simpan dan sembunyikan program ini? Sejarah pelajar dikekalkan.','Save and hide this programme? Student history is preserved.'):t('Simpan maklumat rujukan ini?','Save this reference information?')))return;
    setBusy(true);setError('');try{await api('/admin/reference-programmes'+(offering?'/'+offering.id:''),{token,method:offering?'PUT':'POST',body:form});onSaved();}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <section className="catalogue-editor"><h3>{offering?t('Edit program','Edit programme'):t('Tambah program','Add programme')}</h3>{error&&<p role="alert" className="form-error">{error}</p>}
    {!form?<p>{t('Memuatkan…','Loading…')}</p>:<form onSubmit={save}><div className="catalogue-filters">
      <label>{t('Universiti','University')}<select aria-label={t('Universiti','University')} disabled={!!offering} value={form.universityCode} onChange={e=>setForm({...form,universityCode:e.target.value})}>{['UiTM','UPSI','UTHM','UTM'].map(v=><option key={v}>{v}</option>)}</select></label>
      {[['name',t('Nama program','Programme name'),300],['officialCode',t('Kod program (jika ada)','Programme code (if available)'),80],['fieldOfStudy',t('Bidang pengajian','Field of study'),100],['campus',t('Kampus','Campus'),200],['duration',t('Tempoh','Duration'),100]].map(([key,label,max])=><label key={key}>{label}<input required={['name','fieldOfStudy'].includes(key)} maxLength={max} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
      <label>{t('Peringkat','Level')}<select value={form.level} onChange={e=>setForm({...form,level:e.target.value})}>{[...new Set([...programmeLevels,...(offering?[form.level]:[])])].map(v=><option key={v}>{v}</option>)}</select></label>
    </div><label className="reference-visibility"><input type="checkbox" checked={form.hidden} onChange={e=>setForm({...form,hidden:e.target.checked})}/>{t('Sembunyikan / arkib program','Hide / archive programme')}</label><p>{t('Isi maklumat yang diketahui sahaja. Syarat boleh ditambah melalui tab Syarat Kemasukan selepas menyimpan.','Enter only known information. Add requirements in the Entry Requirements tab after saving.')}</p><button className="button primary" disabled={busy}>{t('Simpan','Save')}</button></form>}
    <button className="button outline" onClick={onClose}>{t('Tutup','Close')}</button>
  </section>;
}
