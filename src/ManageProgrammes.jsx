import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Layers,GraduationCap,Search,Plus,Eye,Pencil,Trash2,X,Save,ArrowLeft,ArrowRight} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {AdminPagination,ProgrammeTools} from './AdminWorkspace';
import {adminText} from './adminPresentation';
import CoveragePanel from './CoveragePanel';
import ProgrammeRequirementsViewer from './ProgrammeRequirementsViewer';
import CourseInformationEditor from './CourseInformationEditor';
import ReferenceProgrammeEditor from './ReferenceProgrammeEditor';
import './manage-programmes.css';

const base='/admin/programmes';
const initial={search:'',institution:'',fieldOfStudy:'',level:'',status:'',sort:'name',size:6,page:1};
const unique=values=>[...new Set(values.filter(Boolean))].sort();
const code=p=>p.university?.universityCode||p.provider?.code||'';
const level=p=>({Degree:'BACHELOR_DEGREE',Diploma:'DIPLOMA',Foundation:'FOUNDATION'})[p.level]||p.level;
const options=items=>items.map(value=><option key={value} value={value}>{value}</option>);
function common(p,key,t){
 const values=new Set(p.offerings.map(o=>o[key]||'—'));
 return values.size>1?t('Ikut tawaran','Varies'):values.size?[...values][0]:p[key]||'—';
}
function external(url){
 try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}
}

