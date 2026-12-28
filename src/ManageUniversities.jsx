import {useSearchParams} from 'react-router-dom';
import {useEffect,useState,useRef} from 'react';
import {Landmark,Layers,Search,Plus,Eye,Pencil,Trash2,ExternalLink,X} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {AdminPagination} from './AdminWorkspace';
import UniversityForm from './UniversityForm';
import {universityAsset} from './universityAssets';
import './manage-universities.css';

const base='/admin/universities';
const defaults={search:'',status:'',sort:'id',page:1,size:4};
export default function ManageUniversities(){
 const {token}=useAuth(),[language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [rows,load]=useState(null),[failed,fail]=useState(false),[revision,retry]=useState(0);
 const [query,set]=useState(defaults),[screen,open]=useState(null),[notice,notify]=useState('');
 const position=useRef(0);
 const [params,change]=useSearchParams();
 useEffect(()=>{
  if(!rows||!params.has('general'))return;
  const item=rows.find(u=>u.id===Number(params.get('general')));
  if(item)open({mode:'edit',item:{...item,general:true}});
  change({},{replace:true});
 },[rows,params,change]);
 useEffect(()=>{
  let active=true;
  fail(false);
  api(base+'?limit=100',{token}).then(({data})=>{if(active)load(data)}).catch(()=>{if(active)fail(true)});
  return ()=>{active=false};
 },[token,revision]);
 const names={view:t('Lihat','View'),edit:t('Edit','Edit'),add:t('Tambah','Add'),delete:t('Padam','Delete')};
 const uni=t('Universiti','University'),detail=screen&&screen.mode!=='delete';
 function show(mode,item={}){
  position.current=window.scrollY;
  notify('');open({mode,item});
  if(mode!=='delete')window.scrollTo(0,0);
 }
 function close(message){
  open(null);
  if(message){notify(message);load(null);retry(n=>n+1)}
  requestAnimationFrame(()=>window.scrollTo(0,position.current));
 }
 const term=query.search.trim().toLowerCase();
 const filtered=(rows||[]).filter(u=>(!query.status||u.status===query.status)&&
  [u.name,u.universityCode,u.location,u.state,u.website].some(s=>s?.toLowerCase().includes(term)))
  .sort((a,b)=>query.sort==='id'?a.id-b.id:query.sort==='count'?b.programmes.length-a.programmes.length:a[query.sort].localeCompare(b[query.sort]));
 const {size}=query,pages=Math.max(1,Math.ceil(filtered.length/size)),page=Math.min(query.page,pages),start=(page-1)*size;
 const bind=key=>({value:query[key],onChange:e=>set({...query,page:1,[key]:key==='size'?Number(e.target.value):e.target.value})});
 const titles=['No.',uni,t('Singkatan','Abbreviation'),t('Kampus Utama','Main Campus'),t('Laman Web','Website'),t('Tindakan','Actions')];
 const search=t('Cari universiti…','Search university…');
 return <div className="epstudents ep-packages ep-programmes ep-unis">
  <header><img alt="" src={'/images/admin-university-'+(detail?'edit':'hero')+'.webp'}/>
   <h1><Landmark/>{detail?names[screen.mode]:t('Urus','Manage')} <em>{detail?uni:t('Universiti','Universities')}</em></h1>
   <p>{detail?t('Maklumat universiti dan syarat kemasukan am.','University information and general admission requirements.'):t('Urus profil universiti dan maklumat kemasukan am.','Maintain university profiles and general admission information.')}</p>
  </header>
  {detail?<UniversityForm item={{...screen.item,view:screen.mode==='view'}} token={token} used={rows.map(r=>r.universityCode)} onSaved={close} onClose={()=>close()}/>:<>
   <section className="eps-register">
    <div className="eps-heading"><h2><Layers/>{t('Rekod Universiti','University Records')}</h2>
     <div><select aria-label="Status" {...bind('status')}><option value="">{t('Semua status','All statuses')}</option><option value="ACTIVE">{t('Aktif','Active')}</option><option value="INACTIVE">{t('Tidak aktif','Inactive')}</option></select>
     <select aria-label={t('Susun','Sort')} {...bind('sort')}><option value="id">{t('Susunan asal','Default order')}</option><option value="name">{t('Nama A–Z','Name A–Z')}</option><option value="universityCode">{titles[2]}</option><option value="count">{t('Program terbanyak','Most programmes')}</option></select></div>
    </div>
    <div className="eps-tools"><label><Search/><input type="search" placeholder={search} aria-label={search} {...bind('search')}/></label>
     <button className="eps-primary" disabled={!rows} onClick={()=>show('add')}><Plus/>{names.add} {uni}</button></div>
    {notice&&<p role="status">{notice}</p>}
    <div className="eps-grid table-scroll" aria-busy={!rows&&!failed}>
     {failed?<p role="alert">{t('Gagal memuatkan universiti.','Unable to load universities.')} <button onClick={()=>retry(n=>n+1)}>{t('Cuba lagi','Retry')}</button></p>:
      !rows?<p role="status">{t('Memuatkan…','Loading…')}</p>:!filtered.length?<p>{t('Tiada universiti ditemui.','No universities found.')} <button onClick={()=>set(defaults)}>{t('Set semula','Reset filters')}</button></p>:
      <table><thead><tr>{titles.map(v=><th scope="col" key={v}>{v}</th>)}</tr></thead>
       <tbody>{filtered.slice(start,start+size).map((u,i)=><tr key={u.id}>
        <td>{start+i+1}.</td><td><div className="eppr-name">{universityAsset(u.universityCode)&&<img src={universityAsset(u.universityCode).logo} alt=""/>}
         <strong>{u.name}<small>{u.programmes.length} {t('program','programmes')}{u.status!=='ACTIVE'&&t(' · Tidak aktif',' · Inactive')}</small></strong></div></td>
        <td data-label={titles[2]}>{u.universityCode}</td><td data-label={titles[3]}>{[u.location,u.state].filter(Boolean).join(', ')}</td>
        <td>{/^https?:\/\//i.test(u.website)?<a className="uni-link" href={u.website} target="_blank" rel="noreferrer">{t('Layari Laman','Visit Website')} <ExternalLink size={16}/></a>:'—'}</td>
        <td><div className="eps-actions">{Object.entries({view:Eye,edit:Pencil,delete:Trash2}).map(([mode,Icon])=>
         <button key={mode} title={names[mode]} aria-label={names[mode]+' '+u.name} onClick={()=>show(mode,u)}><Icon/></button>)}</div></td>
       </tr>)}</tbody></table>}
    </div>
    {!!filtered.length&&<footer><span>{t('Memaparkan','Showing')} {start+1}–{Math.min(start+size,filtered.length)} {t('daripada','of')} {filtered.length} {t('universiti',filtered.length===1?'university':'universities')}</span>
     <select aria-label={t('Saiz halaman','Page size')} {...bind('size')}>{[2,4,10].map(n=><option key={n} value={n}>{n} {t('setiap halaman','per page')}</option>)}</select>
     <AdminPagination {...{page,pages}} onPage={page=>set({...query,page})}/></footer>}
   </section>
   {screen&&<DeleteUniversity {...{token,t,close}} item={screen.item}/>}
  </>}
 </div>;
}

function DeleteUniversity({token,t,close,item}){
 const ref=useRef(null),[busy,lock]=useState(false),[error,warn]=useState('');
 useEffect(()=>{ref.current.showModal()},[]);
 async function remove(){
  lock(true);
  try{await api(base+'/'+item.id,{token,method:'DELETE'});close(t('Universiti dipadam.','University deleted.'))}
  catch(e){warn(e.status===409?t('Rekod masih digunakan. Nyahaktifkan universiti ini.','Record in use. Deactivate it instead.'):e.message);lock(false)}
 }
 const blocked=item.programmes.length>0||item.entryRequirements?.length>0;
 return <dialog className="eps-dialog" ref={ref} aria-labelledby="uni-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <h2 id="uni-title">{t('Padam Universiti','Delete University')}<button aria-label={t('Tutup','Close')} disabled={busy} onClick={()=>close()}><X/></button></h2>
  <div className="eps-body"><strong>{item.name}</strong><p>{blocked?t('Rekod dilindungi oleh program atau syarat kemasukan. Nyahaktifkan universiti ini untuk mengekalkan pautan.','Linked programmes or admission requirements protect this record. Deactivate the university instead.'):t('Padam rekod ini secara kekal?','Permanently delete this record?')}</p>{error&&<p role="alert">{error}</p>}</div>
  <footer><button disabled={busy} onClick={()=>close()}>{t('Batal','Cancel')}</button>{!blocked&&<button className="eps-danger" disabled={busy} onClick={remove}><Trash2/>{t('Padam','Delete')}</button>}</footer>
 </dialog>;
}
