import {useEffect,useState} from 'react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {ACTIVE_STUDENT_FIELDS,scopeName} from '../shared/studentScope.js';
import './coverage.css';
import {AdmissionEvidence} from './AdmissionNote';

const labels={
  IN_SCOPE:['Dalam skop','In scope'],OUT_OF_SCOPE:['Di luar skop','Outside scope'],NEEDS_REVIEW:['Perlu semakan','Needs review'],
  NOT_VERIFIED:['Syarat belum disahkan','Requirements not yet verified'],PARTIALLY_VERIFIED:['Syarat disahkan sebahagian','Partially verified requirements'],
  CANDIDATE:['Calon','Eligible'],BROWSE_ONLY:['Paparan sahaja','Browse only'],EXCLUDED:['Dikecualikan','Excluded'],
  GENERAL_ROUTE:['Laluan umum','General route'],PROFILE_MATCH:['Profil ML sepadan','ML profile matched'],
  MISSING:['Maklumat tidak lengkap','Missing information'],OUTSIDE_SCOPE:['Di luar skop','Outside scope'],
  REVIEW_FIELD:['Semak bidang','Review field'],IDENTITY_REVIEW:['Semak identiti','Review identity'],
  INACTIVE_OR_HISTORICAL:['Tidak aktif / sejarah','Inactive / historical'],INCOMPLETE:['Belum lengkap','Incomplete'],
  campus:['Kampus','Campus'],requirements:['Syarat','Requirements'],duration:['Tempoh','Duration'],
  NO_OFFERING:['Tiada penawaran','No offering'],NO_EXACT_PROFILE:['Tiada profil tepat','No exact profile'],
  NOT_CHECKED:['ML tidak dapat disemak','ML unavailable'],NEED_CURRICULUM:['Perlu bukti kurikulum dan kaitan subjek','Need curriculum and subject links'],
  REVIEW_CURRICULUM_BRIDGE:['Semak kaitan kurikulum dengan subjek','Review curriculum to subject link'],
  CHECK_ASK_IDENTITY:['Sahkan identiti ASK','Verify ASK identity'],FINGERPRINT_CHANGED:['Bukti berubah','Evidence changed']
};

function SiteReview({programme,site,t}){
  const {token}=useAuth();
  const [open,setOpen]=useState(false),[record,setRecord]=useState(null);
  useEffect(()=>{
    if(!open)return;
    let active=true;
    api('/admin/course-details/'+site.id,{token}).then(({offering,displayRequirements,admission})=>{
      if(!active)return;
      if(offering.id!==site.id||offering.programmeId!==programme.id||
        offering.programme.officialCode!==programme.officialCode||offering.academicSession!==site.session)
        throw Error('Changed offering');
      setRecord({id:site.id,academicSession:site.session,requirements:displayRequirements,admission});
    }).catch(()=>{if(active)setRecord({error:true});});
    return ()=>{active=false;};
  },[open,token,programme,site]);
  return <details onToggle={e=>{setOpen(e.currentTarget.open);setRecord(null);}}>
    <summary>{t('Syarat kemasukan','Admission requirements')} #{site.id}</summary>
    {open&&(!record?t('Memuatkan…','Loading…'):record.error?t('Muat semula semakan.','Refresh the review.'):
      <AdmissionEvidence offering={record} provider={programme.provider} officialCode={programme.officialCode} t={t}/>)}
  </details>;
}

