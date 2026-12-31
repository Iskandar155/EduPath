import {useEffect,useState} from 'react';
import {api} from './api';

const path='/student/roadmap-consent';
export default function RoadmapConsent({token,t}){
  const [record,setRecord]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [retry,reload]=useState(0);
  useEffect(()=>{
    let live=true;
    setRecord(null);
    setError(false);
    api(path,{token}).then(value=>{if(live)setRecord(value);})
      .catch(()=>{if(live)setError(true);});
    return ()=>{live=false;};
  },[token,retry]);
  if(error)return <div className="ep-rm-inline-guide" role="alert">
    {t('Status persetujuan belum disahkan. Semak semula sebelum menjana.','Consent status not confirmed. Check again before generating.')}
    <button className="ep-rm-btn-secondary" onClick={()=>reload(n=>n+1)}>{t('Cuba lagi','Retry')}</button>
  </div>;
  if(!record||record.state==='OFF')return null;
  const active=record.state==='ACTIVE',ready=record.state==='VERIFIED';
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const body=active?{action:'withdraw',id:record.id}:{action:'accept',id:record.id,
      notice:record.notice,currentPassword:e.currentTarget.elements.password.value};
    e.currentTarget.reset();
    setBusy(true);
    try{setRecord(await api(path,{token,method:'POST',body}));}
    catch{setError(true);}finally{setBusy(false);}
  }
  return <section className="ep-rm-panel ep-rm-consent">
    <h2>{t('Pilihan AI untuk perancangan','Optional AI planning')}</h2>
    <p>{t('DeepSeek menerima bidang, mod, julat gred mata pelajaran berkaitan dan pilihan katalog untuk menyusun cadangan di luar negara. Pilihan tanpa AI kekal tersedia. Penarikan balik menghentikan permintaan baharu, bukan data yang telah dihantar.',
      'DeepSeek processes your field, mode, relevant grade bands and catalogue options abroad to rank suggestions. You can plan without AI. Withdrawal stops new requests, not data already sent.')}</p>
    <a href={record.url} target="_blank" rel="noopener noreferrer">{t('Notis privasi dan cara menghubungi kami','Privacy notice and contact details')} ({record.notice})</a>
    {active?<p role="status">{t('AI aktif. Penjanaan roadmap akan menghantar data di atas.','AI active. Generating a roadmap will send the data above.')}</p>:
      !ready?<p role="status">{t('AI tidak aktif. Hubungi pegawai pengesahan untuk semakan umur dan persetujuan bertulis. Pelajar bawah 18 tahun memerlukan pengesahan ibu bapa atau penjaga.',
      'AI off. Contact the verifier for an age check and written consent. Under 18s need a verified parent or guardian.')}</p>:null}
    {(active||ready)&&<form onSubmit={submit}>
      {ready&&<>
        <p>{record.kind==='GUARDIAN'?t('Persetujuan penjaga disahkan. Anda masih boleh menolak.','Guardian consent verified. You can still decline.'):t('Persetujuan peribadi disahkan.','Personal consent verified.')}</p>
        <label>{t('Kata laluan semasa','Current password')} <input type="password" autoComplete="current-password" name="password" required/></label>
      </>}
      <button className="ep-rm-btn-secondary" disabled={busy}>{active?t('Tarik balik persetujuan','Withdraw consent'):t('Saya bersetuju dan mahu menggunakan AI','I agree and want to use AI')}</button>
    </form>}
  </section>;
}
