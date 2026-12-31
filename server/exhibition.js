import {createHash,randomBytes} from 'node:crypto';
import express from 'express';

const noticeVersion='fyp-adult-2';
const sha=value=>createHash('sha256').update(value).digest();
const cookie='__Host-edupath-visit';
const page=body=>'<!doctype html><html lang="ms"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EduPath · FYP</title><style>body{max-width:46rem;margin:auto;padding:1rem;background:#071936;color:white;font:1rem/1.6 system-ui}a,h1,h2{color:#72e4ff}input,button{font:inherit;padding:.5rem;max-width:90%}button{background:#ffda46}</style><main>'+body+'</main></html>';

const notice=page(`<h1>EduPath · FYP · 18+</h1><p>${noticeVersion} · <a href="#en">English</a></p>
<h2>Notis privasi pameran</h2>
<p>Penyertaan sukarela, dewasa sahaja. Pengendali ialah pelajar pembangun EduPath, bukan UPSI atau Fakulti Komputeran dan Meta-Teknologi (META). Hubungi pembangun di gerai atau minta META menyampaikan pertanyaan melalui admin@meta.upsi.edu.my. Jangan e-mel dokumen pengenalan atau kata laluan. Cadangan tempoh simpanan rekod projek: sehingga 30 hari selepas pameran, bukan jaminan pemadaman oleh pembekal.</p>
<p>Lawatan menghasilkan log teknikal seperti alamat IP. Untuk akaun, EduPath memerlukan nama, e-mel, telefon dan kata laluan (disimpan sebagai hash). Profil tambahan, foto, gred, jawapan minat dan pelan yang anda simpan digunakan untuk perancangan. Data akaun, rekod persetujuan dan keselamatan dihoskan di Railway (AS); pentadbir yang dibenarkan boleh mengakses rekod berkaitan. Tanpa akaun, fungsi pelajar tidak tersedia.</p>
<p>AI adalah pilihan, bukan syarat pendaftaran. Gunakan gred Tingkatan 3 rekaan sahaja. Selepas pengakuan umur 18+ dan persetujuan dalam My Roadmap, penjanaan boleh terus menghantar bidang, mod serta pilihan dan bukti katalog kepada DeepSeek di luar negara (mungkin termasuk China). Tiada nama, ID akaun, foto, gred atau julat gred atau jawapan individu dalam permintaan AI. Pemprosesan luar negara melibatkan risiko penyimpanan, akses dan pengecaman semula. Tempoh simpanan pembekal belum disahkan.</p>
<p>Anda boleh menggunakan katalog tanpa AI. Cadangan mungkin salah dan tidak menentukan kemasukan. Tarik balik persetujuan dalam My Roadmap untuk menghentikan permintaan baharu; data terdahulu tidak ditarik balik secara automatik. Minta akses, pembetulan, pemadaman atau semakan manusia daripada pengendali. Log keluar selepas penggunaan.</p>
<section id="en" lang="en"><h2>Exhibition privacy notice</h2>
<p>Voluntary, adults only. The student developer operates EduPath, not Universiti Pendidikan Sultan Idris (UPSI) or its Faculty of Computing and Meta-Technology (META). Contact the developer at the booth or ask META to forward an enquiry via admin@meta.upsi.edu.my. Do not email ID documents or passwords. Proposed project record retention: until 30 days after the exhibition, not a guarantee of provider deletion.</p>
<p>Visits generate technical logs such as IP addresses. Accounts require a name, email, phone and password (stored as a hash). Optional profile details, photos, grades, interest answers and saved plans support planning. Railway hosts accounts, consent and security records in the US; authorized administrators can access relevant records. Student functions require an account.</p>
<p>AI is optional and separate from registration. Use fictional Form 3 grades only. After confirming you are 18+ and opting in on My Roadmap, generating a plan can immediately send your field, mode and catalogue options and evidence to DeepSeek abroad (potentially including China). The AI request excludes names, account IDs, photos, grades, grade bands and individual answers. Overseas processing carries retention, access and re-identification risks. Provider retention is unconfirmed.</p>
<p>You can use the catalogue without AI. Suggestions can be wrong and do not decide admission. Withdraw in My Roadmap to stop new requests; this does not automatically erase earlier transfers. Ask the operator for access, correction, deletion or human review. Sign out after use.</p></section>`);

// Perimeter only: never creates an EduPath session or a consent receipt.
export function restrictExhibition(app,env){
  if(env.DEEPSEEK_MINOR_APPROVAL||
     env.EDUPATH_RAILWAY_STUDENTS!=='true')throw Error('Invalid exhibition configuration');
  if(env.DEEPSEEK_STUDENT_ENABLED==='true'&&(env.DEEPSEEK_NOTICE_VERSION!==noticeVersion||env.DEEPSEEK_NOTICE_URL!==env.CLIENT_ORIGIN+'/privacy'))
    throw Error('Incomplete adult exhibition notice');
  const until=Date.parse(env.EDUPATH_VISITOR_UNTIL||'');
  if(!Number.isFinite(until))throw Error('Invalid exhibition window');
  const sessions=new Map();
  const open=()=>Date.now()<until;
  app.get('/privacy',(_req,res)=>res.send(notice));
  // no-referrer makes browser form POSTs send Origin: null. Keep the exact
  // origin check and permit referrers only inside this origin on the form.
  app.get('/exhibition',(_req,res)=>res.set('Referrer-Policy','same-origin').send(page(`<h1>EduPath · FYP · 18+</h1>
    <p><a href="/privacy">Notis privasi / Privacy notice</a></p>
    ${open()?'<form method="post"><p><label><input type="checkbox" name="notice" value="yes" required> Saya berumur 18+ dan bersetuju dengan pengehosan akaun di AS. AI pilihan berasingan. / I am 18+ and agree to US account hosting as described. AI is a separate choice.</label></p><button>Masuk / Enter</button></form>':'Akses terhad / Restricted access'}`)));
  app.post('/exhibition',express.urlencoded({extended:false,limit:'1kb'}),(req,res)=>{
    if(!open()||req.body?.notice!=='yes'||req.headers.origin!==env.CLIENT_ORIGIN)
      return res.status(403).end();
    for(const [key,expiry] of sessions)if(expiry<=Date.now())sessions.delete(key);
    if(sessions.size>=2000)return res.status(429).end();
    const token=randomBytes(32).toString('hex');
    const maxAge=Math.min(1800000,until-Date.now());
    sessions.set(sha(token).toString('hex'),Date.now()+maxAge);
    res.cookie(cookie,token,{secure:true,httpOnly:true,sameSite:'strict',path:'/',maxAge}).redirect(303,'/login');
  });
  app.use((req,res,next)=>{
    const token=req.headers.cookie?.match(/(?:^|;\s*)__Host-edupath-visit=([a-f0-9]{64})(?:;|$)/)?.[1];
    if(token&&open()&&sessions.get(sha(token).toString('hex'))>Date.now())return next();
    if(open()&&req.method==='GET'&&!req.path.startsWith('/api/'))return res.redirect(302,'/exhibition');
    res.status(403).end();
  });
}
