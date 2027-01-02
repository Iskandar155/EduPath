import {workerNotice} from './roadmapBridge.js';
import {guardianWorker} from './guardianNotice.js';
import express from 'express';

const noticeVersion='fyp-adult-2';
const page=body=>'<!doctype html><html lang="ms"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EduPath · FYP</title><style>body{max-width:46rem;margin:auto;padding:1rem;background:#071936;color:white;font:1rem/1.6 system-ui}a,h1,h2{color:#72e4ff}input,button{font:inherit;padding:.5rem;max-width:90%}button{background:#ffda46}</style><main>'+body+'</main></html>';

const notice=page(`<h1>EduPath · FYP · 18+</h1><p>${noticeVersion} · <a href="#en">English</a></p>
<h2>Notis privasi pameran</h2>
<p>Penyertaan sukarela, dewasa sahaja. Pengendali ialah pelajar pembangun EduPath, bukan UPSI atau Fakulti Komputeran dan Meta-Teknologi (META). Hubungi pembangun di gerai atau minta META menyampaikan pertanyaan melalui admin@meta.upsi.edu.my. Jangan e-mel dokumen pengenalan atau kata laluan. Cadangan tempoh simpanan rekod projek: sehingga 30 hari selepas pameran, bukan jaminan pemadaman oleh pembekal.</p>
<p>Lawatan menghasilkan log teknikal seperti alamat IP. Untuk akaun, EduPath memerlukan nama, e-mel, telefon dan kata laluan (disimpan sebagai hash). Profil tambahan, foto, gred, jawapan minat dan pelan yang anda simpan digunakan untuk perancangan. Data akaun, rekod persetujuan dan keselamatan dihoskan di Railway (AS); pentadbir yang dibenarkan boleh mengakses rekod berkaitan. Tanpa akaun, fungsi pelajar tidak tersedia.</p>
<p>AI adalah pilihan, bukan syarat pendaftaran. Gunakan gred Tingkatan 3 rekaan sahaja. Selepas pengakuan umur 18+ dan persetujuan dalam My Roadmap atau Tetapan, penjanaan boleh terus menghantar bidang, mod serta pilihan dan bukti katalog kepada DeepSeek di luar negara (mungkin termasuk China). Tiada nama, ID akaun, foto, gred atau julat gred atau jawapan individu dalam permintaan AI. Pemprosesan luar negara melibatkan risiko penyimpanan, akses dan pengecaman semula. Tempoh simpanan pembekal belum disahkan.</p>
<p>Anda boleh menggunakan katalog tanpa AI. Cadangan mungkin salah dan tidak menentukan kemasukan. Tarik balik persetujuan dalam Tetapan untuk menghentikan permintaan baharu; data terdahulu tidak ditarik balik secara automatik. Minta akses, pembetulan, pemadaman atau semakan manusia daripada pengendali. Log keluar selepas penggunaan.</p>
<section id="en" lang="en"><h2>Exhibition privacy notice</h2>
<p>Voluntary, adults only. The student developer operates EduPath, not Universiti Pendidikan Sultan Idris (UPSI) or its Faculty of Computing and Meta-Technology (META). Contact the developer at the booth or ask META to forward an enquiry via admin@meta.upsi.edu.my. Do not email ID documents or passwords. Proposed project record retention: until 30 days after the exhibition, not a guarantee of provider deletion.</p>
<p>Visits generate technical logs such as IP addresses. Accounts require a name, email, phone and password (stored as a hash). Optional profile details, photos, grades, interest answers and saved plans support planning. Railway hosts accounts, consent and security records in the US; authorized administrators can access relevant records. Student functions require an account.</p>
<p>AI is optional and separate from registration. Use fictional Form 3 grades only. After confirming you are 18+ and opting in in My Roadmap or Settings, generating a plan can immediately send your field, mode and catalogue options and evidence to DeepSeek abroad (potentially including China). The AI request excludes names, account IDs, photos, grades, grade bands and individual answers. Overseas processing carries retention, access and re-identification risks. Provider retention is unconfirmed.</p>
<p>You can use the catalogue without AI. Suggestions can be wrong and do not decide admission. Withdraw in Settings to stop new requests; this does not automatically erase earlier transfers. Ask the operator for access, correction, deletion or human review. Sign out after use.</p></section>
<section id="local"><h2>Padanan EduPath · local-guardian-1</h2>
<p>Pameran awam untuk dewasa sahaja. Jangan daftarkan kanak-kanak tanpa pengesahan kebenaran pengehosan. Untuk akaun yang dibenarkan, penjaga sah mesti menyemak notis ini bersama pelajar dan memberi kebenaran bertulis yang disahkan. Pelajar juga mesti bersetuju dan boleh menolak. EduPath menggunakan gred dan bidang untuk menyusun pilihan katalog pada pelayan Railway di AS, tanpa menghantar data kepada DeepSeek. Ini bukan keputusan kemasukan. Tarik balik dalam Tetapan atau hubungi pengendali melalui saluran di atas. Pelan tersimpan kekal. Jangan e-mel dokumen pengenalan.</p>
<p lang="en">The public exhibition remains adult-only. Do not enroll children without confirmed hosting clearance. For permitted accounts, a parent or legal guardian must review this notice with the student and give verified written permission. Students must also opt in and can decline. EduPath ranks catalogue choices using grades and interests on its Railway server in the US. No data is sent to DeepSeek for this matching. This is not an admission decision. Withdraw in Settings or contact the operator above to revoke permission. Saved plans remain. Do not email identity documents.</p></section>`);

