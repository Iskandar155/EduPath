import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import express from 'express';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

const noticeVersion='fyp-adult-1';
const sha=value=>createHash('sha256').update(value).digest();
const validHash=value=>/^[a-f0-9]{64}$/.test(value||'');
const cookie='__Host-edupath-visit';
const page=body=>'<!doctype html><html lang="ms"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EduPath · FYP</title><style>body{max-width:46rem;margin:auto;padding:1rem;background:#071936;color:white;font:1rem/1.6 system-ui}a,h1,h2{color:#72e4ff}input,button{font:inherit;padding:.5rem;max-width:90%}button{background:#ffda46}</style><main>'+body+'</main></html>';

const notice=page(`<h1>EduPath · FYP · 18+</h1><p>${noticeVersion} · <a href="#en">English</a></p>
<h2>Notis privasi pameran</h2>
<p>Penyertaan sukarela, dewasa sahaja. Pengendali ialah pelajar pembangun EduPath, bukan UPSI atau Fakulti Komputeran dan Meta-Teknologi (META). Hubungi pembangun di gerai atau minta META menyampaikan pertanyaan melalui admin@meta.upsi.edu.my. Jangan e-mel dokumen pengenalan atau kata laluan. Cadangan tempoh simpanan rekod projek: sehingga 30 hari selepas pameran, bukan jaminan pemadaman oleh pembekal.</p>
<p>Lawatan menghasilkan log teknikal seperti alamat IP. Untuk akaun, EduPath memerlukan nama, e-mel, telefon dan kata laluan (disimpan sebagai hash). Profil tambahan, foto, gred, jawapan minat dan pelan yang anda simpan digunakan untuk perancangan. Data akaun, rekod persetujuan dan keselamatan dihoskan di Railway (AS); pentadbir yang dibenarkan boleh mengakses rekod berkaitan. Tanpa akaun, fungsi pelajar tidak tersedia.</p>
<p>AI adalah pilihan, bukan syarat pendaftaran. Selepas pengesahan umur 18+, persetujuan bertulis dan pengesahan dalam My Roadmap, pemilihan bidang boleh terus menghantar bidang, mod, sehingga tiga julat gred serta pilihan dan bukti katalog kepada DeepSeek di luar negara (mungkin termasuk China). Tiada nama, ID akaun, foto, gred tepat atau jawapan individu dalam permintaan AI. Pemprosesan luar negara melibatkan risiko penyimpanan, akses dan pengecaman semula. Tempoh simpanan pembekal belum disahkan.</p>
<p>Anda boleh menggunakan katalog tanpa AI. Cadangan mungkin salah dan tidak menentukan kemasukan. Tarik balik persetujuan dalam My Roadmap untuk menghentikan permintaan baharu; data terdahulu tidak ditarik balik secara automatik. Minta akses, pembetulan, pemadaman atau semakan manusia daripada pengendali. Log keluar selepas penggunaan.</p>
<section id="en" lang="en"><h2>Exhibition privacy notice</h2>
<p>Voluntary, adults only. The student developer operates EduPath, not Universiti Pendidikan Sultan Idris (UPSI) or its Faculty of Computing and Meta-Technology (META). Contact the developer at the booth or ask META to forward an enquiry via admin@meta.upsi.edu.my. Do not email ID documents or passwords. Proposed project record retention: until 30 days after the exhibition, not a guarantee of provider deletion.</p>
<p>Visits generate technical logs such as IP addresses. Accounts require a name, email, phone and password (stored as a hash). Optional profile details, photos, grades, interest answers and saved plans support planning. Railway hosts accounts, consent and security records in the US; authorized administrators can access relevant records. Student functions require an account.</p>
<p>AI is optional and separate from registration. After age verification (18+), written consent and confirmation in My Roadmap, selecting a field can immediately send your field, mode, up to three grade bands and catalogue options and evidence to DeepSeek abroad (potentially including China). The AI request excludes names, account IDs, photos, exact grades and individual answers. Overseas processing carries retention, access and re-identification risks. Provider retention is unconfirmed.</p>
<p>You can use the catalogue without AI. Suggestions can be wrong and do not decide admission. Withdraw in My Roadmap to stop new requests; this does not automatically erase earlier transfers. Ask the operator for access, correction, deletion or human review. Sign out after use.</p></section>`);

