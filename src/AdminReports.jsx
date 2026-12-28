import {useEffect,useRef,useState} from 'react';
import {Eye,Download,Trash2,RefreshCcw,ChartColumnIncreasing,Settings,FileText,GraduationCap,Users,ClipboardCheck,BookOpen,Landmark,Route,Activity} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {REPORT_TYPES,reportType,reportFilters,reportDate} from '../shared/reports';
import ReportPreviewModal,{exportReport} from './ReportPreviewModal';
import {AdminPagination} from './AdminWorkspace';
import './admin-reports.css';
export default function AdminReports(){
 const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [reports,setReports]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[typeId,setType]=useState('students'),[filters,setFilters]=useState({}),[universities,setUniversities]=useState([]),[view,setView]=useState(null),[busy,setBusy]=useState(false),[page,setPage]=useState(1),[reload,setReload]=useState(0),lock=useRef(false);
 const [snapshot,show]=useState(null),[previewing,setPreviewing]=useState(false);
 const type=REPORT_TYPES.find(r=>r.id===typeId),available=reportFilters(typeId);
 const [customName,setName]=useState(''),[description,setDescription]=useState('');
 useEffect(()=>{let live=true;api('/admin/reports',{token}).then(r=>{if(live)setReports(r.reports);}).catch(e=>{if(live)setError(e.message);});api('/admin/universities?limit=100',{token}).then(r=>{if(live)setUniversities(r.data);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[token,reload]);
 useEffect(()=>setPage(p=>Math.min(p,Math.max(1,Math.ceil((reports?.length||0)/10)))),[reports]);
 const queryFor=report=>{const allowed=reportFilters(reportType(report).id);return {language,...Object.fromEntries(Object.entries(filters).filter(([k,v])=>v&&((['from','to'].includes(k)&&allowed.date)||(k==='status'&&allowed.status)||(k==='university'&&allowed.university))))};};
 const invalid=filters.from&&filters.to&&filters.from>filters.to;
 async function run(action){if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{await action();}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
 async function generate(e){e.preventDefault();if(invalid)return;await run(async()=>{const result=await api('/admin/reports/generate',{token,method:'POST',body:{category:type.category,name:customName.trim()||t(...type.title),description:description.trim()||t(...type.description)}});setReload(n=>n+1);setPage(1);show(null);
  setNotice(t('Rekod laporan disimpan.','Report record saved.'));
  const query=queryFor(result.report);
  const data=await api('/admin/reports/'+result.report.id+'/preview?'+new URLSearchParams(query),{token});
  setNotice('');show(data);setView(result.report);setPreviewing(true);});}
 async function remove(report){if(!window.confirm(t('Padam rekod laporan ini sahaja? Data pelajar dan cadangan dikekalkan.','Delete only this report record? Student and recommendation data are preserved.')))return;await run(async()=>{await api('/admin/reports/'+report.id,{token,method:'DELETE'});if(snapshot?.report.id===report.id)show(null);setReload(n=>n+1);setNotice(t('Rekod laporan dipadam.','Report record deleted.'));});}
 async function download(report){if(invalid)return;await run(async()=>{if(current&&snapshot.report.id===report.id)return exportReport(report.id,'pdf',token,model.filters,snapshot.previewKey);const query=queryFor(report),data=await api(`/admin/reports/${report.id}/preview?${new URLSearchParams(query)}`,{token});await exportReport(report.id,'pdf',token,query,data.previewKey);});}
 function choose(id){show(null);setType(id);setFilters({});setName('');setDescription('');}

 const model=snapshot?.preview;
 const current=model&&model.language===language&&model.type===typeId&&['from','to','university','status'].every(k=>(filters[k]||undefined)===model.filters[k]);
 const pdf=t('Muat Turun PDF','Download PDF');
 return <div className="rpt-page" lang={language==='bm'?'ms':'en'}>
  <div className="epstudents rpt-hero"><header><img src="/images/admin-reports-hero.webp" alt=""/>
   <h1><ChartColumnIncreasing/>{t('Jana','Generate')} <em>{t('Laporan','Reports')}</em></h1>
   <p>{t('Jana dan semak laporan aktiviti pelajar dan maklumat akademik.','Generate and review student activity and academic information reports.')}</p>
  </header></div>
  {error&&<div role="alert">{error} <button onClick={()=>{setError('');setReload(n=>n+1)}}><RefreshCcw/>{t('Cuba lagi','Retry')}</button></div>}
  {notice&&<p role="status">{notice}</p>}
  <div className="rpt-layout">
 <form className="rpt-form" onSubmit={generate}><fieldset disabled={busy}><h2><Settings/>{t('Konfigurasi Laporan','Report Configuration')}</h2><div className="rpt-fields"><label>{t('Jenis laporan','Report type')}<select aria-label={t('Jenis laporan','Report type')} value={typeId} onChange={e=>choose(e.target.value)}>{REPORT_TYPES.map(r=><option key={r.id} value={r.id}>{t(...r.title)}</option>)}</select></label>

 {available.date&&<><label>{t('Dari tarikh','From date')}<input type="date" value={filters.from||''} onChange={e=>setFilters(f=>({...f,from:e.target.value}))}/></label><label>{t('Hingga tarikh','To date')}<input type="date" value={filters.to||''} onChange={e=>setFilters(f=>({...f,to:e.target.value}))}/></label></>}
 {available.status&&<label>{t('Status pelajar','Student status')}<select value={filters.status||''} onChange={e=>setFilters(f=>({...f,status:e.target.value}))}><option value="">{t('Semua','All Students')}</option><option value="ACTIVE">{t('Aktif','Active')}</option><option value="INACTIVE">{t('Tidak aktif','Inactive')}</option></select></label>}
 {available.university&&<label>{t('Universiti','University')}<select value={filters.university||''} onChange={e=>setFilters(f=>({...f,university:e.target.value}))}><option value="">{t('Semua','All')}</option>{universities.filter(u=>['UiTM','UPSI','UTHM','UTM'].includes(u.universityCode)).map(u=><option value={u.universityCode} key={u.id}>{u.name}</option>)}</select></label>}
 </div><details className="rpt-meta" onInvalidCapture={e=>e.currentTarget.open=true}><summary>{t('Nama dan penerangan','Name and description')}</summary>
 <label>{t('Nama laporan','Report name')}<input maxLength={160} minLength={3} value={customName||t(...type.title)} onChange={e=>setName(e.target.value)}/></label>
 <label>{t('Penerangan','Description')}<textarea maxLength={2000} minLength={5} value={description||t(...type.description)} onChange={e=>setDescription(e.target.value)}/></label></details>
 {invalid&&<p role="alert" className="form-error">{t('Tarikh mula mesti sebelum atau sama dengan tarikh akhir.','Start date must be on or before end date.')}</p>}

   <button className="rpt-gold" disabled={busy||invalid}><ChartColumnIncreasing/>{t('Jana Laporan','Generate Report')}</button>
   <button type="button" className="rpt-reset" onClick={()=>setFilters({})}><RefreshCcw/>{t('Set Semula Penapis','Reset Filters')}</button>
  </fieldset></form>
  <section className="rpt-preview">
   <div className="rpt-heading"><h2><FileText/>{t('Pratonton Laporan','Report Preview')}</h2>
    <button disabled={busy||!current} onClick={()=>run(()=>exportReport(model.reportId,'pdf',token,model.filters,snapshot.previewKey))}><Download/>{pdf}</button>
   </div>
   {current?<Summary model={model} t={t} preview={()=>{setPreviewing(true);setView(snapshot.report)}}/>:
    <div className="rpt-paper rpt-empty" role="status">
     <FileText/><h3>{t(...type.title)}</h3><p>{t(...type.description)}</p>
     <strong>{busy?t('Memproses…','Processing…'):t('Jana laporan untuk melihat data bagi penapis ini.','Generate a report to see the results for these filters.')}</strong>
    </div>}
  </section></div>
  <p className="rpt-help">{t('Laporan tersimpan menyimpan nama dan kategori, bukan penapis. Paparan menggunakan data semasa. Eksport pratonton sah selama 15 minit.','Saved reports retain names and categories, not filters. Opening a saved report uses current data and applicable filters. Preview exports are available for 15 minutes.')}</p>
 <section className="report-history"><h2>{t('Laporan Tersedia','Available Reports')} <span>{reports?.length??'—'}</span></h2><div className="table-scroll" role="region" tabIndex={0} aria-label={t('Sejarah laporan','Report history')}><table><thead><tr>{[t('Nama Laporan','Report Name'),t('Kategori','Category'),t('Tarikh Dijana','Generated Date'),t('Dijana Oleh','Generated By'),t('Status','Status'),t('Tindakan','Actions')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {reports?.slice((page-1)*10,page*10).map(r=><tr key={r.id} data-report-id={r.id}><td>{r.name}</td><td>{t(...reportType(r).title)}</td><td>{reportDate(r.createdAt,language)}</td><td>{r.user?.name||'Admin'}</td><td>{r.status==='COMPLETED'?t('Selesai','Completed'):r.status}</td><td><div className="report-row-actions"><button title={t('Lihat','View')} aria-label={t('Lihat','View')} disabled={busy||invalid} onClick={()=>{setPreviewing(false);setView(r)}}><Eye size={17}/></button><button title={t('Muat Turun PDF','Download PDF')} aria-label={t('Muat Turun PDF','Download PDF')} disabled={busy||invalid} onClick={()=>download(r)}><Download size={17}/></button><button title={t('Padam','Delete')} aria-label={t('Padam','Delete')} disabled={busy} onClick={()=>remove(r)}><Trash2 size={17}/></button></div></td></tr>)}
 {!reports?<tr><td colSpan={6} role="status">{t('Memuatkan laporan…','Loading reports…')}</td></tr>:!reports.length&&<tr><td colSpan={6}>{t('Tiada laporan tersimpan. Pilih jenis laporan untuk bermula.','No saved reports. Choose a report type to begin.')}</td></tr>}
 </tbody></table></div><div className="table-footer"><span>{t('Rekod laporan sahaja; data sumber dikekalkan.','Report records only; source data is preserved.')}</span><AdminPagination page={page} pages={Math.max(1,Math.ceil((reports?.length||0)/10))} onPage={setPage}/></div></section>

  {view&&<ReportPreviewModal report={view} query={previewing?snapshot.preview.filters:queryFor(view)} snapshot={previewing?snapshot:null} token={token} onClose={()=>setView(null)}/>}
 </div>;
}

const symbols={
 students:[Users,Activity,Users,GraduationCap],academics:[Users,GraduationCap,ClipboardCheck,BookOpen],
 assessment:[Users,ClipboardCheck,GraduationCap,FileText],recommendations:[Users,FileText,Landmark,Route],
 universities:[Landmark,BookOpen,Activity,ClipboardCheck],programmes:[Landmark,BookOpen,Activity,ClipboardCheck],
 system:[Users,Landmark],pathways:[Route,Activity],packages:[BookOpen,Activity]
};
function Summary({model,t,preview}){
 const {metrics,sections,filters,type}=model;
 const countIndex={students:0,academics:2,recommendations:1,programmes:1,universities:0,packages:0,pathways:0}[type];
 const empty=type==='assessment'?metrics[1]?.value===0&&metrics[3]?.value===0:metrics[countIndex]?.value===0;
 const rows=type==='system'?sections[0].rows:metrics.map(m=>[m.label,m.value]);
 const max=Math.max(1,...rows.map(([,v])=>Number(v)||0));
 return <div className="rpt-paper">
  <h3>{model.title}</h3>
  <p>{[filters.from||filters.to?[filters.from||t('Awal','Start'),filters.to||t('Kini','Present')].join(' – '):null,filters.university,filters.status&&t(filters.status==='ACTIVE'?'Aktif':'Tidak aktif',filters.status)].filter(Boolean).join(' · ')||t('Semua rekod','All records')}</p>
  <div className="rpt-metrics">{metrics.map(({label,value},i)=>{
   const Icon=symbols[type]?.[i]||ChartColumnIncreasing;
   return <div key={label}><Icon/><span>{label}</span><strong>{value??'—'}</strong></div>
  })}</div>
  {empty&&<p role="status">{t('Tiada rekod sepadan.','No matching records.')}</p>}
  <table><thead><tr><th>{t('Jenis rekod','Record type')}</th><th>{t('Jumlah rekod','Total records')}</th></tr></thead>
   <tbody>{rows.map(([label,value],i)=>{
    const Icon=type==='system'?[GraduationCap,ClipboardCheck,Route,BookOpen,BookOpen,Route][i]:symbols[type]?.[i];
    return <tr key={label}><td>{Icon&&<Icon/>}{label}</td><td><span>{value??'—'}</span><i aria-hidden="true" style={{width:(Number(value)||0)/max*90+'%'}}/></td></tr>
   })}</tbody></table>
  <div className="rpt-bottom"><button onClick={preview}><Eye/>{t('Lihat Hasil','Preview Results')}</button><em>{t('Dijana','Generated')}: {reportDate(model.generatedAt,model.language)}</em></div>
 </div>
}
