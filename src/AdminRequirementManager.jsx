import {useEffect,useState} from 'react';
import {Plus,Eye,Pencil,Trash2,Search,ClipboardList,Layers} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import AccessibleDialog from './AccessibleDialog';
import RequirementForm,{offeringLabel,scopeLabel} from './RequirementForm';
import RequirementBulkImport from './RequirementBulkImport';
import ProgrammeRequirementsViewer from './ProgrammeRequirementsViewer';
import './requirement-management.css';
import {useSearchParams} from 'react-router-dom';
import {AdminPagination} from './AdminWorkspace';
import {QUALIFICATION_ROUTES} from '../shared/qualificationRoutes';
import {routeLabel,verification} from './AdminAdmission';
import './admin-entry.css';

const initial={search:'',provider:'',route:'',sort:'asc',page:1};
export default function AdminRequirementManager(){
 const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [params,change]=useSearchParams();
 const programmeId=params.get('programmeId'),site=Number(params.get('offeringId'));
 const [filters,setFilters]=useState({...initial,provider:params.get('provider')||'',route:QUALIFICATION_ROUTES.includes(params.get('route'))?params.get('route'):''}),[providers,setProviders]=useState([]),[data,setData]=useState(null),[reload,setReload]=useState(0),[error,setError]=useState(''),[notice,setNotice]=useState(''),[edit,setEdit]=useState(null),[view,setView]=useState(null),[deleting,setDeleting]=useState(null),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;api('/admin/requirement-options',{token}).then(r=>{if(live)setProviders(r.providers);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,reload]);
 useEffect(()=>{let live=true;setData(null);setError('');const q=new URLSearchParams(Object.entries(filters).filter(([,v])=>v!==''));
  if(programmeId)q.set('programmeId',programmeId);
  const timer=setTimeout(()=>api('/admin/requirement-programmes?'+q,{token}).then(r=>{if(live)setData(r);}).catch(e=>{if(live)setError(e.message);}),180);return()=>{live=false;clearTimeout(timer);};
 },[token,JSON.stringify(filters),reload,programmeId]);
 const saved=message=>{setEdit(null);setNotice(message);setReload(n=>n+1);};
 async function remove(){if(busy)return;setBusy(true);setError('');try{await api('/admin/requirement-records/'+deleting.requirement.id,{token,method:'DELETE',body:{confirm:true,expectedVersion:deleting.requirement.version}});setDeleting(null);saved(t('Syarat dipadam. Kandungan lama dikekalkan dalam log audit; sejarah pelajar tidak berubah.','Requirement deleted. Previous content remains in the audit log; student history is unchanged.'));}catch(e){setError(e.message);}finally{setBusy(false);}}
 const field=key=>({value:filters[key],onChange:e=>{if(programmeId)change({});setFilters({...filters,[key]:e.target.value,page:1})}});
 const reset=()=>{change({});setFilters(initial)};
 const search=t('Cari program atau kod','Search programme or code'),add=t('Tambah Syarat','Add Requirement');
 return <section className="requirement-manager" lang={language==='bm'?'ms':'en'}>
  <div className="epstudents ep-packages ep-programmes req-admin">
   <header><img src="/images/admin-programme-edit.webp" alt=""/>
    <h1><ClipboardList/>{t('Urus','Manage')} <em>{t('Syarat Kemasukan','Entry Requirements')}</em></h1>
    <p>{t('Semak syarat mengikut program, tawaran dan kelayakan.','Review conditions by programme, offering and qualification.')}</p>
   </header>
   <section className="eps-register">
    <div className="eps-heading"><h2><Layers/>{t('Rekod Syarat','Requirement Records')}</h2>
     <select aria-label={t('Susun','Sort')} {...field('sort')}><option value="asc">{t('Nama A–Z','Name A–Z')}</option><option value="desc">{t('Nama Z–A','Name Z–A')}</option></select>
    </div>
    <div className="eps-tools">
     <label><Search/><input type="search" aria-label={search} placeholder={search} maxLength={200} {...field('search')}/></label>
     <select aria-label={t('Penyedia','Provider')} {...field('provider')}><option value="">{t('Semua universiti','All universities')}</option>{providers.map(p=><option key={p.code} value={p.code}>{p.code}</option>)}</select>
     <select aria-label={t('Laluan','Route')} {...field('route')}><option value="">{t('Semua laluan','All routes')}</option>{QUALIFICATION_ROUTES.map(r=><option key={r} value={r}>{routeLabel(r,t)}</option>)}</select>
     <button className="eps-primary" onClick={()=>setEdit({programme:programmeId?data?.programmes[0]:undefined,offering:data?.programmes[0]?.offerings.find(o=>o.id===site),route:filters.route,provider:filters.provider})}><Plus/>{add}</button>
    </div>
    {(programmeId||filters.search||filters.provider||filters.route)&&<button className="req-clear" onClick={reset}>{t('Semua program','All programmes')}</button>}
    {error&&<p role="alert">{error} <button onClick={()=>setReload(n=>n+1)}>{t('Muat semula','Reload')}</button></p>}
    {notice&&<p role="status">{notice}</p>}
    {!data?!error&&<p role="status">{t('Memuatkan syarat…','Loading requirements…')}</p>:!data.total?<p>{t('Tiada program sepadan.','No matching programmes.')}</p>:<>
     <div className="req-rows">
      <div className="req-columns"><span>{t('Program','Programme')}</span><span>{t('Penyedia','Provider')}</span><span>{t('Tawaran','Offerings')}</span><span>{t('Rekod','Records')}</span></div>
      {data.programmes.map(p=><ProgrammeRow key={p.id} {...{p,t,setEdit,setView,add}} route={filters.route} site={programmeId?site:0} expanded={!!programmeId} remove={target=>{setError('');setDeleting(target)}}/>)}
     </div>
     <footer><span>{(data.page-1)*10+1}–{Math.min(data.page*10,data.total)} {t('daripada','of')} {data.total} {t('program','programmes')}</span>
      <AdminPagination page={data.page} pages={data.pages} onPage={page=>setFilters({...filters,page})}/></footer>
    </>}
   </section>
  </div>
  <RequirementBulkImport token={token} t={t} onSaved={saved}/>
  {edit&&<AccessibleDialog className="requirement-dialog req-modal" title={<>{edit.requirement?<Pencil/>:<Plus/>}{edit.requirement?t('Edit Syarat','Edit Requirement'):t('Tambah Syarat','Add Requirement')}</>} closeLabel={t('Tutup borang','Close form')} onClose={()=>setEdit(null)}><RequirementForm initial={edit} token={token} t={t} onSaved={saved} onCancel={()=>setEdit(null)}/></AccessibleDialog>}
  {view&&<AccessibleDialog className="requirement-dialog req-modal" title={<><Eye/>{t('Lihat Syarat','View Requirement')}</>} closeLabel={t('Tutup syarat','Close requirements')} onClose={()=>setView(null)}><div className="req-scroll"><h3>{view.programme.name}</h3><p>{offeringLabel(view.offering,t)}</p><b>{verification(view.requirement,t)}</b><ProgrammeRequirementsViewer course={{...view.offering,programme:view.programme,requirements:[view.requirement]}} t={t}/></div><footer><button className="button" onClick={()=>setView(null)}>{t('Tutup','Close')}</button></footer></AccessibleDialog>}
  {deleting&&<AccessibleDialog className="req-modal" title={<><Trash2/>{t('Padam syarat ini?','Delete this requirement?')}</>} closeLabel={t('Batal pemadaman','Cancel deletion')} onClose={()=>{if(!busy)setDeleting(null);}}><div className="req-scroll"><p>{deleting.programme.name}</p><p>{offeringLabel(deleting.offering,t)}</p><p>{deleting.requirement.qualificationRoute} · {scopeLabel(deleting.requirement.scope,t)}</p><p>{t('Hanya rekod ini dipadam daripada rujukan semasa. Program, syarat lain dan snapshot pelajar dikekalkan. Program tanpa syarat lengkap mungkin tidak lagi dipaparkan kepada pelajar.','Only this record is removed from current references. The programme, other conditions and student snapshots remain. A programme without complete requirements may no longer appear to students.')}</p>{error&&<p role="alert" className="form-error">{error}</p>}</div><footer><button className="button outline" disabled={busy} onClick={()=>setDeleting(null)}>{t('Batal','Cancel')}</button><button className="button requirement-danger" disabled={busy} onClick={remove}>{t('Ya, Padam Syarat','Yes, Delete Requirement')}</button></footer></AccessibleDialog>}
 </section>;
}

