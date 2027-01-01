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
  const active=record.state==='ACTIVE',declare=record.state==='CONFIRM',ready=record.state==='VERIFIED'||declare;
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const body=active?{action:'withdraw',id:record.id}:{...(declare?
      {action:'declare',adultConfirmed:e.currentTarget.elements.adult.checked,overseasConsent:e.currentTarget.elements.overseas.checked}
      :{action:'accept',id:record.id}),
      notice:record.notice,currentPassword:e.currentTarget.elements.password.value};
    e.currentTarget.reset();
    setBusy(true);
    try{setRecord(await api(path,{token,method:'POST',body}));}
    catch{setError(true);}finally{setBusy(false);}
  }
  return <section className="ep-rm-panel ep-rm-consent">
    <h2>{t('Roadmap Pendidikan Berkuasa AI','AI-Powered Education Roadmap')}</h2>
    <p>{record.exhibition
      ? t('AI adalah pilihan untuk pelajar berumur 18 tahun ke atas. Gunakan gred Tingkatan 3 rekaan sahaja.',
          'AI is optional for students aged 18 or older. Use fictional Form 3 grades only.')
      : t('Penggunaan AI adalah pilihan dan memerlukan persetujuan yang disahkan.',
          'AI is optional and requires verified consent.')}</p>
    <details>
      <summary>{t('Cara AI menggunakan data anda','How AI uses your data')}</summary>
      <p>{record.exhibition
        ? t('DeepSeek memproses bidang, mod perancangan, pilihan katalog dan bukti syarat kemasukan di luar negara untuk menyusun cadangan. EduPath tidak menghantar gred, jawapan penilaian individu atau maklumat pengenalan anda.',
            'DeepSeek ranks options abroad using your field, planning mode, catalogue choices and entry requirement evidence. EduPath does not send your grades, individual assessment answers or identity details.')
        : t('DeepSeek memproses bidang, mod perancangan, julat gred berkaitan dan pilihan katalog di luar negara untuk menyusun cadangan.',
            'DeepSeek ranks options abroad using your field, planning mode, relevant grade bands and catalogue choices.')}</p>
      <p>{t('Penarikan balik persetujuan menghentikan permintaan baharu tetapi tidak memadamkan data yang telah dihantar.',
            'Withdrawing consent stops future requests but does not erase data already sent.')}</p>
    </details>
    <a href={record.url} target="_blank" rel="noopener noreferrer">{t('Notis privasi dan maklumat hubungan','Privacy notice and contact details')}</a>
    {active?<p role="status">{t('AI aktif. DeepSeek akan memproses permintaan baharu di luar negara.','AI is active. DeepSeek will process new requests abroad.')}</p>:
      record.state==='BIRTH_REQUIRED'?<p role="status">{t('Simpan tarikh lahir anda di Profil Saya, kemudian kembali untuk mengesahkan kelayakan.','Save your date of birth in My Profile, then return here to check eligibility.')}</p>:
      record.state==='INELIGIBLE'?<p role="status">{t('Akaun ini tidak memenuhi syarat umur minimum 18 tahun.','This account does not meet the minimum age of 18.')}</p>:
      !ready?<p role="status">{t('Pengesahan umur dan persetujuan bertulis diperlukan. Pelajar bawah 18 tahun memerlukan pengesahan ibu bapa atau penjaga.',
      'Age verification and written consent are required. Under 18s need a verified parent or guardian.')}</p>:null}
    {(active||ready)&&<form onSubmit={submit}>
      {ready&&<>
        {declare?<>
          <p><label><input type="checkbox" required name="adult"/> {t('Saya berumur 18 tahun ke atas.','I confirm I am 18 or older.')}</label></p>
          <p><label><input type="checkbox" required name="overseas"/> {t('Saya telah membaca notis dan bersetuju menghantar bidang, mod dan pilihan katalog kepada DeepSeek di luar negara untuk menyusun cadangan.','I have read the notice and agree to send my field, mode and catalogue options to DeepSeek abroad for ranking.')}</label></p>
        </>:<p>{record.kind==='GUARDIAN'?t('Persetujuan penjaga disahkan. Anda masih boleh menolak.','Guardian consent verified. You can still decline.'):t('Persetujuan peribadi disahkan.','Personal consent verified.')}</p>}
        <label>{t('Kata laluan semasa','Current password')} <input type="password" autoComplete="current-password" name="password" required/></label>
      </>}
      <button className="ep-rm-btn-secondary" disabled={busy}>{active?t('Tarik balik persetujuan','Withdraw consent'):t('Saya bersetuju dan mahu menggunakan AI','I agree and want to use AI')}</button>
    </form>}
  </section>;
}
