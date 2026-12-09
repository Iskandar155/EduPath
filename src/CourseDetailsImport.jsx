import {useState} from 'react';
import {api} from './api';
import {useAuth} from './auth';
import {parseCourseFile} from '../shared/courseImport';
export default function CourseDetailsImport({t,onSaved}) {
  const {token}=useAuth(),[text,setText]=useState(''),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  async function run(action){if(busy)return;setBusy(true);setError('');setNotice('');try{await action();}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <details><summary>{t('Import butiran kursus (JSON / CSV)','Import course details (JSON / CSV)')}</summary>
    <p>{t('Eksport Excel sebagai CSV UTF-8. Semak maklumat PDF dan bina manifest terlebih dahulu; PDF tidak diimport secara automatik. Setiap perubahan memerlukan bukti rasmi dan kelulusan pratonton.','Export Excel as CSV UTF-8. Review PDF information and prepare a manifest first; PDFs are not imported automatically. Each change requires official evidence and preview approval.')}</p>
    <p>{t('Lajur CSV','CSV columns')}: <code>offeringId,provider,programmeName,facts,provenance</code>. {t('facts dan provenance ialah sel JSON. Contoh: prisma/data/course-details-reviewed.json.','facts and provenance are JSON cells. Example: prisma/data/course-details-reviewed.json.')}</p>
    <label>{t('Fail yang disemak','Reviewed file')}<input type="file" accept=".json,.csv" disabled={busy} onChange={e=>{const file=e.target.files[0];setPreview(null);if(file)run(async()=>{if(file.size>900000)throw new Error(t('Had fail 900 KB.','File limit: 900 KB.'));setText(JSON.stringify(parseCourseFile(await file.text(),file.name),null,2));});}}/></label>
    <label>{t('Manifest JSON','JSON manifest')}<textarea rows={8} disabled={busy} value={text} onChange={e=>{setText(e.target.value);setPreview(null);}}/></label>
    {error&&<p role="alert" className="form-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <button className="button outline" disabled={busy||!text} onClick={()=>run(async()=>setPreview(await api('/admin/course-details/preview',{token,method:'POST',body:JSON.parse(text)})))}>{t('Pratonton perubahan','Preview changes')}</button>
    {preview&&<><pre>{JSON.stringify({counts:preview.counts,rows:preview.rows.map(r=>({offeringId:r.offeringId,programmeName:r.programmeName,action:r.action,changes:r.changes}))},null,2)}</pre>
      <button className="button primary" disabled={busy||!preview.counts.UPDATE_REQUIRES_APPROVAL||!!preview.counts.DUPLICATE_IN_FILE} onClick={()=>{if(window.confirm(t('Luluskan semua perubahan yang dipratonton?','Approve all previewed changes?')))run(async()=>{const r=await api('/admin/course-details/apply',{token,method:'POST',body:{manifest:JSON.parse(text),previewHash:preview.previewHash,confirmUpdates:true}});setNotice(`${r.updated} ${t('penawaran dikemas kini','offerings updated')}`);setPreview(null);onSaved();});}}>{t('Sahkan kemas kini','Confirm updates')}</button></>}
  </details>;
}
