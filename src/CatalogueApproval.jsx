import {useState} from 'react';
import {api} from './api';
import {useAuth} from './auth';
export default function CatalogueApproval({offerings,t,onSaved}) {
  const {token}=useAuth(),[ids,setIds]=useState([]),[preview,setPreview]=useState(null),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const eligible=offerings.filter(o=>o.approvalValidation?.eligible&&o.approvalStatus!=='APPROVED');
  async function run(action){setBusy(true);setError('');try{await action();}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <details className="catalogue-editor"><summary>{t('Kelulusan paparan program','Programme display approval')}</summary>
    <p>{t('Kelulusan membenarkan paparan dalam EduPath, bukan kelayakan masuk. Semak sumber rasmi setiap rekod; maklumat tidak lengkap kekal ditandakan.','Approval permits EduPath display, not admission. Review each official source; incomplete facts remain labelled.')}</p>
    <button className="button outline" disabled={busy||!eligible.length} onClick={()=>{setIds(eligible.map(o=>o.id));setPreview(null);}}>{t('Pilih rekod yang layak pada halaman ini','Select eligible records on this page')}</button>
    {offerings.map(o=><label key={o.id} className="approval-choice"><input type="checkbox" disabled={busy||!o.approvalValidation?.eligible||o.approvalStatus==='APPROVED'} checked={ids.includes(o.id)} onChange={e=>{setIds(s=>e.target.checked?[...s,o.id]:s.filter(id=>id!==o.id));setPreview(null);}}/>
      <span>{o.programme.officialCode||'#'+o.id} · {o.programme.name} · {o.approvalStatus}<small>{o.approvalValidation?.reasons.join(' ')}</small></span></label>)}
    {error&&<p role="alert" className="form-error">{error}</p>}
    <button className="button outline" disabled={busy||!ids.length} onClick={()=>run(async()=>{setReviewed(false);setPreview(await api('/admin/catalogue/approval/preview',{token,method:'POST',body:{ids}}));})}>{t('Semak ringkasan kelulusan','Preview approval summary')} ({ids.length})</button>
    {preview&&<section className="catalogue-editor" role="region" aria-label={t('Pengesahan kelulusan','Approval confirmation')}>
      <h3>{t('Sahkan kelulusan','Confirm approval')}</h3><p>{preview.eligible} {t('layak','eligible')} · {preview.blocked} {t('disekat','blocked')} · {preview.alreadyApproved} {t('sudah diluluskan','already approved')}</p>
      <ul>{preview.rows.map(r=><li key={r.id}>{r.name} · {r.academicSession||'—'} · <a href={r.sourceUrl} target="_blank" rel="noreferrer">{t('Sumber rasmi','Official source')}</a><p>{r.reasons.join(' ')}</p><small>{t('Belum lengkap','Incomplete')}: {r.missing.join(', ')||'—'}</small></li>)}</ul>
      <label className="approval-choice"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/><span>{t('Saya telah menyemak setiap sumber rasmi dan penawaran sesi. Saya faham prasyarat yang belum disahkan tidak membuktikan kelayakan.','I reviewed every official source and session offering. I understand unverified prerequisites do not establish eligibility.')}</span></label>
      <div className="career-actions"><button className="button primary" disabled={busy||!reviewed||preview.blocked>0||!preview.eligible} onClick={()=>run(async()=>{await api('/admin/catalogue/approval/apply',{token,method:'POST',body:{selection:{ids},previewHash:preview.previewHash,confirmReviewedOfficialSources:true}});setPreview(null);setIds([]);onSaved();})}>{t('Sahkan dan luluskan','Confirm and approve')}</button><button className="button outline" disabled={busy} onClick={()=>setPreview(null)}>{t('Batal','Cancel')}</button></div>
    </section>}
  </details>;
}
