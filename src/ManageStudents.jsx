import {useEffect,useRef,useState} from 'react';
import {Users,ClipboardList,Search,Eye,Pencil,Trash2,Plus,X,UserPen,Lock,Save,UserPlus} from 'lucide-react';
import {api,retryMessage} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {AdminPagination} from './AdminWorkspace';
import GuardianReviews from './GuardianReviews';
import './manage-students.css';

const limit=6;
const initial={page:1,search:'',assessment:'',sort:'newest',status:''};

export default function ManageStudents(){
 const {token}=useAuth(),[language]=useEducationLanguage();
 const bm=language==='bm', t=(ms,en)=>bm?ms:en;
 const date=value=>new Intl.DateTimeFormat(bm?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur',dateStyle:'medium'}).format(new Date(value));
 const [query,setQuery]=useState(initial),[result,setResult]=useState(null);
 const [loading,setLoading]=useState(true),[failure,setFailure]=useState(false);
 const [dialog,setDialog]=useState(null),[notice,setNotice]=useState('');
 function update(values){
  setLoading(true);setNotice('');setFailure(false);
  setQuery(old=>({...old,page:1,...values}));
 }
 useEffect(()=>{
  let active=true;
  const timer=setTimeout(async()=>{
   try{
    const params=new URLSearchParams({...query,directory:'true',limit});
    const data=await api('/admin/students?'+params,{token});
    if(!active)return;
    if(!data.pagination||!Array.isArray(data.data))throw Error();
    if(query.page>data.pagination.pages){update({page:data.pagination.pages});return;}
    setResult(data);setLoading(false);
   }catch{if(active){setFailure(true);setLoading(false);}}
  },180);
  return ()=>{active=false;clearTimeout(timer);};
 },[query,token]);
 const statuses={completed:t('Selesai','Completed'),draft:t('Sedang dijalankan','In Progress'),none:t('Belum mula','Not Started')};
 const columns=['No.',t('Nama Penuh','Full Name'),t('E-mel','Email'),t('Tarikh Daftar','Registered Date'),t('Keputusan Akademik','Academic Results'),t('Penilaian','Assessment'),t('Tindakan','Actions')];
 const actions={view:t('Lihat','View'),edit:t('Edit','Edit'),delete:t('Padam','Delete')};
 const account={ACTIVE:t('Aktif','Active'),INACTIVE:t('Tidak aktif','Inactive')};
 const total=result?.pagination.total||0,start=(query.page-1)*limit;
 const search=t('Cari nama atau e-mel…','Search by name or email…');
 function filter(key,label,items){
  return <select aria-label={label} value={query[key]} onChange={e=>update({[key]:e.target.value})}>
   {Object.entries(items).map(([id,value])=><option key={id} value={id}>{value}</option>)}
  </select>;
 }
 return <div className="epstudents">
  <header><img src="/images/manage-students.webp" alt=""/>
   <h1><Users/>{t('Urus','Manage')} <em>{t('Pelajar','Students')}</em></h1>
   <p>{t('Lihat dan urus akaun pelajar berdaftar.','View and manage registered student accounts.')}</p>
  </header>
  <GuardianReviews token={token} t={t} bm={bm}/>
  <section className="eps-register">
   <div className="eps-heading"><h2><ClipboardList/>{t('Rekod Pelajar','Student Records')}</h2>
    {filter('status',t('Status akaun','Account status'),{'':t('Semua akaun','All accounts'),...account})}
   </div>
   <div className="eps-tools">
    <label><Search/><input type="search" aria-label={search} placeholder={search} value={query.search} onChange={e=>update({search:e.target.value})}/></label>
    {filter('assessment',columns[5],{'':t('Semua status penilaian','All Assessment Status'),...statuses})}
    {filter('sort',t('Susun','Sort'),{newest:t('Terbaharu','Newest First'),oldest:t('Terlama','Oldest First'),name:t('Nama A–Z','Name A–Z')})}
    <button className="eps-primary" onClick={()=>setDialog({mode:'add',item:{}})}><Plus/>{t('Tambah Pelajar','Add Student')}</button>
   </div>
   {notice&&<p role="status">{notice}</p>}
   <div className="eps-grid table-scroll" aria-busy={loading}>
   {loading?<p role="status">{t('Memuatkan pelajar…','Loading students…')}</p>:failure?
    <p role="alert">{t('Rekod tidak dapat dimuatkan.','Unable to load records.')} <button onClick={()=>update(query)}>{t('Cuba lagi','Retry')}</button></p>:
    !total?<p>{t('Tiada rekod pelajar ditemui.','No student records found.')} <button onClick={()=>update(initial)}>{t('Set semula','Reset filters')}</button></p>:
    <table><thead><tr>{columns.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{result.data.map((item,i)=><tr key={item.id}>
     <td>{start+i+1}.</td><td>{item.name}{item.status==='INACTIVE'&&<small> · {account.INACTIVE}</small>}</td>
     <td className="eps-email">{item.email.split(/(?=@)/).map((part,index)=><bdi key={index}>{index>0&&<wbr/>}{part}</bdi>)}</td>
     <td data-label={columns[3]}>{date(item.createdAt)}</td>
     <td data-label={columns[4]}>{item.subjectCount} {t('subjek',item.subjectCount===1?'subject':'subjects')}</td>
     <td data-label={columns[5]}><span className={'eps-'+item.assessment}>{statuses[item.assessment]}</span></td>
     <td><div className="eps-actions">{Object.entries({view:Eye,edit:Pencil,delete:Trash2}).map(([mode,Icon])=>
      <button key={mode} title={actions[mode]} aria-label={actions[mode]+' '+item.name} onClick={()=>setDialog({mode,item})}><Icon/></button>)}</div></td>
    </tr>)}</tbody></table>}
   </div>
   {!loading&&!failure&&total>0&&<footer><span>{t('Memaparkan','Showing')} {start+1}–{start+result.data.length} {t('daripada','of')} {total} {t('pelajar',total===1?'student':'students')}</span>
    <AdminPagination page={query.page} pages={result.pagination.pages} onPage={page=>update({page})}/></footer>}
  </section>
  {dialog&&<StudentDialog {...dialog} {...{token,t,date,account,columns,statuses}} close={()=>setDialog(null)}
   saved={message=>{setDialog(null);update(query);setNotice(message);}}/>}
 </div>;
}

function StudentDialog({mode,item,token,t,date,account,columns,statuses,close,saved}){
 const ref=useRef(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const view=mode==='view',remove=mode==='delete',add=mode==='add';
 const [email,setEmail]=useState(item.email||'');
 useEffect(()=>{
  const node=ref.current;node.showModal();
  return ()=>node.close();
 },[]);
 const [Icon,title]={
  add:[UserPlus,t('Tambah Pelajar','Add Student')],edit:[UserPen,t('Edit Pelajar','Edit Student')],
  view:[Eye,t('Butiran Pelajar','Student Details')],delete:[Trash2,t('Padam Pelajar','Delete Student')]
 }[mode];
 async function submit(e){
  e.preventDefault();
  if(view||busy)return;
  const body=Object.fromEntries(new FormData(e.currentTarget));
  if(!body.password)delete body.password;
  if(!add)for(const key of Object.keys(body))if(body[key]===(item[key]??''))delete body[key];
  setBusy(true);setError('');
  try{
   await api('/admin/students'+(add?'':'/'+item.id),{token,method:add?'POST':remove?'DELETE':'PUT',body:remove?undefined:body});
   saved(remove?t('Pelajar dipadam.','Student deleted.'):t('Maklumat pelajar disimpan.','Student saved.'));
  }catch(e){
   setError(e.status===429?retryMessage(t,e.retryAfter):remove&&e.status===409?t('Rekod tersimpan dilindungi. Nyahaktifkan akaun sebagai ganti.','Saved records are protected. Deactivate this account instead.'):
    e.code==='EMAIL_CHANGE_FAILED'?t('Semak e-mel dan kata laluan pentadbir.','Check email and administrator password.'):
    e.status===409?t('E-mel sudah digunakan.','Email already in use.'):e.status===422?t('Semak nama, e-mel dan kata laluan.','Check name, email and password.'):e.message);
   setBusy(false);
  }
 }
 const password=t('Kata laluan','Password');
 return <dialog className="eps-dialog" ref={ref} aria-labelledby="eps-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <form onSubmit={submit}>
   <h2 id="eps-title"><Icon/>{title}<button type="button" aria-label={t('Tutup','Close')} disabled={busy} onClick={close}><X/></button></h2>
   <div className="eps-body">
    {remove?<p>{t('Padam akaun','Delete account')} <strong>{item.name} ({item.email})</strong>? {t('Tindakan ini tidak boleh dibatalkan.','This cannot be undone.')}</p>:
     view?<dl>{[[columns[1],item.name],[columns[2],item.email],[t('Telefon','Phone'),item.phone],[t('ID Pelajar','Student ID'),item.studentProfile?.studentId],
       [t('Tingkatan / Kelas','Form / Class'),item.studentProfile?.formClass],['Status',account[item.status]],[columns[3],date(item.createdAt)],
       [columns[4],item.subjectCount+' '+t('subjek','subjects')],[columns[5],statuses[item.assessment]]].map(([label,value])=>
       <div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>:<>
     <label>{columns[1]}<input name="name" defaultValue={item.name} required maxLength={120} pattern=".*\S.*"/></label>
     <label>{columns[2]}<input type="email" name="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={191} required/></label>
     {!add&&email.trim().toLowerCase()!==item.email.toLowerCase()&&<label>{t('Kata laluan anda','Your password')}
      <input type="password" name="currentPassword" autoComplete="current-password" required maxLength={72}/>
      <small>{t('Sahkan dengan kata laluan pentadbir semasa.','Confirm with your current admin password.')}</small></label>}
     <label>{t('Peranan','Role')}<span><Lock/>{t('Pelajar','Student')}</span>
      <small>{t('Peranan akaun tidak boleh diubah di sini.','Account role cannot be changed here.')}</small></label>
     {add&&<label>{password}<input name="password" type="password" minLength={8} required autoComplete="new-password"/></label>}
     <details><summary>{t('Telefon dan status','Phone and status')}{!add&&' · '+password}</summary>
      <label>{t('Telefon','Phone')}<input name="phone" defaultValue={item.phone??''} maxLength={30}/></label>
      <label>Status<select name="status" defaultValue={item.status||'ACTIVE'}>{Object.entries(account).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {!add&&<label>{password}<input name="password" type="password" minLength={8} autoComplete="new-password" placeholder={t('Kosongkan untuk kekal','Leave blank to keep')}/></label>}
     </details>
    </>}
    {error&&<p role="alert">{error}</p>}
   </div>
   <footer><button disabled={busy} type="button" onClick={close}>{view?t('Tutup','Close'):t('Batal','Cancel')}</button>
    {!view&&<button disabled={busy} className={remove?'eps-danger':'eps-primary'} type="submit">{remove?<Trash2/>:<Save/>}{busy?'…':remove?t('Padam','Delete'):add?title:t('Simpan Perubahan','Save Changes')}</button>}</footer>
  </form>
 </dialog>;
}
