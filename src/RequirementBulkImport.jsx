import {useState} from 'react';
import {parseRequirementFile} from '../shared/requirementImport';
import {api} from './api';
export default function RequirementBulkImport({token,t,onSaved}){
 const [manifest,setManifest]=useState(''),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(fn){if(busy)return;setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <details className="requirement-advanced"><summary>{t('Lanjutan: import pukal JSON / CSV','Advanced: JSON / CSV bulk import')}</summary><p>{t('Pilihan untuk data yang telah disemak. Import hanya rekod baharu; rekod lama tidak diganti.','Optional reviewed-data workflow. Import inserts new records only; existing records are not replaced.')}</p>{error&&<p role="alert" className="form-error">{error}</p>}
 <label>{t('Fail JSON / CSV','JSON / CSV file')}<input type="file" accept=".json,.csv" disabled={busy} onChange={e=>{const file=e.target.files[0];if(file)run(async()=>{if(file.size>900000)throw Error('Maximum file size: 900 KB');setManifest(JSON.stringify(parseRequirementFile(await file.text(),file.name),null,2));setPreview(null);});}}/></label>
 <label>{t('Manifest disemak','Reviewed manifest')}<textarea rows={6} value={manifest} disabled={busy} onChange={e=>{setManifest(e.target.value);setPreview(null);}}/></label>
 <button type="button" className="button outline" disabled={busy||!manifest} onClick={()=>run(async()=>setPreview(await api('/admin/entry-requirements/preview',{token,method:'POST',body:JSON.parse(manifest)})))}>{t('Pratonton import','Preview import')}</button>
 {preview&&<><pre>{JSON.stringify(preview.counts,null,2)}</pre><ul>{preview.rows.map((r,i)=><li key={i}>{r.programmeName} · {r.requirement.qualificationRoute} · {r.action}</li>)}</ul><button className="button" disabled={busy} onClick={()=>{if(window.confirm(t('Masukkan rekod baharu sahaja?','Insert new records only?')))run(async()=>{const result=await api('/admin/entry-requirements/import',{token,method:'POST',body:{manifest:JSON.parse(manifest),previewHash:preview.previewHash,confirmInsertOnly:true}});setPreview(null);onSaved(`${result.inserted} ${t('rekod dimasukkan','records inserted')}`);});}}>{t('Sahkan import','Confirm import')}</button></>}
 </details>;
}