export default function ManageProgrammes(){
 const {token}=useAuth(),[language]=useEducationLanguage();
 const t=(ms,en)=>language==='bm'?ms:en;
 const [query,set]=useState(initial),[data,setData]=useState(null),[error,fail]=useState(false);
 const [revision,reload]=useState(0),[screen,open]=useState(null),[notice,notify]=useState('');
 const position=useRef(0);
 useEffect(()=>{
  let live=true;
  setData(null);fail(false);
  Promise.all(['/programmes?directory=true','/universities?limit=100','/pathways?limit=100'].map(path=>api('/admin'+path,{token})))
   .then(([programmes,universities,pathways])=>{
    if(!live)return;
    const rows=programmes.data.map(p=>({...p,institution:code(p)}));
    setData({rows,universities:universities.data,pathways:pathways.data,fields:unique(rows.map(p=>p.fieldOfStudy)),levels:unique(rows.map(level))});
   }).catch(()=>{if(live)fail(true)});
  return ()=>{live=false};
 },[token,revision]);
 const titles=[t('Nama Program','Programme Name'),t('Universiti','University'),t('Peringkat','Level'),t('Tempoh','Duration'),t('Mod','Mode'),t('Tindakan','Actions')];
 const status={ACTIVE:t('Aktif','Active'),INACTIVE:t('Tidak aktif','Inactive')};
 const names={add:t('Tambah','Add'),edit:t('Edit','Edit'),view:t('Lihat','View'),delete:t('Padam','Delete')};
 const program=t('Program','Programme');
 const field=t('Bidang','Field');
 const translate=value=>adminText(language,value);
 function show(mode,item={}){
  position.current=window.scrollY;
  open({mode,item});notify('');
  if(mode!=='delete')window.scrollTo(0,0);
 }
 function close(saved){
  open(null);
  if(saved){setData(null);notify(saved);reload(n=>n+1)}
  else requestAnimationFrame(()=>window.scrollTo(0,position.current));
 }
 const props={token,language,t,status,titles,names,program,field,translate,data,close,refresh:()=>reload(n=>n+1)};
 const detail=screen&&screen.mode!=='delete';
 const term=query.search.trim().toLowerCase();
 const filtered=(data?.rows||[]).filter(p=>
  ['institution','fieldOfStudy','status'].every(k=>!query[k]||query[k]===p[k])&&(!query.level||level(p)===query.level)&&
  (!term||[p.name,p.nameEn,p.nameBm,p.programmeCode,p.displayOfficialCode,p.institution,p.fieldOfStudy,p.level,...p.offerings.map(o=>o.campus)].some(v=>v?.toLowerCase().includes(term)))
 ).sort((a,b)=>query.sort==='recent'?b.updatedAt.localeCompare(a.updatedAt)||b.id-a.id:
   a[query.sort].localeCompare(b[query.sort],language==='bm'?'ms':'en',{numeric:true})||a.id-b.id);
 const pages=Math.max(1,Math.ceil(filtered.length/query.size)),page=Math.min(pages,query.page),start=(page-1)*query.size;
 function filter(key,title,choices){
  return <select aria-label={title} value={query[key]} onChange={e=>set({...query,page:1,[key]:e.target.value})}>
   <option value="">{title}</option>{choices.map(k=><option key={k} value={k}>{key==='status'?status[k]:key==='level'?translate(k):k}</option>)}
  </select>;
 }
 const search=t('Cari program…','Search programmes…');
 return <div className="epstudents ep-packages ep-programmes">
  <header><img alt="" src={'/images/admin-programme-'+(detail?'edit':'hero')+'.webp'}/>
   <h1><GraduationCap/>{detail?names[screen.mode]:t('Urus','Manage')} <em>{detail?program:t('Program','Programmes')}</em></h1>
   <p>{t('Urus maklumat program dan syarat kemasukan.','Maintain programme information and admission requirements.')}</p>
  </header>
  {detail?<ProgrammePage {...props} {...screen}/>:<>
   <section className="eps-register">
    <div className="eps-heading"><h2><Layers/>{t('Rekod Program','Programme Records')}</h2>
     <div>{filter('status',t('Semua status','All statuses'),Object.keys(status))}
      <select aria-label={t('Susun','Sort')} value={query.sort} onChange={e=>set({...query,page:1,sort:e.target.value})}>
       <option value="name">{t('Nama A–Z','Name A–Z')}</option><option value="programmeCode">{t('Kod','Code')}</option>
       <option value="institution">{titles[1]}</option><option value="recent">{t('Terkini','Recently updated')}</option>
      </select></div>
    </div>
    <div className="eps-tools">
     <label><Search/><input type="search" aria-label={search} placeholder={search} value={query.search} onChange={e=>set({...query,page:1,search:e.target.value})}/></label>
     {filter('institution',t('Semua universiti','All Universities'),unique(data?.rows.map(p=>p.institution)||[]))}
     {filter('fieldOfStudy',t('Semua bidang','All Fields'),data?.fields||[])}
     {filter('level',t('Semua peringkat','All Levels'),data?.levels||[])}
     <button disabled={!data} className="eps-primary" onClick={()=>show('add')}><Plus/>{names.add} {program}</button>
    </div>
    {notice&&<p role="status">{notice}</p>}
    <div className="eps-grid table-scroll" aria-busy={!data&&!error}>
     {error?<p role="alert">{t('Gagal memuatkan program.','Unable to load programmes.')} <button onClick={()=>reload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></p>:
      !data?<p role="status">{t('Memuatkan…','Loading…')}</p>:!filtered.length?<p>{t('Tiada program ditemui.','No programmes found.')} <button onClick={()=>set(initial)}>{t('Set semula','Reset filters')}</button></p>:
      <table><thead><tr><th scope="col">No.</th>{titles.map(v=><th key={v} scope="col">{v}</th>)}</tr></thead>
       <tbody>{filtered.slice(start,start+query.size).map((p,i)=><tr key={p.id}>
        <td>{start+i+1}.</td><td><div className="eppr-name"><img src="/images/admin-programme-cap.webp" alt=""/><strong>{p.name}
         <small>{p.displayOfficialCode||p.programmeCode}{p.status!=='ACTIVE'&&' · '+status.INACTIVE}</small></strong></div></td>
        <td data-label={titles[1]}>{p.institution||'—'}</td><td data-label={titles[2]}>{translate(level(p))}</td>
        <td data-label={titles[3]}>{common(p,'duration',t)}</td><td data-label={titles[4]}>{common(p,'studyMode',t)}</td>
        <td><div className="eps-actions">{Object.entries({view:Eye,edit:Pencil,delete:Trash2}).map(([mode,Icon])=>
         <button key={mode} title={names[mode]} aria-label={names[mode]+' '+p.name} onClick={()=>show(mode,p)}><Icon/></button>)}</div></td>
       </tr>)}</tbody></table>}
    </div>
    {data&&filtered.length>0&&<footer><span>{t('Memaparkan','Showing')} {start+1}–{Math.min(start+query.size,filtered.length)} {t('daripada','of')} {filtered.length} {t('program',filtered.length===1?'programme':'programmes')}</span>
     <select aria-label={t('Saiz halaman','Page size')} value={query.size} onChange={e=>set({...query,page:1,size:Number(e.target.value)})}>
      {[6,12,24].map(n=><option key={n} value={n}>{n} {t('setiap halaman','per page')}</option>)}</select>
     <AdminPagination {...{page,pages}} onPage={page=>set({...query,page})}/></footer>}
   </section>
   <div className="eppr-tools"><ProgrammeTools/><CoveragePanel key={revision}/></div>
   {screen&&<DeleteProgramme {...props} item={screen.item}/>}
  </>}
 </div>;
}

function ProgrammePage(props){
 const {mode,item:p,data,t,token,names,titles,field,program,status,translate,close}=props;
 const adding=mode==='add',readonly=mode==='view',sites=p.offerings||[],catalogue=!!(sites.length||p.catalogueKey);
 const [site,choose]=useState(sites[0]?.id),[detail,setDetail]=useState(null),[failed,fail]=useState(false),[retry,again]=useState(0);
 const [editor,edit]=useState(''),[tab,switchTab]=useState('info'),[error,warn]=useState(''),[busy,lock]=useState(false);
 const requirements=t('Syarat Kemasukan','Admission Requirements'),info=t('Maklumat Program','Programme Information');
 const saved=t('Program disimpan.','Programme saved.');
 const campus=t('Kampus','Campus'),pathway=t('Laluan','Pathway'),save=t('Simpan Perubahan','Save Changes');
 useEffect(()=>{
  if(!site)return;
  let live=true;
  api('/admin/course-details/'+site,{token}).then(r=>{
   if(!live)return;
   if(r.offering.id!==site||r.offering.programmeId!==p.id)throw Error();
   setDetail(r);
  }).catch(()=>{if(live)fail(true)});
  return ()=>{live=false};
 },[site,retry,p.id,token]);
 async function submit(e){
  e.preventDefault();if(readonly||busy||catalogue)return;
  const body=Object.fromEntries(new FormData(e.currentTarget));
  for(const k of ['universityId','pathwayId'])body[k]=Number(body[k])||null;
  const careers=body.careers;
  delete body.careers;
  if(!adding){
   for(const k of Object.keys(body))if(body[k]===(p[k]??(k==='duration'?'':null)))delete body[k];
   if(careers!==p.careers.join(', '))body.careers=careers.split(',').map(v=>v.trim()).filter(Boolean);
   if(!Object.keys(body).length){close();return}
  }else body.careers=careers.split(',').map(v=>v.trim()).filter(Boolean);
  lock(true);warn('');
  try{
   await api(base+(adding?'':'/'+p.id),{token,method:adding?'POST':'PUT',body});
   close(saved);
  }catch(e){
   warn(e.status===409?t('Kod digunakan atau rekod dilindungi.','Code already in use or record protected.'):e.status===422?t('Semak medan wajib.','Check required fields.'):e.message);
   lock(false);
  }
 }
 const facts=detail?.currentFacts,offering=detail?.offering;
 const input=(label,key,max,list)=> <label>{label}<input name={key} maxLength={max} list={list} required pattern=".*\S.*" defaultValue={p[key]||''}/></label>;
 const value=(label,v)=><div className="eppr-value"><strong>{label}</strong><span>{v||'—'}</span></div>;
 const link=(label,v)=>value(label,external(v)?<a href={v} target="_blank" rel="noopener noreferrer">{v}</a>:null);
 const changeTab=next=>{switchTab(next);window.scrollTo(0,0)};
 return <>
  <button className="eppr-back" onClick={()=>close()}><ArrowLeft/>{t('Kembali ke Program','Back to Programmes')}</button>
  <nav className="eppr-tabs">
   <button aria-pressed={tab==='info'} onClick={()=>changeTab('info')}>{info}</button>
   {!adding&&<button aria-pressed={tab==='requirements'} onClick={()=>changeTab('requirements')}>{requirements}</button>}
  </nav>
  <section className="eps-register eppr-sheet">
   <h2><GraduationCap/>{tab==='info'?info:requirements}</h2>
   {!!sites.length&&<label className="eppr-site">{t('Tawaran','Offering')}
    <select disabled={!!editor} value={site} onChange={e=>{choose(Number(e.target.value));setDetail(null);fail(false)}}>
     {sites.map(o=><option key={o.id} value={o.id}>{['#'+o.id,o.campus||t('Kampus tidak dinyatakan','Campus unspecified'),o.studyMode,o.academicSession,o.intake].filter(Boolean).join(' · ')}</option>)}
    </select></label>}
   {site&&!detail?(failed?<p role="alert">{t('Tawaran gagal dimuatkan.','Offering unavailable.')} <button onClick={()=>{fail(false);again(n=>n+1)}}>{t('Cuba lagi','Retry')}</button></p>:<p role="status">{t('Memuatkan…','Loading…')}</p>):<>
   {tab==='requirements'&&<div className="eppr-light">
    <h3>{p.name} · {p.institution}</h3>
    {detail?<ProgrammeRequirementsViewer key={site} course={{...offering,facts,admission:detail.admission,requirements:detail.displayRequirements}} t={t}/>:
      <p>{t('Tiada tawaran dipautkan.','No linked offering.')}</p>}
    <Link to="/admin/entry-requirements">{t('Urus syarat kemasukan','Manage entry requirements')}</Link>
   </div>}
   <div hidden={tab!=='info'}>
    {(catalogue||readonly)?<>
     <div className="eppr-light eppr-fields">
      {value(titles[0],p.name)}{value(titles[1],p.institution)}
      {value(t('Kod dalaman','Internal code'),p.programmeCode)}{value(t('Kod rasmi','Official code'),p.officialCode)}
      {value(field,p.fieldOfStudy)}{value(titles[2],translate(level(p)))}
      {value(pathway,p.pathway?.name)}{value('Status',status[p.status])}
      {value(t('Tempoh program','Programme duration'),p.duration)}
      {value(t('Kerjaya','Careers'),Array.isArray(p.careers)?p.careers.join(', '):null)}
      {offering&&<>
       <h3>{t('Maklumat tawaran','Offering information')} #{site}</h3>
       {value(campus,facts.campus)}{value(titles[4],facts.studyMode)}
       {value(titles[3],facts.duration)}{value(t('Sesi','Session'),offering.academicSession)}
       {value(t('Pengambilan','Intake'),facts.intake)}{value(t('Pengesahan tawaran','Offering verification'),offering.verificationStatus)}
       {link(t('Sumber rasmi','Official source'),offering.source?.url)}
       {link(t('Pautan permohonan','Application link'),facts.applicationUrl)}
      </>}
     </div>
     {editor==='facts'&&<div className="eppr-light"><CourseInformationEditor offering={offering} t={t} onClose={()=>{close();props.refresh()}}/></div>}
     {editor==='reference'&&<div className="eppr-light"><ReferenceProgrammeEditor offering={offering} t={t} onClose={()=>edit('')} onSaved={()=>close(saved)}/></div>}
    </>:<form id="eppr-form" onSubmit={submit}>
     <div className="eppr-light eppr-fields">
      {input(titles[0],'name',150)}
      <label>{t('Kod dalaman','Internal code')}<input name="programmeCode" maxLength={30} required pattern=".*\S.*" defaultValue={p.programmeCode} readOnly={!adding}/></label>
      <label>{titles[1]}<select name="universityId" defaultValue={p.universityId||''}><option value="">—</option>{data.universities.map(u=><option key={u.id} value={u.id}>{u.universityCode} · {u.name}</option>)}</select></label>
      <label>{pathway}<select name="pathwayId" defaultValue={p.pathwayId||''}><option value="">—</option>{data.pathways.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      {input(field,'fieldOfStudy',100,'eppr-fields')}{input(titles[2],'level',50,'eppr-levels')}
      {input(titles[3],'duration',50)}
      <label>Status<select name="status" defaultValue={p.status||'ACTIVE'}>{Object.entries(status).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>{t('Kerjaya','Careers')}<textarea name="careers" rows={2} defaultValue={p.careers?.join(', ')||''} placeholder={t('Pisahkan dengan koma','Comma-separated')}/></label>
      {!adding&&value(t('Kod rasmi','Official code'),p.officialCode)}
      <datalist id="eppr-fields">{options(data.fields)}</datalist><datalist id="eppr-levels">{options(unique(data.rows.map(p=>p.level)))}</datalist>
     </div>
     <p>{t('Rekod program sahaja. Untuk menambah tawaran kampus, gunakan katalog.','Programme record only. Use the catalogue for campus offerings.')} <Link to="/admin/catalogue">{t('Buka katalog','Open catalogue')}</Link></p>
     {error&&<p role="alert">{error}</p>}
    </form>}
    {!editor&&<footer>
     <button disabled={busy} onClick={()=>close()}>{readonly?t('Tutup','Close'):t('Batal','Cancel')}</button>
     {!readonly&&!catalogue&&<button className="eps-primary" form="eppr-form" disabled={busy}><Save/>{busy?'…':adding?names.add+' '+program:save}</button>}
     {!readonly&&catalogue&&<>
      {offering?.programme.university&&<button className="eps-primary" onClick={()=>edit('reference')}><Pencil/>{names.edit} {program}</button>}
      {offering?.programme.provider&&<button onClick={()=>edit('facts')}>{t('Edit fakta tawaran','Edit offering facts')}</button>}
      <Link to={'/admin/catalogue?search='+encodeURIComponent(p.displayOfficialCode||p.name)}>{t('Semak katalog','Review catalogue')}</Link>
     </>}
     {!adding&&<button onClick={()=>changeTab('requirements')}>{requirements}<ArrowRight/></button>}
    </footer>}
   </div></>}
  </section>
 </>;
}

function DeleteProgramme({item,token,t,close}){
 const ref=useRef(null),[busy,lock]=useState(false),[error,warn]=useState('');
 useEffect(()=>{const node=ref.current;node.showModal();return ()=>node.close()},[]);
 const protectedItem=item.catalogueKey||item.offerings.length;
 async function remove(){
  if(busy||protectedItem)return;
  lock(true);
  try{await api(base+'/'+item.id,{token,method:'DELETE'});close(t('Program dipadam.','Programme deleted.'))}
  catch(e){warn(e.status===409?t('Rekod berkaitan dilindungi.','Linked records are protected.'):e.message);lock(false)}
 }
 return <dialog className="eps-dialog" ref={ref} aria-labelledby="eppr-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <h2 id="eppr-title"><Trash2/>{t('Padam Program','Delete Programme')}<button aria-label={t('Tutup','Close')} disabled={busy} onClick={()=>close()}><X/></button></h2>
  <div className="eps-body"><strong>{item.name} · {item.programmeCode}</strong>
   <p>{protectedItem?t('Rekod katalog atau tawaran dilindungi. Gunakan semakan katalog.','Catalogue records and offerings are protected. Use catalogue review.'):t('Padam program ini? Tindakan ini tidak boleh dibatalkan.','Delete this programme? This cannot be undone.')}</p>
   {error&&<p role="alert">{error}</p>}</div>
  <footer><button disabled={busy} onClick={()=>close()}>{t('Batal','Cancel')}</button>
   {protectedItem?<Link to={'/admin/catalogue?search='+encodeURIComponent(item.displayOfficialCode||item.name)}>{t('Buka katalog','Open catalogue')}</Link>:
    <button className="eps-danger" disabled={busy} onClick={remove}><Trash2/>{t('Padam','Delete')}</button>}</footer>
 </dialog>;
}
