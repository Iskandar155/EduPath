import {useEffect,useState} from 'react';
import {api,retryMessage} from './api';
import {Link} from 'react-router-dom';
import {ShieldCheck} from 'lucide-react';
import AccessibleDialog from './AccessibleDialog';
import GuardianWorkerFields from './GuardianWorkerFields';
import './roadmap-consent.css';

const path='/student/roadmap-consent';
export default function RoadmapConsent({token,t,settings=false,initialRecord,onContinue,onCancel}){
  const [open,setOpen]=useState(!!initialRecord);
  const [failure,setFailure]=useState(null);
  const [record,setRecord]=useState(initialRecord||null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [retry,reload]=useState(0);
  useEffect(()=>{
    // Don't let a background status response overwrite a consent decision.
    if(initialRecord||busy||open)return;
    let live=true;
    setError(false);
    api(path,{token}).then(value=>{if(live)setRecord(value);})
      .catch(()=>{if(live)setError(true);});
    const refresh=()=>reload(n=>n+1);
    window.addEventListener('focus',refresh);
    return ()=>{live=false;window.removeEventListener('focus',refresh);};
  },[token,retry,open,busy,initialRecord]);
  if(error)return <div className="ep-rm-inline-guide" role="alert">
    {t('Status persetujuan belum disahkan. Semak semula sebelum menjana.','Consent status not confirmed. Check again before generating.')}
    <button className="ep-rm-btn-secondary" onClick={()=>reload(n=>n+1)}>{t('Cuba lagi','Retry')}</button>
  </div>;
  if(!record||record.state==='OFF')return null;
  const active=record.state==='ACTIVE',declare=record.state==='CONFIRM',ready=record.state==='VERIFIED'||declare;
  if(active&&!settings)return null;
  const guardianEntry=record.workerGuardian&&record.state==='GUARDIAN_REQUIRED';
  const pending=record.state==='GUARDIAN_PENDING';
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const fields=e.currentTarget.elements;
    const body=guardianEntry?{action:'guardian',guardian:{notice:record.notice,
      reviewedTogether:fields.reviewedTogether.checked,authorizeWorkerRanking:fields.authorizeWorkerRanking.checked}}:
      active||pending?{action:'withdraw',id:record.id}:{...(declare?
      {action:'declare',adultConfirmed:e.currentTarget.elements.adult.checked,
        [record.worker?'workerConsent':record.ollama?'localConsent':'overseasConsent']:e.currentTarget.elements[record.ollama?'localConsent':'overseas'].checked}
      :{action:'accept',id:record.id,...(record.workerGuardian&&{workerConsent:fields.workerConsent.checked}),
        ...(record.externalGuardian&&{overseasConsent:e.currentTarget.elements.overseas.checked})}),
      notice:record.notice,currentPassword:e.currentTarget.elements.password.value};
    e.currentTarget.reset();
    setBusy(true);
    setFailure(null);
    try{
      const updated=await api(path,{token,method:'POST',body});
      setRecord(updated);
      if(onContinue&&updated.state==='ACTIVE')return onContinue();
      if(!guardianEntry)setOpen(false);
    }catch(err){setFailure(err);}finally{setBusy(false);}
  }
  const matching=record.localOnly===true;
  const title=matching?t('Padanan katalog EduPath','EduPath catalogue matching'):t('Roadmap Pendidikan Berkuasa AI','AI-Powered Education Roadmap');
  const notice=<a href={record.url} target="_blank" rel="noopener noreferrer">{t('Notis privasi dan maklumat hubungan','Privacy notice and contact details')}</a>;
  const local=record.ollama||(!record.worker&&!record.externalGuardian&&(record.localOnly||record.kind==='GUARDIAN'||record.state==='GUARDIAN_REQUIRED'));
  const eligibility=<p>{record.workerGuardian?t('AI Ollama pilihan. Gunakan gred rekaan sahaja. Kebenaran penjaga yang disahkan dan persetujuan pelajar diperlukan.',
    'Optional Ollama AI. Use fictional grades only. Verified guardian permission and student assent are required.'):matching?t('Ollama tidak tersedia untuk akaun bawah 18 tahun di laman ini. Kebenaran padanan katalog bukan kebenaran AI.',
    'Ollama is unavailable for under-18 accounts on this site. Catalogue matching permission does not authorize AI.'):record.ollama?t('DeepSeek-R1 berjalan pada komputer FYP sahaja, tanpa API AI luaran.','DeepSeek-R1 runs on the FYP computer only. No external AI service is used.'):local?t('Padanan dalam EduPath adalah pilihan. Data tidak dihantar kepada DeepSeek.','Matching inside EduPath is optional. No data goes to DeepSeek.'):record.exhibition
      ? t('AI adalah pilihan untuk pelajar berumur 18 tahun ke atas. Gunakan gred Tingkatan 3 rekaan sahaja.',
          'AI is optional for students aged 18 or older. Use fictional Form 3 grades only.')
      : t('Penggunaan AI adalah pilihan dan memerlukan persetujuan yang disahkan.',
          'AI is optional and requires verified consent.')}</p>;
  const privacy=<details>
      <summary>{matching?t('Cara padanan menggunakan data anda','How matching uses your data'):t('Cara AI menggunakan data anda','How AI uses your data')}</summary>
      <p>{record.worker?t('Railway (AS) menghantar bidang, mod dan pilihan katalog ke komputer FYP melalui HTTPS. Tiada identiti, gred atau jawapan dihantar kepada Ollama.','Railway (US) sends your field, mode and catalogue options over HTTPS to the FYP laptop. No identity, grades or answers go to Ollama.'):local?t('EduPath memadankan bidang dan gred dengan katalog pada pelayan aplikasi, bukan pada peranti anda.','EduPath matches your field and grades against the catalogue on its application server, not on your device.'):record.exhibition||record.externalGuardian||record.state==='MINOR_UNAVAILABLE'
        ? t('DeepSeek memproses bidang, mod perancangan, pilihan katalog dan bukti syarat kemasukan di luar negara untuk menyusun cadangan. EduPath tidak menghantar gred, jawapan penilaian individu atau maklumat pengenalan anda.',
            'DeepSeek ranks options abroad using your field, planning mode, catalogue choices and entry requirement evidence. EduPath does not send your grades, individual assessment answers or identity details.')
        : t('DeepSeek memproses bidang, mod perancangan, julat gred berkaitan dan pilihan katalog di luar negara untuk menyusun cadangan.',
            'DeepSeek ranks options abroad using your field, planning mode, relevant grade bands and catalogue choices.')}</p>
      <p>{local?t('Penarikan balik menghentikan padanan baharu. Pelan tersimpan dikekalkan.','Withdrawal stops new matching. Saved plans are retained.'):t('Penarikan balik persetujuan menghentikan permintaan baharu tetapi tidak memadamkan data yang telah dihantar.',
            'Withdrawing consent stops future requests but does not erase data already sent.')}</p>
    </details>;
  const status=active?<p role="status">{record.worker?t('AI aktif pada komputer FYP melalui Ollama.','AI enabled via Ollama on the FYP laptop.'):local?t('Padanan EduPath aktif.','EduPath matching is active.'):t('AI aktif. DeepSeek akan memproses permintaan baharu di luar negara.','AI is active. DeepSeek will process new requests abroad.')}</p>:
      record.state==='UNAVAILABLE'?<p role="status">{t('AI tidak tersedia untuk akaun ini.','AI is unavailable for this account.')}</p>:
      record.state==='MINOR_UNAVAILABLE'?<p role="status">{t('AI belum tersedia untuk kumpulan umur anda. Anda masih boleh menggunakan katalog tanpa AI.','AI is not available for your age group. You can still browse the catalogue without AI.')}</p>:
      record.state==='GUARDIAN_PENDING'?<p role="status">{t('Borang diterima. AI belum aktif. Hadir bersama penjaga untuk pengesahan dalam masa 24 jam. Kemudian buka semula Tetapan atau My Roadmap untuk bersetuju.',
        'Form received. AI is off pending in-person verification with your guardian within 24 hours. Then reopen Settings or My Roadmap to give your agreement.')}</p>:
      guardianEntry?<p role="status">{t('Serahkan borang ini kepada ibu bapa atau penjaga sah.','Hand this form to your parent or legal guardian.')}</p>:
      record.state==='GUARDIAN_REQUIRED'&&matching?<p role="status">{t('Tiada kebenaran penjaga yang sah untuk padanan katalog. Pilihan dipaparkan sebagai rujukan tanpa susunan. Penerimaan terma pendaftaran bukan pengesahan penjaga.',
        'No current verified guardian permission for catalogue matching was found. You can browse unranked references. Accepting registration terms is not guardian verification.')}</p>:
      record.state==='GUARDIAN_REQUIRED'&&record.externalGuardian?<p role="status">{t('Baca notis dan syarat DeepSeek bersama ibu bapa atau penjaga sah. Hubungi pengendali untuk mengesahkan kebenaran bertulis bagi pemprosesan DeepSeek di luar negara.','Review the notice and DeepSeek terms with your parent or legal guardian. Contact the operator to verify written permission for DeepSeek processing abroad.')}</p>:
      record.state==='GUARDIAN_REQUIRED'?<p role="status">{t('Gunakan katalog tanpa AI. Untuk padanan, baca notis bersama ibu bapa atau penjaga sah dan hubungi pengendali untuk pengesahan kebenaran bertulis. Jangan muat naik dokumen pengenalan.',
        'You can use the catalogue without AI. For matching, read the notice with a parent or legal guardian and contact the operator to verify written permission. Do not upload identity documents.')}</p>:
      record.state==='BIRTH_REQUIRED'?<p role="status">{t('Simpan tarikh lahir anda di Profil Saya, kemudian kembali untuk mengesahkan kelayakan.','Save your date of birth in My Profile, then return here to check eligibility.')}</p>:
      record.state==='INELIGIBLE'?<p role="status">{t('Tarikh lahir dalam profil menunjukkan umur di bawah 18 tahun. Semak Profil Saya jika maklumat ini salah.','Your profile date of birth indicates you are under 18. Check My Profile if this is incorrect.')}</p>:
      !ready?<p role="status">{t('Pengesahan umur dan persetujuan bertulis diperlukan. Pelajar bawah 18 tahun memerlukan pengesahan ibu bapa atau penjaga.',
      'Age verification and written consent are required. Under 18s need a verified parent or guardian.')}</p>:null;
  const action=active?t('Tarik balik persetujuan','Withdraw consent'):matching
    ? ready?t('Aktifkan padanan katalog','Activate catalogue matching'):t('Status padanan katalog','Catalogue matching status')
    :ready?t('Aktifkan AI','Activate AI'):t('Semak kelayakan AI','Check AI eligibility');
  const trigger=<button type="button" className={settings?'ss-gold':'ep-rm-btn-secondary ai-launch'} aria-haspopup="dialog"
    onClick={()=>{setFailure(null);setOpen(true);}}>{action}</button>;
  function close(){if(!busy){setOpen(false);onCancel?.();}}
  return <>
    {settings?<section className="ss-ai">
      <h2><ShieldCheck/>{t('Privasi dan persetujuan AI','AI privacy and consent')}</h2>
      {status||<p>{matching&&ready?t('Kebenaran penjaga disahkan. Padanan belum aktif.','Guardian permission verified. Matching is not yet active.'):t('AI tidak aktif.','AI is off.')}</p>}
      {eligibility}{privacy}{notice}
      <div>{trigger}</div>
    </section>:null}
    {open&&<AccessibleDialog title={active?action:title} className="ai-consent" onClose={close} closeLabel={t('Tutup','Close')}>
      {active?<p>{local?t('Hentikan padanan baharu? Pelan tersimpan dikekalkan.','Stop future matching? Saved plans will remain available.'):t('Hentikan permintaan AI baharu? Data yang telah dihantar tidak akan dipadamkan.','Stop future AI requests? This will not erase data already sent.')}</p>:<>
        {eligibility}{status}
        {['BIRTH_REQUIRED','INELIGIBLE'].includes(record.state)&&<p><Link to="/student/profile">{t('Profil Saya','My Profile')}</Link></p>}
        {notice}
      </>}
      {(active||ready||guardianEntry||pending)&&<form onSubmit={submit} key={record.state}>
      {guardianEntry&&<GuardianWorkerFields t={t}/>}
      {ready&&<>
        {declare?<>
          <p><label><input type="checkbox" required name="adult"/> {t('Saya berumur 18 tahun ke atas.','I confirm I am 18 or older.')}</label></p>
          <p><label><input type="checkbox" required name={record.ollama?'localConsent':'overseas'}/> {record.worker?t('Saya telah membaca notis dan bersetuju menghantar bidang, mod dan pilihan katalog dari Railway ke komputer FYP untuk Ollama.','I have read the notice and agree to send my field, mode and catalogue options from Railway to the FYP laptop for Ollama ranking.'):record.ollama?t('Saya telah membaca notis dan bersetuju dengan AI tempatan menggunakan bidang dan julat gred.','I have read the notice and agree to local AI ranking using interests and grade bands.'):t('Saya telah membaca notis dan bersetuju menghantar bidang, mod dan pilihan katalog kepada DeepSeek di luar negara untuk menyusun cadangan.','I have read the notice and agree to send my field, mode and catalogue options to DeepSeek abroad for ranking.')}</label></p>
        </>:<>{privacy}<p>{record.kind==='GUARDIAN'?t('Kebenaran penjaga disahkan. Anda masih boleh menolak. Bincangkan pilihan dengan penjaga.',
          'Guardian permission verified. You can still decline. Review suggestions with your guardian.'):t('Persetujuan peribadi disahkan.','Personal consent verified.')}</p></>}
        {record.externalGuardian&&<p><label><input type="checkbox" required name="overseas"/> {t('Saya bersetuju berkongsi bidang, mod dan pilihan katalog dengan DeepSeek di luar negara untuk menyusun cadangan. Gred dan identiti saya tidak dihantar.','I agree to send my field, mode and catalogue options to DeepSeek abroad for ranking. My grades and identity are not sent.')}</label></p>}
        {record.workerGuardian&&<p><label><input type="checkbox" required name="workerConsent"/> {t('Saya bersetuju menghantar bidang, mod dan pilihan katalog ke komputer FYP untuk Ollama.',
          'I agree to send my field, mode and catalogue options to the FYP laptop for Ollama ranking.')}</label></p>}
        <p>{t('Tarik balik persetujuan dalam Tetapan untuk menghentikan permintaan baharu.','Withdraw consent in Settings to stop future requests.')}</p>
        <label>{t('Kata laluan semasa','Current password')} <input type="password" autoComplete="current-password" name="password" required/></label>
      </>}
      {failure&&<p role="alert">{failure.status===429?retryMessage(t,failure.retryAfter):failure.status===403?
        t('Semak kata laluan dan notis semasa.','Check your password and the current notice.'):
        t('Persetujuan tidak dikemas kini. Muat semula dan cuba lagi.','Consent was not updated. Refresh and try again.')}</p>}
      <footer>
        <button type="button" disabled={busy} onClick={close}>{t('Batal','Cancel')}</button>
        <button type="submit" disabled={busy}>{pending?t('Tarik balik permohonan','Withdraw request'):guardianEntry?t('Hantar untuk pengesahan','Submit for verification'):active?action:matching?t('Saya bersetuju menggunakan padanan katalog','I agree to catalogue matching'):t('Saya bersetuju dan mahu menggunakan AI','I agree and want to use AI')}</button>
      </footer>
      </form>}
      {onContinue&&<div className="ep-rm-modal-actions">
        <button type="button" className="ep-rm-btn-secondary" disabled={busy} onClick={()=>onContinue(true)}>
          {t('Teruskan tanpa AI','Continue without AI')}
        </button>
      </div>}
    </AccessibleDialog>}
  </>;
}
