export default function GuardianWorkerFields({t}){
  return <>
    <label className="access-consent"><input required type="checkbox" name="reviewedTogether"/>
      {t('Saya ibu bapa atau penjaga sah yang disahkan. Kami telah membaca notis bersama.',
        'I am the verified parent or legal guardian. We reviewed the notice together.')}</label>
    <label className="access-consent"><input required type="checkbox" name="authorizeWorkerRanking"/>
      {t('Saya membenarkan Railway (AS) menghantar bidang, mod dan pilihan katalog ke komputer FYP untuk Ollama tanpa identiti, gred atau jawapan.',
        'I authorize Railway (US) to send the field, mode and catalogue options to the FYP laptop for Ollama without identity, grades or answers.')}</label>
  </>;
}
