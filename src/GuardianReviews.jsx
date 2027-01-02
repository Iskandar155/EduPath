import {useEffect,useRef,useState} from 'react';
import {ChevronDown,RefreshCw,ShieldCheck,X} from 'lucide-react';
import {api,retryMessage} from './api';

const path='/admin/students/guardian-consent';
export default function GuardianReviews({token,t,bm}){
  const [open,setOpen]=useState(false),[refresh,reload]=useState(0);
  const [result,setResult]=useState(null),[dialog,setDialog]=useState(null),[message,setMessage]=useState('');
  useEffect(()=>{
    let live=true;
    api(path,{token}).then(data=>{if(live)setResult(data);}).catch(()=>{if(live)setResult({error:true});});
    return ()=>{live=false;};
  },[refresh,token]);
  const count=result?.requests?.length;
  function refreshQueue(){setMessage('');setResult(null);reload(n=>n+1);}
  const title=t('Persetujuan Penjaga','Guardian Consent');
  const verify=t('Sahkan','Verify'),reject=t('Tolak','Reject');
  const stamp=value=>new Intl.DateTimeFormat(bm?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur',
    dateStyle:'medium',timeStyle:'short'}).format(new Date(value))+' MYT';
  return <section className="eps-register eps-guardian">
    <div className="eps-heading">
      <h2><button type="button" aria-expanded={open} aria-controls="guardian-requests"
        onClick={()=>{if(!open)refreshQueue();setOpen(!open);}}>
        <ShieldCheck aria-hidden="true"/>{title}
        {count>0&&<span className="eps-pending" aria-label={t(count+' menunggu',count+' pending')}>{count}</span>}
        <ChevronDown aria-hidden="true"/>
      </button></h2>
    </div>
    <div id="guardian-requests" hidden={!open}>
      <div className="eps-review-tools">
        <strong>{t('Permohonan menunggu','Pending requests')}</strong>
        <button type="button" onClick={refreshQueue} disabled={!result}><RefreshCw aria-hidden="true"/>{t('Muat semula','Refresh')}</button>
      </div>
      {message&&<p role="status">{message}</p>}
      {!result?<p role="status">{t('Memuatkan…','Loading…')}</p>:result.error?
        <p role="alert">{t('Gagal memuatkan permohonan. Cuba muat semula.','Could not load requests. Try Refresh.')}</p>:
        !result.available?<p>{t('Pengesahan Ollama tidak tersedia.','Ollama verification is unavailable.')}</p>:
        !result.requests.length?<p>{t('Tiada permohonan menunggu pengesahan.','No pending requests.')}</p>:
        open&&result.requests.map(item=><div className="eps-review-row" key={item.requestId}>
          <div><strong>{item.name}</strong><div>{item.email}</div>
            <small>{t('Menunggu sejak','Pending since')} {stamp(item.submittedAt)}</small></div>
          <button className="eps-primary" onClick={()=>setDialog({item,action:'verify'})}>{verify}</button>
          <button onClick={()=>setDialog({item,action:'reject'})}>{reject}</button>
        </div>)}
    </div>
    {dialog&&<ReviewDialog {...dialog} token={token} t={t} close={()=>setDialog(null)}
      label={dialog.action==='verify'?verify:reject} saved={status=>{
        setDialog(null);setResult(null);reload(n=>n+1);
        setMessage(status==='VERIFIED'?t('Disahkan. Pelajar perlu bersetuju dengan kata laluan sendiri.',
          'Verified. The student must still agree with their own password.'):t('Permohonan ditolak. AI kekal tidak aktif.','Request rejected. AI remains off.'));
      }}/>}
  </section>;
}

