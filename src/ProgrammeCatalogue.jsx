import { useEffect, useState } from 'react';
import {NavLink,useSearchParams} from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { useEducationLanguage } from './useEducationLanguage';
import './catalogue.css';
import EntryRequirements, { RequirementDetails, Preparation } from './EntryRequirements';
import AdminRequirementManager from './AdminRequirementManager';
import CourseInformationEditor from './CourseInformationEditor';
import CourseDetailsImport from './CourseDetailsImport';
import ReferenceProgrammeEditor from './ReferenceProgrammeEditor';
import {ACTIVE_STUDENT_FIELDS,STUDENT_FIELDS} from '../shared/studentScope.js';
const levels = ['CERTIFICATE','PRE_DIPLOMA','FOUNDATION','MATRICULATION','STPM','DIPLOMA','BACHELOR_DEGREE'];
const categories = ['TECHNOLOGY','HEALTH_SCIENCE','ENGINEERING','BUSINESS','CREATIVE','EDUCATION_SOCIAL'];
const states = ['VERIFIED','PENDING_VERIFICATION','INACTIVE','UNKNOWN'];
const officialLink = value => { try { return new URL(value).protocol === 'https:' ? value : undefined; } catch { return undefined; } };

export function OfferingCard({ offering: o, t = (bm,en) => en }) {
  const p = o.programme;
  const facts=p.catalogueMetadata?.offeringDetails?.[o.identityKey]||{};
  const campus=facts.campus?facts.campus.value:o.campus,duration=facts.duration?facts.duration.value:p.duration;
  const identityEvidence = p.catalogueMetadata?.officialIdentityEvidence;
  return <article className="career-programme catalogue-card">
    {p.status!=='ACTIVE'&&<p className="career-notice">{t('Program disembunyikan / diarkibkan','Programme hidden / archived')}</p>}
    {o.completeness&&<div className="career-notice" data-catalogue-visibility={o.completeness.visibility}>
      <strong>{o.completeness.visibility}</strong>
      <ul>{['name','university','campus','duration','requirements'].map(field=><li key={field}>{o.completeness.missing.includes(field)?'✗':'✓'} {field}</li>)}</ul>
      <p>{t('Paparan pelajar memerlukan maklumat lengkap dan pemetaan bidang yang disokong; rekod tersembunyi atau diarkibkan tidak dipaparkan.','Student display requires complete information and a reviewed mapping to a supported field; hidden or archived records remain excluded.')}</p>
    </div>}
    <h3>{p.nameBm || p.name}</h3>{p.nameEn && p.nameEn !== p.name && <p>{p.nameEn}</p>}
    <p>{p.provider?.name || p.university?.name} · {p.level} {p.officialCode && <>· {p.officialCode}</>}</p>
    <dl className="catalogue-facts">
      {[[t('Fakulti','Faculty'),p.faculty],[t('Sesi','Session'),o.academicSession],[t('Kampus','Campus'),campus],
        [t('Mod','Mode'),o.studyMode],[t('Tempoh','Duration'),duration],[t('Unit','Unit'),o.managingUnit],
        [t('Permohonan','Application'),o.applicationStatus],[t('Pengesahan penawaran','Offering verification'),o.verificationStatus]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v || t('Belum diterbitkan/disahkan','Not published/verified')}</dd></div>)}
    </dl>
    <p>{t('Kategori asal','Original categories')}: {(p.categories || []).join(', ') || t('Menunggu semakan','Awaiting review')}</p><p>{t('Skop pelajar','Student scope')}: {o.scopeField&&STUDENT_FIELDS[o.scopeField]?t(STUDENT_FIELDS[o.scopeField].bm,STUDENT_FIELDS[o.scopeField].en):t('Di luar skop / pemetaan belum disahkan','Outside scope / mapping unconfirmed')}</p>
    <a href={officialLink(o.source?.url)} target="_blank" rel="noreferrer">{t('Sumber rasmi','Official source')}</a>
    {officialLink(identityEvidence?.url) && <p><a href={officialLink(identityEvidence.url)} target="_blank" rel="noreferrer">{t('Sumber nama dan kod rasmi','Official name and code source')}</a> · {t('Disahkan','Verified')}: {identityEvidence.verifiedAt ? new Date(identityEvidence.verifiedAt).toLocaleDateString('en-MY') : '—'}</p>}
    <p>{t('Sumber diambil','Source retrieved')}: {o.source?.retrievedAt ? new Date(o.source.retrievedAt).toLocaleDateString('en-MY') : '—'} · {t('Penawaran disahkan','Offering verified')}: {o.verifiedAt ? new Date(o.verifiedAt).toLocaleDateString('en-MY') : '—'}</p>
    <details><summary>{t('Prasyarat dan langkah seterusnya','Prerequisites and next steps')}</summary>
      <p>{t('Panduan masa depan sahaja. Gred Tingkatan 3 tidak mengesahkan kelayakan kemasukan.', 'Future planning only. Form 3 grades do not establish admission eligibility.')}</p>
      {!o.requirements?.length && <p>{t('Prasyarat khusus belum disahkan. Semak sumber rasmi sebelum memohon.', 'Programme-specific prerequisites are not verified. Check the official source before applying.')}</p>}
      {o.requirements?.map((r,i)=><RequirementDetails key={r.id||i} requirement={r} t={t}/>)}
      <Preparation value={o.preparation} t={t}/>
      {!o.nextSteps?.length && <p>{t('Tiada hubungan program seterusnya yang disahkan; bukan bermaksud tiada laluan tersedia.', 'No verified programme-to-programme progression is recorded; this does not mean no route exists.')}</p>}
      {o.nextSteps?.map(r=><div key={r.id}><h4>→ {r.toOffering.programme.name} · {r.toOffering.programme.provider?.name}</h4><p>{r.conditions.officialText}</p><a href={officialLink(r.sourceUrl)} target="_blank" rel="noreferrer">{t('Bukti laluan','Progression evidence')}</a></div>)}
    </details>
  </article>;
}