// Optional landing page only. Normal login and AI consent remain independent.
export function restrictExhibition(app,env){
  if(env.EDUPATH_RAILWAY_STUDENTS!=='true')throw Error('Invalid exhibition configuration');
  if(env.DEEPSEEK_STUDENT_ENABLED==='true'&&(env.DEEPSEEK_NOTICE_VERSION!==noticeVersion||env.DEEPSEEK_NOTICE_URL!==env.CLIENT_ORIGIN+'/privacy'))
    throw Error('Incomplete adult exhibition notice');
  const workerPage=notice.replace(noticeVersion,workerNotice)
    .replace(/<p>AI adalah pilihan.*?<\/p>/,'<p>AI pilihan untuk dewasa sahaja. Gunakan gred rekaan. Selepas persetujuan, Railway (AS) menghantar bidang, mod, pilihan katalog dan kategori bukti melalui HTTPS ke komputer pengendali FYP untuk DeepSeek-R1 melalui Ollama. Tiada identiti, gred atau jawapan dihantar kepada Ollama. Tiada API AI luaran. Minat mungkin sensitif. Ketersediaan bergantung pada komputer pengendali.</p>')
    .replace(/<p>AI is optional.*?<\/p>/,'<p>Optional adult AI: use fictional grades only. With permission, Railway (US) sends the field, mode, catalogue options and evidence categories over HTTPS to the FYP operator’s laptop for DeepSeek-R1 via Ollama. No identity, grades or assessment answers go to the worker. No external AI API. Interests can still be sensitive. Generation requires the laptop to be online.</p>');
  const mixedPage=workerPage.replace('FYP · 18+', 'FYP · 18+ / <a href="/privacy/guardian">Penjaga / Guardian</a>')
    .replace(/<section id="local">[\s\S]*?<\/section>/,'<section id="local"><a href="/privacy/guardian">Notis pelajar bawah 18 tahun / Under-18 student notice</a></section>');
  app.get('/privacy',(_req,res)=>res.send(guardianWorker(env)?mixedPage:env.EDUPATH_ROADMAP_WORKER==='true'?workerPage:notice));
  // no-referrer makes browser form POSTs send Origin: null. Keep the exact
  // origin check and permit referrers only inside this origin on the form.
  app.get('/exhibition',(_req,res)=>res.set('Referrer-Policy','same-origin').send(page(`<h1>EduPath · FYP · 18+</h1>
    <p><a href="/privacy">Notis privasi / Privacy notice</a></p>
    <form method="post"><p><label><input type="checkbox" name="notice" value="yes" required> Saya berumur 18+ dan bersetuju dengan pengehosan akaun di AS. AI pilihan berasingan. / I am 18+ and agree to US account hosting as described. AI is a separate choice.</label></p><button>Masuk / Enter</button></form>`)));
  app.post('/exhibition',express.urlencoded({extended:false,limit:'1kb'}),(req,res)=>{
    if(req.body?.notice!=='yes'||req.headers.origin!==env.CLIENT_ORIGIN)
      return res.status(403).end();
    res.redirect(303,'/login');
  });
}