function ReviewDialog({token,item,action,t,label,close,saved}){
  const ref=useRef(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const verify=action==='verify';
  useEffect(()=>{const node=ref.current;node.showModal();return ()=>node.close();},[]);
  const attestations=[
    ['identityChecked',t('Identiti, umur dan kawalan e-mel pelajar telah disahkan.','I checked the student’s identity, age and control of the registered email.')],
    ['guardianIdentityChecked',t('Saya mengesahkan identiti penjaga secara bersemuka.','I verified the guardian’s identity in person.')],
    ['parentalResponsibilityChecked',t('Saya mengesahkan hak penjagaan secara bebas.','I independently verified parental responsibility.')],
    ['guardianConfirmedInPerson',t('Penjaga mengesahkan permohonan dan kebenaran ini selepas menyemak notis bersama pelajar.',
      'The guardian confirmed this request and permission in person after reviewing the notice with the student.')]
  ];
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const form=new FormData(e.currentTarget);
    const body={action,requestId:item.requestId,currentPassword:form.get('currentPassword')};
    if(verify){
      for(const [key] of attestations)body[key]=form.has(key);
      body.notice=item.notice;
      body.verifiedBirthDate=form.get('dob');
      body.expiresAt=new Date(form.get('expiry')+'T23:59:59+08:00').toISOString();
    }
    setBusy(true);setError('');
    try{
      const result=await api(path+'/'+item.studentId,{token,method:'POST',body});
      saved(result.status);
    }catch(err){
      setError(err.status===429?retryMessage(t,err.retryAfter):err.status===409?
        t('Permohonan berubah. Tutup dan muat semula.','Request changed. Close and refresh.'):err.status===403?
        t('Semak kata laluan pentadbir.','Check your administrator password.'):err.status===422?
        t('Semak tarikh, notis dan pengesahan.','Check dates, notice and confirmations.'):
        t('Keputusan belum disahkan. Muat semula sebelum mencuba lagi.','Decision not confirmed. Refresh before retrying.'));
      setBusy(false);
    }
  }
  return <dialog className={'eps-dialog eps-review-dialog'+(verify?'':' eps-reject')} ref={ref} aria-labelledby="guardian-title"
    onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <form onSubmit={submit}>
      <h2 id="guardian-title"><ShieldCheck/>{verify?t('Sahkan persetujuan penjaga','Verify guardian consent'):t('Tolak permohonan','Reject request')}<button type="button" aria-label={t('Tutup','Close')} disabled={busy} onClick={close}><X/></button></h2>
      <div className="eps-body">
        <div className="eps-review-id"><strong>{item.name}</strong><div>{item.email}</div></div>
        {verify?<><p className="eps-review-notice"><a href="/privacy/guardian" target="_blank" rel="noreferrer">{t('Notis penjaga','Guardian notice')}</a> · {item.notice}</p>
          <fieldset><legend>{t('Semakan bersemuka','In-person checks')}</legend>
          <p>{t('Sahkan hanya jika pemprosesan dibenarkan untuk umur ini.','Verify only if processing is permitted for this age group.')}</p>
          {attestations.map(([key,text])=><label key={key} className="eps-review-check"><input type="checkbox" required name={key}/>{text}</label>)}
          </fieldset>
          <div className="eps-review-dates">
          <label>{t('Tarikh lahir pelajar','Student birth date')}<input type="date" required name="dob"/></label>
          <label>{t('Sah hingga','Valid through')} (MYT)<input type="date" required name="expiry"/></label>
          </div>
        </>:<p>{t('Tolak permohonan ini? Akaun pelajar tidak dipadam.','Reject this request? The student account will not be deleted.')}</p>}
        <label>{t('Kata laluan pentadbir','Administrator password')}<input required type="password" name="currentPassword" autoComplete="current-password" maxLength={72}/></label>
        {error&&<p role="alert">{error}</p>}
      </div>
      <footer><button type="button" onClick={close} disabled={busy}>{t('Batal','Cancel')}</button>
        <button className="eps-primary" disabled={busy}>{label}</button></footer>
    </form>
  </dialog>;
}
