export default function GuardianWorkerFields({t}){
  return <>
    <p>{t('Untuk ibu bapa atau penjaga sah: selepas menghantar borang, temui pengendali bersama pelajar dalam masa 24 jam untuk pengesahan identiti dan hak penjagaan. Pelajar kemudian bersetuju dengan kata laluan sendiri.',
      'Parent or legal guardian: after submitting, meet the operator with the student within 24 hours to verify identity and guardianship. The student then agrees using their own password.')}</p>
    <label className="access-consent"><input required type="checkbox" name="reviewedTogether"/>
      {t('Saya ibu bapa atau penjaga sah. Kami telah membaca notis privasi bersama.',
        'I am the parent or legal guardian. We reviewed the privacy notice together.')}</label>
    <label className="access-consent"><input required type="checkbox" name="authorizeWorkerRanking"/>
      {t('Saya membenarkan Railway (AS) menghantar bidang, mod dan pilihan katalog ke komputer FYP untuk Ollama tanpa identiti, gred atau jawapan.',
        'I authorize Railway (US) to send the field, mode and catalogue options to the FYP laptop for Ollama without identity, grades or answers.')}</label>
  </>;
}