export default function ProgrammeCatalogue({ admin = false }) {
  const [searchParams]=useSearchParams();
  const [showRequirements,setShowRequirements]=useState(false);
  const [courseEdit,setCourseEdit]=useState(null);
  const [referenceEdit,setReferenceEdit]=useState(null);
  const { token } = useAuth(), [language,setLanguage] = useEducationLanguage();
  const t=(bm,en)=>language==='bm'?bm:en;
  const [filters,setFilters]=useState({search:admin?searchParams.get('search')||'':'',provider:'',level:'',category:'',faculty:'',status:'',approval:'',visibility:'',page:1});
  const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
  const [manifest,setManifest]=useState(''),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[edit,setEdit]=useState(null);
  useEffect(()=>{let active=true;setData(null);setError(''); const query=new URLSearchParams(Object.entries(filters).filter(([,v])=>v!==''));
    api((admin?'/admin/catalogue/offerings':'/catalogue')+'?'+query,{token}).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});
    return()=>{active=false;};},[JSON.stringify(filters),reload,token,admin]);
  const filter=(k,v)=>setFilters(f=>({...f,[k]:v,page:1}));
  async function run(action) {if(busy)return;setBusy(true);setError('');setNotice('');try{await action();}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function doPreview(){await run(async()=>setPreview(await api('/admin/catalogue/preview',{token,method:'POST',body:JSON.parse(manifest)})));}
  async function apply(){if(!window.confirm(t('Masukkan rekod baharu sahaja? Rekod lama tidak akan ditulis ganti.','Insert new records only? Existing records will not be overwritten.')))return;
    await run(async()=>{const r=await api('/admin/catalogue/import',{token,method:'POST',body:{manifest:JSON.parse(manifest),previewHash:preview.manifestHash,confirmInsertOnly:true}});setNotice(`${r.inserted} ${t('penawaran dimasukkan','offerings inserted')}`);setPreview(null);setReload(n=>n+1);});}
  function review(o){setEdit({id:o.id,body:JSON.stringify({updatedAt:o.updatedAt,confirm:true,nameBm:o.programme.nameBm,nameEn:o.programme.nameEn,faculty:o.programme.faculty,duration:o.programme.duration,categories:o.programme.categories||[],categoryEvidence:o.programme.catalogueMetadata?.categoryEvidence||'',fieldOfStudy:o.programme.fieldOfStudy,verificationStatus:o.verificationStatus,academicSession:o.academicSession,evidence:''},null,2),type:'review'});}
  async function saveEdit(){if(!window.confirm(t('Simpan perubahan rekod katalog ini? Sejarah pelajar dikekalkan.','Save this catalogue change? Student history is preserved.')))return;
    await run(async()=>{const r=await api('/admin/catalogue/'+(edit.type==='progression'?'progression':`offerings/${edit.id}${edit.type==='requirements'?'/requirements':''}`),{token,method:edit.type==='progression'?'POST':'PUT',body:JSON.parse(edit.body)});setNotice(r.message);setEdit(null);setReload(n=>n+1);});}
  return <>{admin&&<NavLink className="admin-catalogue-back" to="/admin/programmes">← {t('Kembali ke Program','Back to Programmes')}</NavLink>}<div className="career-actions"><button className="button outline" onClick={()=>setShowRequirements(false)} aria-pressed={!showRequirements}>{t('Katalog program','Programme catalogue')}</button><button className="button outline" onClick={()=>setShowRequirements(true)} aria-pressed={showRequirements}>{t('Urus Syarat Kemasukan','Manage Entry Requirements')}</button></div>{showRequirements?(admin?<AdminRequirementManager/>:<EntryRequirements/>):<section className="panel career-panel catalogue-module">
    <header className="career-header"><h2>{t('Katalog Program Pendidikan','Educational Programme Catalogue')}</h2><div className="career-language"><button onClick={()=>setLanguage('bm')} aria-pressed={language==='bm'}>BM</button><button onClick={()=>setLanguage('en')} aria-pressed={language==='en'}>EN</button></div></header>
    <p>{t('Hanya penawaran lengkap dipaparkan kepada pelajar. Tiada kelulusan pengambilan diperlukan. Rekod tidak lengkap kekal di Admin.','Only complete offerings are displayed to students. No intake approval is required. Incomplete records remain in Admin.')}</p>
    {admin&&<button className="button primary" onClick={()=>setReferenceEdit({})}>{t('Tambah program','Add programme')}</button>}
    {admin&&referenceEdit&&<ReferenceProgrammeEditor key={referenceEdit.offering?.id||'new'} offering={referenceEdit.offering} t={t} onClose={()=>setReferenceEdit(null)} onSaved={()=>{setReferenceEdit(null);setNotice(t('Program disimpan.','Programme saved.'));setReload(n=>n+1);}}/>}
    {!admin && <p>{t('Hanya penawaran disahkan dipaparkan. Pilihan perbandingan ini bukan cadangan peribadi.','Only verified offerings are shown. These comparison options are not personalised recommendations.')}</p>}
    {error&&<div className="form-error" role="alert">{error}<button onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></div>}{notice&&<p role="status" className="career-notice">{notice}</p>}
    <div className={'catalogue-filters'+(admin?' evidence-query':'')}>
      {admin&&<label>{t('Paparan katalog','Catalogue visibility')}<select value={filters.visibility} onChange={e=>filter('visibility',e.target.value)}><option value="">{t('Semua','All')}</option>{['VISIBLE','INCOMPLETE','HIDDEN','ARCHIVED'].map(v=><option key={v} value={v}>{!admin&&STUDENT_FIELDS[v]?t(STUDENT_FIELDS[v].bm,STUDENT_FIELDS[v].en):v}</option>)}</select></label>}
      <label>{t('Carian','Search')}<input value={filters.search} onChange={e=>filter('search',e.target.value)} /></label>
      {[[ 'provider',t('Institusi','Institution'),['UiTM','UPSI','UTHM','UTM','KPM']],['level',t('Peringkat','Level'),levels],['category',t('Bidang','Field'),admin?categories:ACTIVE_STUDENT_FIELDS],...(admin?[['faculty',t('Fakulti','Faculty'),data?.faculties||[]],['status',t('Status penawaran','Offering status'),states]]:[])].map(([key,label,values])=><label key={key}>{label}<select value={filters[key]} onChange={e=>filter(key,e.target.value)}><option value="">{t('Semua','All')}</option>{values.map(v=><option key={v} value={v}>{key==='category'&&!admin&&STUDENT_FIELDS[v]?t(STUDENT_FIELDS[v].bm,STUDENT_FIELDS[v].en):v}</option>)}</select></label>)}
    </div>
    {admin && <details><summary>{t('Import / tambah program melalui JSON yang disahkan','Import / add programmes using reviewed JSON')}</summary>
      <p>{t('Gunakan format prisma/data/programmes-official-2026.json. Preview wajib; perubahan rekod sedia ada disekat.','Use the prisma/data/programmes-official-2026.json format. Preview is required; changes to existing records are blocked.')}</p>
      <label>{t('Fail JSON','JSON file')}<input type="file" accept="application/json,.json" onChange={e=>{const f=e.target.files[0];if(f){if(f.size>900000){setError('File exceeds 900 KB. Split the manifest.');return;}f.text().then(v=>{setManifest(v);setPreview(null);}).catch(e=>setError(e.message));}}} /></label>
      <label>{t('Data import','Import data')}<textarea rows={10} value={manifest} onChange={e=>{setManifest(e.target.value);setPreview(null);}} /></label>
      <button className="button outline" disabled={busy||!manifest} onClick={doPreview}>Preview</button>
      {preview&&<><pre>{JSON.stringify({counts:preview.counts,pendingVerification:preview.pendingVerification,possibleDuplicates:preview.possibleDuplicates},null,2)}</pre>
        <details><summary>{t('Semak semua baris','Review all rows')}</summary><ul>{preview.rows.map((r,i)=><li key={i}>{r.provider} · {r.name} · {r.action}{r.possibleDuplicates.length?' · POSSIBLE DUPLICATE':''}{r.pending?' · PENDING VERIFICATION':''}</li>)}</ul></details>
        <button className="button primary" disabled={busy} onClick={apply}>{t('Sahkan import rekod baharu sahaja','Confirm insert-only import')}</button></>}
    </details>}
    {admin&&<CourseDetailsImport t={t} onSaved={()=>setReload(n=>n+1)}/>}
    {!data?<p role="status">{t('Memuatkan…','Loading…')}</p>:<>
      {admin&&<details><summary>{t('Jumlah program mengikut institusi/peringkat/status','Programme counts by institution/level/status')}</summary><ul>{data.counts.map((c,i)=><li key={i}>{data.providers.find(p=>p.id===c.providerId)?.code} · {c.level} · {c.verificationStatus}: {c._count._all}</li>)}</ul><p>{t('Status di atas mengesahkan kewujudan program, bukan semua sesi penawaran.','The status above verifies programme existence, not every offering session.')}</p></details>}
      <p>{data.total} {t('penawaran','offerings')} · {t('Halaman','Page')} {data.page}/{data.pages||1}</p>
      {!data.offerings.length&&<p>{t('Tiada penawaran memenuhi penapis. Hanya penawaran lengkap dipaparkan kepada pelajar.','No offerings match these filters. Only complete offerings are shown to students.')}</p>}
      {data.offerings.map(o=><div key={o.id}><OfferingCard offering={o} t={t}/>{admin&&<div className="career-actions"><span>Offering #{o.id}</span>{o.programme.university&&<button className="button primary" onClick={()=>setReferenceEdit({offering:o})}>{t('Edit / sembunyikan program','Edit / hide programme')}</button>}<button className="button outline" onClick={()=>setShowRequirements(true)}>{t('Syarat kemasukan','Entry requirements')}</button><details><summary>{t('Butiran lanjutan dan sumber','Advanced details and sources')}</summary><button className="button outline" onClick={()=>setCourseEdit(o)}>{t('Butiran kursus','Course details')}</button><button className="button outline" onClick={()=>review(o)}>{t('Metadata katalog','Catalogue metadata')}</button></details></div>}</div>)}
      <div className="career-actions"><button className="button outline" disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:f.page-1}))}>{t('Sebelum','Previous')}</button><button className="button outline" disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:f.page+1}))}>{t('Seterusnya','Next')}</button></div>
    </>}
    {edit&&<section className="catalogue-editor"><h3>{t('Semakan dengan bukti sumber rasmi','Review with official source evidence')}</h3><p>{t('Bukti wajib. Jangan tandakan VERIFIED tanpa sesi dan bukti rasmi. Tiada pemadaman fizikal; gunakan INACTIVE untuk penawaran yang ditarik balik.','Evidence is required. Do not mark VERIFIED without a session and official evidence. No physical deletion; use INACTIVE for withdrawn offerings.')}</p><label>JSON<textarea rows={16} value={edit.body} onChange={e=>setEdit({...edit,body:e.target.value})}/></label><div className="career-actions"><button className="button primary" disabled={busy} onClick={saveEdit}>{t('Simpan','Save')}</button><button className="button outline" onClick={()=>setEdit(null)}>{t('Batal','Cancel')}</button></div></section>}
  </section>}{admin&&courseEdit&&<CourseInformationEditor key={courseEdit.id} offering={courseEdit} t={t} onClose={()=>{setCourseEdit(null);setReload(n=>n+1);}}/>}</>;
}
