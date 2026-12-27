import {useEffect,useRef,useState} from 'react';
import {Layers,Search,Eye,Pencil,Trash2,Plus,X,Lock,Save} from 'lucide-react';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {AdminPagination} from './AdminWorkspace';
import {PACKAGE_FIELDS,fieldName} from '../shared/roadmap';
import './manage-packages.css';

const endpoint='/admin/subject-packages';
const fields=code=>Object.hasOwn(PACKAGE_FIELDS,code)?PACKAGE_FIELDS[code]:[];
const initial={search:'',field:'',status:'',sort:'packageId',page:1};
const size=6;

export default function ManagePackages(){
 const {token}=useAuth(),[language]=useEducationLanguage();
 const t=(bm,en)=>language==='bm'?bm:en;
 const [rows,setRows]=useState([]),[query,setQuery]=useState(initial);
 const [state,setState]=useState('loading'),[revision,reload]=useState(0);
 const [modal,setModal]=useState(null),[notice,setNotice]=useState('');
 useEffect(()=>{
  if(!notice)return;
  const timer=setTimeout(()=>setNotice(''),4000);
  return ()=>clearTimeout(timer);
 },[notice]);
 useEffect(()=>{
  let active=true;
  async function load(){
   setState('loading');
   // The existing list is paged. Apply field and subject filters to all packages.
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

 const label=key=>fieldName(key,language);
 const fieldText=code=>fields(code).map(label).join(', ')||t('Belum dipetakan','Not mapped');
 const names={ACTIVE:t('Aktif','Active'),INACTIVE:t('Tidak aktif','Inactive')};
 const titles=[t('Nama Pakej','Package Name'),t('Bidang','Field'),t('Tahap','Level'),t('Mata Pelajaran','Subjects'),t('Tindakan','Actions')];
 const actions={view:t('Lihat','View'),edit:t('Edit','Edit'),delete:t('Padam','Delete')};
 const search=t('Cari pakej mata pelajaran…','Search subject packages…');
 function filter(key,title,values){
  return <select aria-label={title} value={query[key]} onChange={e=>setQuery({...query,page:1,[key]:e.target.value})}>
   {Object.entries(values).map(([k,v])=><option key={k} value={k}>{v}</option>)}
  </select>;
 }
 const matched=rows.filter(row=>
  (!query.status||row.status===query.status)&&
  (!query.field||(query.field==='unmapped'?!fields(row.packageId).length:fields(row.packageId).includes(query.field)))&&
  [row.packageId,row.name,row.description,row.formLevel,...row.subjects].some(s=>s?.toLowerCase().includes(query.search.trim().toLowerCase()))
 ).sort((a,b)=>query.sort==='recent'?b.updatedAt.localeCompare(a.updatedAt)||b.id-a.id:a[query.sort].localeCompare(b[query.sort],language==='bm'?'ms':'en',{numeric:true})||a.id-b.id);
 const pages=Math.max(1,Math.ceil(matched.length/size)),page=Math.min(query.page,pages),start=(page-1)*size;
 const fieldOptions=[...new Set(rows.flatMap(row=>fields(row.packageId)))];
 return <div className="epstudents ep-packages">
  <header><img src="/images/subject-packages.webp" alt=""/>
   <h1><Layers/>{t('Urus','Manage')} <em>{t('Pakej Subjek','Subject Packages')}</em></h1>
   <p>{t('Urus pakej subjek Tingkatan 4/5 untuk perancangan laluan pelajar.','Maintain Form 4/5 subject package information for student pathway planning.')}</p>
  </header>
  <section className="eps-register">
   <div className="eps-heading">
    <h2><Layers/>{t('Pakej Subjek','Subject Packages')}</h2>
    <div>{filter('status','Status',{'':t('Semua status','All statuses'),...names})}
     {filter('sort',t('Susun','Sort'),{packageId:t('Kod pakej','Package code'),name:t('Nama A–Z','Name A–Z'),recent:t('Terkini','Recently updated')})}</div>
   </div>
   <div className="eps-tools">
    <label><Search/><input type="search" aria-label={search} placeholder={search} value={query.search} onChange={e=>setQuery({...query,search:e.target.value,page:1})}/></label>
    {filter('field',titles[1],{'':t('Semua bidang','All Fields'),...Object.fromEntries(fieldOptions.map(k=>[k,label(k)])),unmapped:fieldText('')})}
    <button className="eps-primary" onClick={()=>setModal({mode:'add',item:{}})}><Plus/>{t('Tambah Pakej','Add Package')}</button>
   </div>
   {notice&&<p role="status">{notice==='delete'?t('Pakej dipadam.','Package deleted.'):t('Pakej disimpan.','Package saved.')}</p>}
   <div className="eps-grid table-scroll" aria-busy={state==='loading'}>
    {state==='loading'?<p role="status">{t('Memuatkan pakej…','Loading packages…')}</p>:state==='failed'?
     <p role="alert">{t('Pakej tidak dapat dimuatkan.','Unable to load packages.')} <button onClick={()=>reload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></p>:
     !matched.length?<p>{t('Tiada pakej ditemui.','No packages found.')} <button onClick={()=>setQuery(initial)}>{t('Set semula','Reset filters')}</button></p>:
     <table><thead><tr><th scope="col">No.</th>{titles.map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{matched.slice(start,start+size).map((item,i)=><tr key={item.id}>
       <td>{start+i+1}.</td><td>{item.name}{item.status==='INACTIVE'&&<small> · {names.INACTIVE}</small>}</td>
       <td data-label={titles[1]}>{fieldText(item.packageId)}</td>
       <td data-label={titles[2]}>{item.formLevel==='Form 4 – Form 5'?t('Tingkatan 4/5','Form 4/5'):item.formLevel}</td>
       <td data-label={titles[3]}>{item.subjects.join(', ')}</td>
       <td><div className="eps-actions">{Object.entries({view:Eye,edit:Pencil,delete:Trash2}).map(([mode,Icon])=>
        <button key={mode} title={actions[mode]} aria-label={actions[mode]+' '+item.name} onClick={()=>setModal({mode,item})}><Icon/></button>)}</div></td>
      </tr>)}</tbody></table>}
   </div>
   {state==='ready'&&matched.length>0&&<footer><span>{t('Memaparkan','Showing')} {start+1}–{Math.min(start+size,matched.length)} {t('daripada','of')} {matched.length} {t('pakej',matched.length===1?'package':'packages')}</span>
    <AdminPagination {...{page,pages}} onPage={page=>setQuery({...query,page})}/></footer>}
  </section>
  {modal&&<PackageDialog {...modal} {...{token,t,names,titles,fieldText}} close={()=>setModal(null)}
   saved={message=>{setModal(null);setNotice(message);reload(n=>n+1)}}/>}
 </div>;
}

function PackageDialog({mode,item,token,t,names,titles,fieldText,close,saved}){
 const ref=useRef(null),input=useRef(null);
 const [subjects,setSubjects]=useState(item.subjects||[]),[code,setCode]=useState(item.packageId||'');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const add=mode==='add',view=mode==='view',remove=mode==='delete';
 const level=item.formLevel||'Form 4 – Form 5';
 const title={add:t('Tambah Pakej Subjek','Add Subject Package'),edit:t('Edit Pakej Subjek','Edit Subject Package'),
  view:t('Butiran Pakej','Package Details'),delete:t('Padam Pakej','Delete Package')}[mode];
 const codeLabel=t('Kod Pakej','Package Code'),desc=t('Penerangan','Description'),adding=t('Tambah subjek','Add subject');
 useEffect(()=>{const node=ref.current;node.showModal();return ()=>node.close()},[]);
 function includeSubject(){
  const value=input.current.value.trim();
  if(!value||subjects.length>=100||subjects.some(s=>s.toLowerCase()===value.toLowerCase())){
   setError(t('Masukkan subjek berbeza. Maksimum 100 subjek.','Enter a distinct subject. Maximum 100 subjects.'));
   input.current.focus();return;
  }
  setSubjects([...subjects,value]);input.current.value='';input.current.focus();setError('');
 }
 async function submit(e){
  e.preventDefault();
  if(view||busy)return;
  if(!remove&&input.current.value.trim()){
   setError(t('Tekan + untuk menambah subjek dahulu.','Press + to add the pending subject first.'));input.current.focus();return;
  }
  if(!remove&&!subjects.length){
   setError(t('Tambah sekurang-kurangnya satu subjek.','Add at least one subject.'));input.current.focus();return;
  }
  const body=remove?undefined:{...Object.fromEntries(new FormData(e.currentTarget)),subjects,formLevel:level};
  setBusy(true);setError('');
  try{
   await api(endpoint+(add?'':'/'+item.id),{token,method:add?'POST':remove?'DELETE':'PUT',body});
   saved(mode);
  }catch(e){
   setError(e.status===409?(remove?t('Pakej digunakan oleh laluan atau cadangan. Nyahaktifkan pakej melalui Edit.','Package used by a roadmap mapping or recommendation. Deactivate it via Edit instead.'):t('Kod pakej telah digunakan.','Package code is already in use.')):
    e.status===422?t('Semak maklumat pakej.','Check package information.'):t('Permintaan gagal. Cuba lagi.','Request failed. Please retry.'));
   setBusy(false);
  }
 }
 return <dialog ref={ref} className="eps-dialog" aria-labelledby="pkg-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <form onSubmit={submit}>
   <h2 id="pkg-title"><Layers/>{title}<button type="button" disabled={busy} aria-label={t('Tutup','Close')} onClick={close}><X/></button></h2>
   <div className="eps-body">
    {remove?<p>{t('Padam pakej','Delete package')} <strong>{item.name} ({code})</strong>? {t('Tindakan ini tidak boleh dibatalkan.','This action cannot be undone.')}</p>:view?
     <dl>{[[titles[0],item.name],[codeLabel,code],[titles[1],fieldText(code)],[titles[2],level],[desc,item.description],[titles[3],subjects.join(', ')],['Status',names[item.status]],
       [t('Dikemas kini','Updated'),new Date(item.updatedAt).toLocaleString(t('ms-MY','en-MY'),{timeZone:'Asia/Kuala_Lumpur'})]].map(([key,value])=>
       <div key={key}><dt>{key}</dt><dd>{value||'—'}</dd></div>)}</dl>:<>
     <label>{titles[0]}<input name="name" required pattern=".*\S.*" maxLength={120} defaultValue={item.name}/></label>
     <label>{codeLabel}<input name="packageId" required pattern=".*\S.*" maxLength={30} readOnly={!add&&!!fields(item.packageId).length} value={code} onChange={e=>setCode(e.target.value)}/></label>
     <label>{titles[1]}<output>{fieldText(code.trim())}</output></label>
     <label>{titles[2]}<span><Lock/>{level}</span></label>
     <label>{desc}<textarea rows={2} maxLength={10000} defaultValue={item.description||''} placeholder={t('Pilihan','Optional')} name="description"/></label>
     <div className="pkg-subjects"><strong>{titles[3]}</strong>
      <div>{subjects.map((s,i)=><button key={i} type="button" aria-label={t('Buang ','Remove ')+s} onClick={()=>setSubjects(subjects.filter((_,j)=>j!==i))}>{s}<X/></button>)}
       <div><input ref={input} aria-label={adding} placeholder={adding+'…'} maxLength={200} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();includeSubject()}}}/>
        <button type="button" className="eps-primary" aria-label={adding} onClick={includeSubject}><Plus/></button></div>
      </div>
     </div>
     <label>Status<select name="status" defaultValue={item.status||'ACTIVE'}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    </>}
    {error&&<p role="alert">{error}</p>}
   </div>
   <footer><button type="button" disabled={busy} onClick={close}>{view?t('Tutup','Close'):t('Batal','Cancel')}</button>
    {!view&&<button type="submit" disabled={busy} className={remove?'eps-danger':'eps-primary'}>{remove?<Trash2/>:<Save/>}{busy?'…':remove?t('Padam','Delete'):t('Simpan Pakej','Save Package')}</button>}</footer>
  </form>
 </dialog>;
}
