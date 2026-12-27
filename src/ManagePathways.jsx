import {useEffect,useRef,useState} from 'react';
import {Layers,Search,Eye,Pencil,Trash2,Plus,X,Save,Share2,Split,GraduationCap} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {AdminPagination} from './AdminWorkspace';
import {comparePathwayProfile} from './pathwayCompare';
import './manage-pathways.css';

const endpoint='/admin/pathways';
const initial={search:'',type:'',status:'',sort:'pathwayId',page:1};
const size=4;
const profiles={PW001:'STPM',PW002:'MATRICULATION',PW003:'FOUNDATION',PW004:'DIPLOMA',PW005:'A_LEVEL'};
const profileOf=code=>Object.hasOwn(profiles,code)?profiles[code]:null;

export default function ManagePathways(){
 const {token}=useAuth(),[language]=useEducationLanguage();
 const t=(ms,en)=>language==='bm'?ms:en;
 const [rows,setRows]=useState([]),[query,setQuery]=useState(initial);
 const [state,setState]=useState('loading'),[revision,reload]=useState(0);
 const [modal,setModal]=useState(null),[notice,setNotice]=useState('');
 useEffect(()=>{
  let active=true;
  async function load(){
   setState('loading');
   const items=new Map();
   for(let page=1;active;page++){
    const result=await api(endpoint+'?limit=100&page='+page,{token});
    if(!active)return;
    for(const item of result.data)items.set(item.id,item);
    if(page>=result.pagination.pages)break;
   }
   setRows([...items.values()]);setState('ready');
  }
  load().catch(()=>{if(active)setState('failed')});
  return ()=>{active=false};
 },[revision,token]);
 useEffect(()=>{
  if(!notice)return;
  const timer=setTimeout(()=>setNotice(''),4000);
  return ()=>clearTimeout(timer);
 },[notice]);
 const names={ACTIVE:t('Aktif','Active'),INACTIVE:t('Tidak aktif','Inactive')};
 const titles=[t('Nama Laluan','Pathway Name'),t('Jenis Laluan','Pathway Type'),t('Penerangan','Description'),t('Tindakan','Actions')];
 const actions={view:t('Lihat','View'),edit:t('Edit','Edit'),delete:t('Padam','Delete')};
 const search=t('Cari laluan pendidikan…','Search education pathways…');
 const types=[...new Set(rows.map(r=>r.type))].sort();
 function filter(key,title,options){
  return <select aria-label={title} value={query[key]} onChange={e=>setQuery({...query,page:1,[key]:e.target.value})}>
   {Object.entries(options).map(([k,v])=><option key={k} value={k}>{v}</option>)}
  </select>;
 }
 const term=query.search.trim().toLowerCase();
 const matched=rows.filter(r=>(!query.type||r.type===query.type)&&(!query.status||r.status===query.status)&&
  [r.name,r.pathwayId,r.type,r.description].some(s=>s?.toLowerCase().includes(term)))
  .sort((a,b)=>query.sort==='recent'?b.updatedAt.localeCompare(a.updatedAt)||b.id-a.id:
    a[query.sort].localeCompare(b[query.sort],language==='bm'?'ms':'en',{numeric:true})||a.id-b.id);
 const pages=Math.max(1,Math.ceil(matched.length/size)),page=Math.min(query.page,pages),start=(page-1)*size;
 return <div className="epstudents ep-packages ep-routes">
  <header><img src="/images/pathways-hero.webp" alt=""/>
   <h1><Split/>{t('Urus','Manage')} <em>{t('Laluan Pendidikan','Education Pathways')}</em></h1>
   <p>{t('Urus laluan pendidikan selepas SPM dan penerangannya.','Manage post-SPM education pathways and their descriptions.')}</p>
  </header>
  <section className="eps-register">
   <div className="eps-heading">
    <h2><Layers/>{t('Laluan Pendidikan','Education Pathways')}</h2>
    <div>{filter('status','Status',{'':t('Semua status','All statuses'),...names})}
     {filter('type',titles[1],{'':t('Semua jenis','All types'),...Object.fromEntries(types.map(k=>[k,k]))})}</div>
   </div>
   <div className="eps-tools">
    <label><Search/><input type="search" aria-label={search} placeholder={search} value={query.search} onChange={e=>setQuery({...query,search:e.target.value,page:1})}/></label>
    {filter('sort',t('Susun','Sort'),{pathwayId:t('Kod laluan','Pathway code'),name:t('Nama A–Z','Name A–Z'),type:titles[1],recent:t('Terkini','Recently updated')})}
    <button className="eps-primary" onClick={()=>setModal({mode:'add',item:{}})}><Plus/>{t('Tambah Laluan','Add Pathway')}</button>
   </div>
   {notice&&<p role="status">{notice==='delete'?t('Laluan dipadam.','Pathway deleted.'):t('Laluan disimpan.','Pathway saved.')}</p>}
   <div className="eps-grid table-scroll" aria-busy={state==='loading'}>
    {state==='loading'?<p role="status">{t('Memuatkan laluan…','Loading pathways…')}</p>:state==='failed'?
     <p role="alert">{t('Laluan tidak dapat dimuatkan.','Unable to load pathways.')} <button onClick={()=>reload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></p>:
     !matched.length?<p>{t('Tiada laluan ditemui.','No pathways found.')} <button onClick={()=>setQuery(initial)}>{t('Set semula','Reset filters')}</button></p>:
     <table><thead><tr><th scope="col">No.</th>{titles.map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{matched.slice(start,start+size).map((item,i)=>{
       const key=profileOf(item.pathwayId);
       return <tr key={item.id}>
        <td>{start+i+1}.</td><td><div className="route-name">
         {key&&key!=='A_LEVEL'?<img alt="" src={'/images/pathways-'+key.toLowerCase()+'.webp'}/>:<GraduationCap/>}
         <strong>{item.name}{item.status==='INACTIVE'&&<small> · {names.INACTIVE}</small>}</strong></div></td>
        <td data-label={titles[1]}>{item.type}</td>
        <td data-label={titles[2]}><div className="route-description">{item.description||'—'}</div></td>
        <td><div className="eps-actions">{Object.entries({view:Eye,edit:Pencil,delete:Trash2}).map(([mode,Icon])=>
         <button key={mode} title={actions[mode]} aria-label={actions[mode]+' '+item.name} onClick={()=>setModal({mode,item})}><Icon/></button>)}</div></td>
       </tr>
      })}</tbody></table>}
   </div>
   {state==='ready'&&matched.length>0&&<footer><span>{t('Memaparkan','Showing')} {start+1}–{Math.min(start+size,matched.length)} {t('daripada','of')} {matched.length} {t('laluan',matched.length===1?'pathway':'pathways')}</span>
    <AdminPagination {...{page,pages}} onPage={page=>setQuery({...query,page})}/></footer>}
  </section>
  {modal&&<PathwayDialog {...modal} {...{token,t,names,titles,types,language}} close={()=>setModal(null)}
   saved={mode=>{setModal(null);setNotice(mode);reload(n=>n+1)}}/>}
 </div>;
}

function PathwayDialog({mode,item,token,t,names,titles,types,language,close,saved}){
 const ref=useRef(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const add=mode==='add',view=mode==='view',remove=mode==='delete';
 const title={add:t('Tambah Laluan Pendidikan','Add Education Pathway'),edit:t('Edit Laluan Pendidikan','Edit Education Pathway'),
  view:t('Butiran Laluan','Pathway Details'),delete:t('Padam Laluan','Delete Pathway')}[mode];
 const code=t('Kod Laluan','Pathway Code');
 const key=profileOf(item.pathwayId);
 const profile=key?comparePathwayProfile({key},null,language):null;
 useEffect(()=>{const node=ref.current;node.showModal();return ()=>node.close()},[]);
 async function submit(e){
  e.preventDefault();
  if(view||busy)return;
  const body=remove?undefined:Object.fromEntries(new FormData(e.currentTarget));
  if(mode==='edit'){
   for(const field of Object.keys(body)){
    if(body[field]===(item[field]??''))delete body[field];
   }
   if(!Object.keys(body).length){close();return;}
  }
  setBusy(true);setError('');
  try{
   await api(endpoint+(add?'':'/'+item.id),{token,method:add?'POST':remove?'DELETE':'PUT',body});
   saved(mode);
  }catch(e){
   setError(e.status===409?(remove?t('Laluan dilindungi atau masih digunakan. Nyahaktifkan melalui Edit.','Protected or linked pathway. Deactivate it via Edit instead.'):t('Kod laluan telah digunakan.','Pathway code already in use.')):
    e.status===422?t('Semak maklumat laluan.','Check pathway information.'):t('Permintaan gagal. Cuba lagi.','Request failed. Please retry.'));
   setBusy(false);
  }
 }
 return <dialog ref={ref} className="eps-dialog" aria-labelledby="route-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <form onSubmit={submit}>
   <h2 id="route-title"><Share2/>{title}<button type="button" disabled={busy} aria-label={t('Tutup','Close')} onClick={close}><X/></button></h2>
   <div className="eps-body">
    {remove?<p>{t('Padam laluan','Delete pathway')} <strong>{item.name} ({item.pathwayId})</strong>? {t('Tindakan ini tidak boleh dibatalkan.','This action cannot be undone.')}</p>:view?
     <dl>{[[titles[0],item.name],[code,item.pathwayId],[titles[1],item.type],[titles[2],item.description],['Status',names[item.status]],
       [t('Dikemas kini','Updated'),new Date(item.updatedAt).toLocaleString(t('ms-MY','en-MY'),{timeZone:'Asia/Kuala_Lumpur'})]].map(([label,value])=>
       <div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>:<>
     <label>{titles[0]}<input name="name" required pattern=".*\S.*" maxLength={120} defaultValue={item.name}/></label>
     <label>{code}<input name="pathwayId" required pattern=".*\S.*" maxLength={30} readOnly={!add} defaultValue={item.pathwayId}/></label>
     <label>{titles[1]}<input name="type" list="route-types" required pattern=".*\S.*" maxLength={80} defaultValue={item.type}/></label>
     <datalist id="route-types">{types.map(type=><option key={type} value={type}/>)}</datalist>
     <label>{titles[2]}<textarea rows={2} maxLength={10000} defaultValue={item.description||''} name="description"/></label>
     <label>Status<select name="status" defaultValue={item.status||'ACTIVE'}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    </>}
    {profile&&!remove&&<section className="route-guide">
     <p>{t('Panduan Banding Laluan · Rujukan sahaja','Compare Pathways guidance · Read only')}</p>
     {[[t('Kekuatan','Strengths'),profile.strengths],[t('Kelemahan','Weaknesses'),profile.weaknesses],[t('Cabaran','Challenges'),profile.challenges]].map(([label,value])=>
      <div key={label}><strong>{label}</strong><span>{value}</span></div>)}
    </section>}
    {error&&<p role="alert">{error}</p>}
   </div>
   <footer><button type="button" disabled={busy} onClick={close}>{view?t('Tutup','Close'):t('Batal','Cancel')}</button>
    {!view&&<button type="submit" disabled={busy} className={remove?'eps-danger':'eps-primary'}>{remove?<Trash2/>:<Save/>}{busy?'…':remove?t('Padam','Delete'):add?t('Simpan Laluan','Save Pathway'):t('Simpan Perubahan','Save Changes')}</button>}</footer>
  </form>
 </dialog>;
}