function ProgrammeRow({p,t,site,expanded,route,setEdit,setView,remove,add}){
 const [selected,choose]=useState(site||'');
 const records=o=>o.requirements.filter(r=>!route||route===r.qualificationRoute);
 const sites=p.offerings.filter(o=>!route||records(o).length);
 const shown=sites.filter(o=>!selected||o.id===Number(selected));
 return <details className="requirement-programme" name="admin-requirement-programme" open={expanded}>
  <summary className="req-columns">
   <strong>{p.name}<small>{[p.officialCode,p.level].filter(Boolean).join(' · ')}</small></strong>
   <span>{p.provider?.code||'—'}</span>
   <span>{sites.length} <small>{t('tawaran','offerings')}</small></span>
   <span>{sites.reduce((n,o)=>n+records(o).length,0)||t('Tiada rekod','No records')}</span>
  </summary>
  <div className="req-inside">
   {!sites.length?<p>{t('Tambah tawaran dalam katalog terlebih dahulu.','Add an offering in the catalogue first.')}</p>:<>
    <select aria-label={t('Tawaran kampus','Campus offering')} value={selected} onChange={e=>choose(e.target.value)}>
     <option value="">{t('Semua tawaran','All offerings')}</option>
     {sites.map(o=><option key={o.id} value={o.id}>{offeringLabel(o,t)}</option>)}
    </select>
    {!shown.length&&<p>{t('Tawaran tidak ditemui.','Offering not found.')}</p>}
    {shown.map(o=><section key={o.id}>
     <div className="req-site"><strong>{offeringLabel(o,t)}</strong><button className="eps-primary" onClick={()=>setEdit({programme:p,offering:o,route})}><Plus/>{add}</button></div>
     {!records(o).length?<p>{t('Tiada syarat direkodkan.','No requirements recorded.')}</p>:records(o).map(r=>{
      const target={programme:p,offering:o,requirement:r};
      return <div key={r.id} data-requirement-row={r.id}>
       <strong>{routeLabel(r.qualificationRoute,t)}</strong><span>{scopeLabel(r.scope,t)}</span><span>{verification(r,t)}</span>
       <div className="eps-actions">{[[Eye,t('Lihat','View'),setView],[Pencil,t('Edit','Edit'),setEdit],[Trash2,t('Padam','Delete'),remove]].map(([Icon,label,action])=>
        <button key={label} title={label} aria-label={label} onClick={()=>action(target)}><Icon/></button>)}</div>
      </div>
     })}
    </section>)}
   </>}
  </div>
 </details>;
}