// Perimeter only: never creates an EduPath session or a consent receipt.
export function restrictExhibition(app,env){
  if(!validHash(env.F7_ACCESS_SHA256)||env.DEEPSEEK_MINOR_APPROVAL||
     env.EDUPATH_RAILWAY_STUDENTS!=='true')throw Error('Invalid exhibition configuration');
  const staff=Buffer.from(env.F7_ACCESS_SHA256,'hex');
  if(env.DEEPSEEK_STUDENT_ENABLED==='true'&&(env.DEEPSEEK_NOTICE_VERSION!==noticeVersion||env.DEEPSEEK_NOTICE_URL!==env.CLIENT_ORIGIN+'/privacy'))
    throw Error('Incomplete adult exhibition notice');
  const codes=new Set((env.EDUPATH_VISITOR_HASHES||'').split(',').filter(Boolean));
  const until=Date.parse(env.EDUPATH_VISITOR_UNTIL||'');
  if(codes.size && (![...codes].every(validHash)||codes.has(env.F7_ACCESS_SHA256)||
      !Number.isFinite(until)||until>Date.now()+86400000))throw Error('Invalid exhibition window');
  const sessions=new Map();
  const open=()=>Date.now()<until;
  app.get('/privacy',(_req,res)=>res.send(notice));
  // no-referrer makes browser form POSTs send Origin: null. Keep the exact
  // origin check and permit referrers only inside this origin on the form.
  app.get('/exhibition',(_req,res)=>res.set('Referrer-Policy','same-origin').send(page(`<h1>EduPath · FYP · 18+</h1>
    <p><a href="/privacy">Notis privasi / Privacy notice</a></p>
    ${open()&&codes.size?'<form method="post"><label>Kod lawatan / Visit code <input name="code" type="password" autocomplete="off" required maxlength="64"></label><p><label><input type="checkbox" name="notice" value="yes" required> Saya berumur 18+ dan bersetuju dengan pengehosan akaun di AS. AI pilihan berasingan. / I am 18+ and agree to US account hosting as described. AI is a separate choice.</label></p><button>Masuk / Enter</button></form>':'Akses terhad / Restricted access'}`)));
  app.post('/exhibition',express.urlencoded({extended:false,limit:'1kb'}),(req,res)=>{
    const code=req.body?.code;
    if(!open()||req.body?.notice!=='yes'||req.headers.origin!==env.CLIENT_ORIGIN||typeof code!=='string'||
       !/^[A-Za-z0-9_-]{22,64}$/.test(code)||!codes.delete(sha(code).toString('hex')))
      return res.status(403).send('Kod tidak sah atau tamat / Invalid or expired code');
    // Exclusive creation prevents reuse after a restart. Never store the code.
    try{
      writeFileSync(join(env.DEEPSEEK_CONSENT_DIR,'visit-'+sha(code).toString('hex')),
        JSON.stringify({noticeVersion,at:new Date().toISOString()}),{flag:'wx',mode:0o600});
    }catch{return res.status(403).end();}
    const token=randomBytes(32).toString('hex');
    const maxAge=Math.min(1800000,until-Date.now());
    sessions.set(sha(token).toString('hex'),Date.now()+maxAge);
    res.cookie(cookie,token,{secure:true,httpOnly:true,sameSite:'strict',path:'/',maxAge}).redirect(303,'/login');
  });
  app.use((req,res,next)=>{
    const header=req.headers['x-edupath-staging'];
    delete req.headers['x-edupath-staging'];
    if(typeof header==='string'&&timingSafeEqual(sha(header),staff))return next();
    const token=req.headers.cookie?.match(/(?:^|;\s*)__Host-edupath-visit=([a-f0-9]{64})(?:;|$)/)?.[1];
    if(token&&open()&&sessions.get(sha(token).toString('hex'))>Date.now())return next();
    res.status(403).end();
  });
}
