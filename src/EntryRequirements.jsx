import { useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import { useEducationLanguage } from './useEducationLanguage';
import { parseRequirementFile } from '../shared/requirementImport.js';
import './catalogue.css';
import { QUALIFICATION_ROUTES as routes } from '../shared/qualificationRoutes.js';
const levels=['CERTIFICATE','PRE_DIPLOMA','MATRICULATION','STPM','FOUNDATION','DIPLOMA','BACHELOR_DEGREE'];
const statuses=['VERIFIED','PENDING_VERIFICATION','UNVERIFIED','OUTDATED'];
const names={VERIFIED:['Disahkan','Verified'],PENDING_VERIFICATION:['Menunggu pengesahan','Pending verification'],UNVERIFIED:['Belum disahkan','Unverified'],OUTDATED:['Lapuk','Outdated'],MISSING:['Tiada rekod','Missing'],GENERAL:['Syarat am','General requirements'],PROGRAMME_SPECIFIC:['Syarat khusus program','Programme-specific'],SUBJECT_SELECTION:['Pemilihan mata pelajaran','Subject selection'],MATRICULATION:['Matrikulasi','Matriculation'],FOUNDATION:['Asasi','Foundation'],DIPLOMA:['Diploma','Diploma'],BACHELOR_DEGREE:['Sarjana muda','Bachelor degree'],STPM:['STPM / Tingkatan 6','STPM / Form 6'],OTHER:['Lain-lain','Other']};
const label=(value,t)=>names[value]?t(...names[value]):value;
const link=value=>{try{return new URL(value).protocol==='https:'?value:undefined;}catch{return undefined;}};
export { Rule as RequirementRule };
function Rule({rule:r,t, parentType=null, compact=false}){
  if(!r)return null;
  if(r.children){
    // Flatten identical conjunctions only. OR branches and AT_LEAST counts
    // remain grouped, so no alternative becomes a compulsory subject.
    const children=r.children.flatMap(child=>r.type==='ALL'&&child.type==='ALL'&&!child.label?child.children:[child]);
    // Student cards can express equal-grade subject choices as one sentence.
    // Keep the operator/count, qualification, threshold and every subject.
    if(compact&&children.length>1&&children.every(c=>c.type==='GRADE'&&c.qualification===children[0].qualification&&c.minimum===children[0].minimum)){
      const first=children[0],selection=r.type==='ALL'?t('setiap subjek berikut','each of these subjects'):r.type==='ANY'?t('salah satu subjek berikut','one of these subjects'):t(`sekurang-kurangnya ${r.count} subjek berikut`,`at least ${r.count} of these subjects`);
      return <div className="requirement-rule" data-rule-type={r.type}>{r.label&&<strong>{r.label}: </strong>}{first.qualification} · {t('gred minimum','minimum grade')} {first.minimum} {t('dalam','in')} {selection}: {children.map(c=>c.subject).join('; ')}.</div>;
    }
    const title=r.type==='ALL'?(parentType==='ANY'?t('Lengkapkan pilihan ini','Complete this option'):(compact?t('Wajib','Required'):t('Perlu memenuhi semua perkara berikut','Meet each of the following'))):r.type==='ANY'?(compact?t('Pilih satu pilihan','Choose one option'):t('Pilih salah satu pilihan berikut','Choose one of these alternatives')):t(`Penuhi sekurang-kurangnya ${r.count} perkara berikut`,`Meet at least ${r.count} of the following`);
    return <div className="requirement-rule" data-rule-type={r.type}><strong>{r.label&&`${r.label}: `}{title}</strong><ul>{children.map((child,i)=><li key={i}><Rule rule={child} t={t} parentType={r.type} compact={compact}/></li>)}</ul></div>;
  }
  return <span>{r.type==='GRADE'?`${r.qualification} · ${r.subject}: ${t('gred minimum','minimum grade')} ${r.minimum}`:
    r.type==='CREDITS'?`${r.qualification}: ${t('minimum','minimum')} ${r.count} ${t('kepujian','credits')} (${r.minimum})${r.exclude?.length?' · '+t('tidak termasuk','excluding')+': '+r.exclude.join(', '):''}`:
    r.type==='SUBJECT_COUNT'?`${r.qualification}: ${r.count} ${t('subjek minimum gred','subjects minimum grade')} ${r.minimum}${r.exclude?.length?' · '+t('tidak termasuk','excluding')+': '+r.exclude.join(', '):''}`:
    r.type==='CGPA'?`${r.qualification} · ${t('PNGK minimum','Minimum CGPA')}: ${r.minimum}`:
    r.type==='MUET'?`MUET (${r.scale}): ${r.minimum}`:r.type==='QUALIFICATION'?`${t('Kelayakan','Qualification')}: ${r.value}`:r.text}</span>;
}
export function RequirementDetails({requirement:r,t}){
  const c=r.conditions||{};
  return <section className="requirement-details"><h4>{label(r.qualificationRoute,t)} · {label(r.scope,t)} · {label(r.verificationStatus,t)}</h4>
    <p>{t('Sesi','Session')}: {r.academicSession || t('Tidak dinyatakan oleh sumber','Not stated by source')} · {t('Tarikh disahkan','Verified date')}: {r.verifiedAt?new Date(r.verifiedAt).toLocaleDateString('en-MY'):'—'}</p>
    {c.sessionBasis!=='EXPLICIT_SESSION'&&<p className="career-notice">{t('Sumber ini tidak mengesahkan penawaran untuk sesi semasa.','This source does not confirm the current offering session.')}</p>}
    {c.completeness!=='COMPLETE'&&<p>{t('Maklumat separa: semak semua syarat am dan khas dalam sumber rasmi.','Partial information: check all general and specific conditions in the official source.')}</p>}
    <Rule rule={c.rules} t={t}/>
    {!c.rules&&c.subjectGroups?.map((g,i)=><p key={i}>{g.operator}: {g.subjects.map(s=>`${s.name} ≥ ${s.minimumGrade}`).join(', ')}</p>)}
    <details><summary>{t('Teks rasmi yang direkodkan','Recorded official wording')}</summary><p style={{whiteSpace:'pre-wrap'}}>{c.officialText}</p></details>
    <p><a href={link(r.sourceUrl)} target="_blank" rel="noreferrer">{c.sourceTitle||t('Sumber rasmi','Official source')}</a>{c.sourcePages&&` · ${c.sourcePages}`}</p>
  </section>;
}
export function Preparation({value:p,t}){return p?<div className="career-notice"><strong>{t('Kelayakan masa depan belum ditentukan','Future eligibility not yet determined')}</strong><p>{t('Gred Tingkatan 3 bukan keputusan SPM. Sasaran di bawah ialah persediaan, bukan keputusan kemasukan.','Form 3 grades are not SPM results. These targets are preparation, not admission decisions.')}</p>
  {!p.programmeSpecificVerified&&<p>{t('Syarat khusus program belum disahkan.','Programme-specific requirements are not yet verified.')}</p>}
  {!!p.targets?.length&&<p>{t('Senarai ini merangkumi subjek daripada laluan alternatif. Tidak semua subjek wajib diambil; rujuk kumpulan DAN / ATAU dalam syarat rasmi di atas.','This list includes subjects from alternative routes. Not every subject is compulsory; refer to the AND / OR groups in the official requirements above.')}</p>}
  {!!p.targets?.length&&<details><summary>{t('Subjek dan sasaran persediaan','Preparation subjects and targets')}</summary><ul>{p.targets.map((s,i)=><li key={i}>{s.subject} · {s.qualification} {s.minimumGrade} · {t('Gred Tingkatan 3 disimpan','Saved Form 3 grade')}: {s.recordedForm3Grade||t('Belum direkodkan / subjek masa depan','Not recorded / future subject')}</li>)}</ul></details>}</div>:null;}
export default function EntryRequirements({admin=false}){
  const {token}=useAuth(),[language,setLanguage]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
  const [filters,setFilters]=useState({provider:'',level:'',route:'',status:'',search:'',page:1});
  const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reload,setReload]=useState(0),[busy,setBusy]=useState(false);
  const [edit,setEdit]=useState(null),[manifest,setManifest]=useState(''),[preview,setPreview]=useState(null),[history,setHistory]=useState(null);
  useEffect(()=>{let live=true;setError('');setData(null);const q=new URLSearchParams(Object.entries(filters).filter(([,v])=>v!==''));
    api(`/${admin?'admin':'student'}/entry-requirements?${q}`,{token}).then(r=>{if(live)setData(r);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[JSON.stringify(filters),reload,token,admin]);
  async function run(fn){if(busy)return;setBusy(true);setError('');setNotice('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
  function start(o,r){setEdit({o,old:r,requirement:r?JSON.parse(JSON.stringify(r)):{qualificationRoute:'SPM',scope:'PROGRAMME_SPECIFIC',verificationStatus:'PENDING_VERIFICATION',sourceUrl:o.source.url,academicSession:o.academicSession,verifiedAt:null,conditions:{officialText:'',sourceTitle:o.source.title,sourceHash:o.source.contentHash,programmeCode:o.programme.officialCode,sessionBasis:o.academicSession?'EXPLICIT_SESSION':'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL'}},rules:r?.conditions?.rules?JSON.stringify(r.conditions.rules,null,2):''});}
  const field=(key,value)=>setEdit(e=>({...e,requirement:{...e.requirement,[key]:value}}));
  const condition=(key,value)=>setEdit(e=>({...e,requirement:{...e.requirement,conditions:{...e.requirement.conditions,[key]:value}}}));
  async function save(){if(!window.confirm(t('Simpan versi syarat ini? Versi sebelumnya dikekalkan dalam sejarah.','Save this requirement version? The previous version is preserved in history.')))return;
    await run(async()=>{const {id,offeringId,version,...r}=edit.requirement;const verified=r.verificationStatus==='VERIFIED';
      if(edit.old?.verificationStatus==='VERIFIED'&&!window.confirm(t('Anda menggantikan syarat DISAHKAN. Sahkan bukti dan perubahan sebelum meneruskan.','You are replacing VERIFIED requirements. Confirm the evidence and changes before continuing.')))return;
      await api(`/admin/catalogue/offerings/${edit.o.id}/requirements`,{token,method:'PUT',body:{confirm:true,confirmReplace:edit.old?.verificationStatus==='VERIFIED',expectedVersion:edit.old?.version||null,
        requirement:{...r,verifiedAt:verified?new Date().toISOString():r.verifiedAt,conditions:{...r.conditions,rules:edit.rules.trim()?JSON.parse(edit.rules):null}}}});
      setEdit(null);setReload(n=>n+1);setNotice(t('Versi syarat disimpan.','Requirement version saved.'));});}
  return <section className="panel catalogue-module"><header className="career-header"><h2>{t('Syarat Kemasukan','Entry Requirements')}</h2><div><button onClick={()=>setLanguage('bm')} aria-pressed={language==='bm'}>BM</button><button onClick={()=>setLanguage('en')} aria-pressed={language==='en'}>EN</button></div></header>
    <p>{t('Rujukan persediaan, bukan jaminan kemasukan. STPM/Tingkatan 6 dan Matrikulasi ialah laluan prauniversiti KPM. Penawaran tanpa pengesahan sesi tidak dianggap sedang dibuka.','Preparation reference, not an admission guarantee. STPM/Form 6 and Matriculation are KPM pre-university pathways. An unverified offering session is not assumed open.')}</p>
    {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <div className="catalogue-filters"><label>{t('Cari program atau kod','Search programme or code')}<input value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value,page:1})}/></label>
      {[['provider',t('Institusi','Institution'),['UiTM','UPSI','UTHM','UTM','KPM']],['level',t('Peringkat','Level'),levels],['route',t('Laluan kelayakan','Qualification route'),routes],['status',t('Status syarat','Requirement status'),['MISSING',...statuses]]].map(([key,title,values])=><label key={key}>{title}<select value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value,page:1})}><option value="">{t('Semua','All')}</option>{values.map(v=><option key={v} value={v}>{label(v,t)}</option>)}</select></label>)}
    </div>
    {admin&&<details><summary>{t('Import JSON / CSV yang disemak','Import reviewed JSON / CSV')}</summary><p>{t('PDF mesti diekstrak dan disemak sebelum import; teks PDF bukan bukti pengesahan automatik.','PDFs must be extracted and reviewed before import; PDF text is not automatic verification.')}</p>
      <label>{t('Fail','File')}<input type="file" accept=".json,.csv" onChange={e=>{const f=e.target.files[0];if(f)run(async()=>{if(f.size>900000)throw new Error(t('Fail melebihi 900 KB.','File exceeds 900 KB.'));setManifest(JSON.stringify(parseRequirementFile(await f.text(),f.name),null,2));setPreview(null);});}}/></label>
      <label>{t('Manifest disemak','Reviewed manifest')}<textarea rows={5} value={manifest} onChange={e=>{setManifest(e.target.value);setPreview(null);}}/></label>
      <button disabled={busy||!manifest} onClick={()=>run(async()=>setPreview(await api('/admin/entry-requirements/preview',{token,method:'POST',body:JSON.parse(manifest)})))}>{t('Pratonton','Preview')}</button>
      {preview&&<><pre>{JSON.stringify(preview.counts,null,2)}</pre><ul>{preview.rows.map((r,i)=><li key={i}>{r.programmeName} · {r.requirement.qualificationRoute} · {r.action}</li>)}</ul><button disabled={busy} onClick={()=>{if(window.confirm(t('Masukkan rekod baharu sahaja? Tiada rekod lama akan diganti.','Insert only new records? No existing records will be replaced.')))run(async()=>{const result=await api('/admin/entry-requirements/import',{token,method:'POST',body:{manifest:JSON.parse(manifest),previewHash:preview.previewHash,confirmInsertOnly:true}});setNotice(`${result.inserted} ${t('rekod dimasukkan','records inserted')}`);setPreview(null);setReload(n=>n+1);});}}>{t('Sahkan import','Confirm import')}</button></>}
    </details>}
    {edit&&<div className="catalogue-editor"><h3>{edit.o.programme.name}</h3><p>{t('Sesi','Session')}: {edit.o.academicSession||t('Tidak dinyatakan','Not stated')}. {t('Sesi baharu memerlukan penawaran baharu; sejarah lama tidak ditulis ganti.','A new session requires a new offering; past sessions are not overwritten.')}</p>
      <div className="catalogue-filters">{[['qualificationRoute',t('Laluan','Route'),routes],['scope',t('Skop','Scope'),['GENERAL','PROGRAMME_SPECIFIC','SUBJECT_SELECTION']],['verificationStatus',t('Status','Status'),statuses]].map(([k,title,values])=><label key={k}>{title}<select disabled={!!edit.old&&k!=='verificationStatus'} value={edit.requirement[k]} onChange={e=>field(k,e.target.value)}>{values.map(v=><option key={v} value={v}>{label(v,t)}</option>)}</select></label>)}
        <label>{t('URL rasmi','Official URL')}<input value={edit.requirement.sourceUrl} onChange={e=>field('sourceUrl',e.target.value)}/></label>
        <label>{t('Tajuk dokumen','Document title')}<input value={edit.requirement.conditions.sourceTitle||''} onChange={e=>condition('sourceTitle',e.target.value)}/></label>
        <label>{t('SHA-256 fail/sumber','File/source SHA-256')}<input value={edit.requirement.conditions.sourceHash||''} onChange={e=>condition('sourceHash',e.target.value)}/></label>
        <label>{t('Halaman','Pages')}<input value={edit.requirement.conditions.sourcePages||''} onChange={e=>condition('sourcePages',e.target.value||null)}/></label>
      </div>
      <label>{t('Teks rasmi','Official wording')}<textarea rows={5} value={edit.requirement.conditions.officialText} onChange={e=>condition('officialText',e.target.value)}/></label>
      <details><summary>{t('Struktur syarat lanjutan (pilihan untuk rujukan baharu)','Advanced requirement structure (optional for new references)')}</summary><p>{t('Teks syarat boleh disimpan tanpa JSON. Jangan ubah struktur sedia ada melainkan syarat asal turut berubah.','Requirement text can be saved without JSON. Keep existing structures unless the original conditions change.')}</p><label>{t('Peraturan berstruktur','Structured rules')}<textarea rows={12} value={edit.rules} onChange={e=>setEdit({...edit,rules:e.target.value})}/></label></details>
      <button disabled={busy} onClick={save}>{t('Simpan versi','Save version')}</button><button onClick={()=>setEdit(null)}>{t('Batal','Cancel')}</button>
    </div>}
    {history&&<details open><summary>{t('Sejarah versi','Version history')}</summary>{history.map(log=><div key={log.id}><p>{new Date(log.createdAt).toLocaleString('en-MY')} · {log.actor}</p><pre>{JSON.stringify(log.summary,null,2)}</pre></div>)}<button onClick={()=>setHistory(null)}>{t('Tutup','Close')}</button></details>}
    {!data?<p role="status">{error?t('Tidak dapat memuatkan data.','Unable to load data.'):t('Memuatkan…','Loading…')}</p>:<><p>{data.total} {t('penawaran','offerings')}</p>{!data.total&&<p>{t('Tiada rekod sepadan.','No matching records.')}</p>}{data.offerings.map(o=><article key={o.id} className="catalogue-card"><h3>{o.programme.name}</h3><p>{o.programme.provider?.name} · {label(o.programme.level,t)} · {o.programme.officialCode||t('Kod rasmi belum tersedia','Official code unavailable')}</p>
      {!o.requirements.length&&<p>{t('Syarat belum disahkan. Semak sumber rasmi; jangan anggap tiada syarat.','Requirements not verified. Consult the official source; do not assume there are no requirements.')}</p>}
      {o.requirements.map(r=><div key={r.id}><RequirementDetails requirement={r} t={t}/>{admin&&<button onClick={()=>start(o,r)}>{t('Edit / semak versi','Edit / review version')}</button>}</div>)}
      {!admin&&<Preparation value={o.preparation} t={t}/>}
      {admin&&<div className="career-actions"><button onClick={()=>start(o)}>{t('Tambah syarat','Add requirements')}</button><button disabled={busy} onClick={()=>run(async()=>setHistory((await api(`/admin/entry-requirements/${o.id}/history`,{token})).history))}>{t('Sejarah versi','Version history')}</button></div>}
    </article>)}<div className="career-actions"><button disabled={data.page<=1} onClick={()=>setFilters({...filters,page:filters.page-1})}>{t('Sebelum','Previous')}</button><span>{data.page}/{data.pages||1}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters({...filters,page:filters.page+1})}>{t('Seterusnya','Next')}</button></div></>}
  </section>;
}