export default function CoveragePanel(){
  const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
  const [open,setOpen]=useState(false),[result,set]=useState(null),[refresh,reload]=useState(0);
  const [status,filter]=useState(''),[query,search]=useState(''),[page,go]=useState(0);
  const label=k=>labels[k]?t(...labels[k]):k;
  useEffect(()=>{
    if(!open)return;
    let alive=true;
    set(null);
    api('/admin/catalogue/coverage',{token}).then(r=>{if(alive)set(r);}).catch(()=>{if(alive)set({error:true});});
    return ()=>{alive=false;};
  },[open,refresh,token]);
  const rows=result?.programmes||[];
  const match=(p,k)=>k==='PROFILE_MATCH'?p.matched.length>0:k==='MISSING'?p.missing.length>0:!k||p.status===k||p.scope===k||p.admission===k;
  const filtered=rows.filter(p=>match(p,status)&&[p.id,p.name,p.officialCode,p.provider,p.level,p.reason,p.field,p.readiness,
    ...p.offers.flatMap(o=>[o.campus,o.id])].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <details className="admin-programme-tools" onToggle={e=>{setOpen(e.currentTarget.open);go(0);}}>
    <summary>{t('Liputan cadangan','Recommendation coverage')}</summary>
    {open&&<section className="coverage-panel">
      <button className="button outline" onClick={()=>{go(0);reload(n=>n+1);}}>{t('Muat semula','Refresh')}</button>
      {!result?<p role="status">{t('Memuatkan…','Loading…')}</p>:result.error?<p role="alert">{t('Gagal memuatkan data.','Cannot load coverage.')}</p>:<>
        <p>{result.revision} · {t('Calon untuk paparan, bukan kelayakan masuk. Profil ML tidak menjamin ramalan.','Eligible for display, not admission. An ML profile does not guarantee a prediction.')}</p>
        {!result.modelChecked&&<p role="alert">{label('NOT_CHECKED')}</p>}
        <div className="coverage-controls">
          <select aria-label={t('Status liputan','Coverage status')} value={status} onChange={e=>{filter(e.target.value);go(0);}}>
            {['','IN_SCOPE','NEEDS_REVIEW','OUT_OF_SCOPE','NOT_VERIFIED','PARTIALLY_VERIFIED','CANDIDATE','GENERAL_ROUTE','BROWSE_ONLY','EXCLUDED','PROFILE_MATCH','MISSING'].map(k=>
              <option key={k} value={k}>{label(k)||t('Semua','All')} ({k==='PROFILE_MATCH'&&!result.modelChecked?'—':rows.filter(p=>match(p,k)).length})</option>)}
          </select>
          <input type="search" aria-label={t('Carian liputan','Search coverage')} placeholder={t('Nama, kod, kampus, ID','Name, code, campus, ID')} value={query} onChange={e=>{search(e.target.value);go(0);}}/>
          <span>{filtered.length} {t('program','programmes')}</span>
        </div>
        {filtered.slice(page*8,page*8+8).map(p=><details key={p.id}>
          <summary>#{p.id} · {p.provider} {p.officialCode} · {p.name} — {label(p.status)} {p.matched.length?'· ML':''}</summary>
          <p>{[p.level,p.publication,label(p.scope),label(p.admission),p.fields?.map(f=>scopeName(f,language)).join(' / '),label(p.reason),label(p.readiness)].filter(Boolean).join(' · ')}</p>
          {p.guidance&&<p lang="en">{p.guidance.reason} {p.guidance.sources.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">[{i+1}] </a>)}</p>}
          {p.offers.map(o=><div key={o.id}><p>#{o.id} · {o.campus||'—'} · {label(o.status)} · {o.verification} · {o.approval}
            {' · '+label(o.admission?.status)}
            {o.admission?.reference?.checked&&<span> · {t('Semakan program sahaja','Programme check only')} {o.admission.reference.checked} · {o.admission.reference.routes.join(' / ')}</span>}
            {[...new Set([o.sourceUrl,...(o.sources||[]),o.admission?.reference?.url,o.admission?.reference?.guide].filter(Boolean))].map((url,i)=>
              <a key={url} href={url} target="_blank" rel="noreferrer"> {t('Sumber','Source')} {i+1}</a>)}
            {o.ml!=='NOT_CANDIDATE'&&' · '+label(o.ml)}
            {!!o.missing.length&&' · '+label('MISSING')+': '+o.missing.map(label).join(', ')}
            {o.routes&&' · '+o.routes.map(k=>scopeName(k,language)).join(', ')}</p>
            <SiteReview programme={p} site={o} t={t}/></div>)}
          <Proposal p={p} t={t} language={language} revision={result.revision}/>
        </details>)}
        <div className="coverage-controls">
          <button className="button outline" disabled={!page} onClick={()=>go(page-1)}>{t('Kembali','Previous')}</button>
          <button className="button outline" disabled={(page+1)*8>=filtered.length} onClick={()=>go(page+1)}>{t('Seterusnya','Next')}</button>
        </div>
      </>}
    </section>}
  </details>;
}

function Proposal({p,t,language,revision}){
  function draft(event){
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    const proposal={status:'DRAFT_NOT_PUBLISHED',revision,programmeId:p.id,identityHash:p.identityHash,...values};
    const url=URL.createObjectURL(new Blob([JSON.stringify(proposal,null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download='mapping-draft-'+p.id+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <details><summary>{t('Cadangkan pemetaan','Propose mapping')}</summary>
    <form onSubmit={draft}>
      <p>{t('Draf tempatan sahaja. Semakan sumber dan kelulusan berasingan diperlukan. Jangan masukkan maklumat peribadi.','Local draft only. Requires separate source review and approval. No personal data.')}</p>
      <select name="field" required aria-label={t('Bidang dicadangkan','Proposed field')} defaultValue="">
        <option value="">{t('Pilih bidang','Choose field')}</option>
        {ACTIVE_STUDENT_FIELDS.map(f=><option key={f} value={f}>{scopeName(f,language)}</option>)}
      </select>
      <label>{t('URL kurikulum rasmi','Official curriculum URL')}<input required type="url" name="url" pattern="https://.+" maxLength={800}/></label>
      <label>{t('Bahagian sumber dan alasan','Source section and rationale')}<textarea name="reason" required minLength={15} maxLength={600}/></label>
      <button className="button outline">{t('Muat turun draf','Download draft')}</button>
    </form>
  </details>;
}
