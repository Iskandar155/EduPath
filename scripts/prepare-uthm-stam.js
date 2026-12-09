// PDF pages 42–47 (printed 39–44) visually reviewed 2026-11-03.
// Exact code matches only; no new programmes, existing-rule overwrite or intake claim.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {hash} from '../server/catalogue.js';
import {previewRequirements} from '../server/requirements.js';
const db=new PrismaClient(),at=new Date().toISOString();
const sourceUrl='https://amo.uthm.edu.my/images/UPKP/2026/BUKU%20-%20Syarat%20Kemasukan%20Penuh%20V3_.pdf';
const all=(...children)=>({type:'ALL',children}),any=(...children)=>({type:'ANY',children}),manual=text=>({type:'MANUAL',text}),g=(subject,minimum='C')=>({type:'GRADE',qualification:'SPM',subject,minimum});
const muet=minimum=>all({type:'MUET',scale:'CEFR',minimum},manual('Keputusan MUET mesti masih sah pada tarikh permohonan.'));
const stam=two=>manual(two?'STAM: sekurang-kurangnya pangkat Jayyid (Baik) dalam mana-mana dua mata pelajaran.':'STAM: sekurang-kurangnya pangkat Jayyid (Baik).');
const general=all(manual('Lulus SPM/setaraf; kepujian Bahasa Melayu/Bahasa Malaysia atau kertas Julai; bagi SPM 2013 dan selepasnya, lulus Sejarah.'),stam(false),muet(1));
const rows=[];
function add(codes,pages,rules){for(const code of codes)rows.push({code,pages,rules});}
add(['UB6345004','UB6345001','UB6345002','UB6345003'],'39–40',all(stam(false),g('Matematik'),g('Bahasa Inggeris','E'),muet(2)));
add(['UB6400001'],'40',all(stam(true),g('Matematik'),muet(1),manual('Lulus ujian MEdSI dan temu duga.')));
add(['UB6481001'],'40–41',all(stam(false),g('Matematik'),muet(2)));
const science=['Fizik','Kimia','Biologi','Sains Tambahan','Lukisan Kejuruteraan'];
add(['UB6481003','UB6481004','UB6481005'],'41',all(stam(true),any(g('Matematik Tambahan'),all(g('Matematik'),any(...science.map(s=>g(s))),manual('Jika tiada kepujian Matematik Tambahan: perlu mengikuti pengukuhan Matematik yang bersesuaian dengan Sains Komputer pada awal pengajian.'))),muet(2)));
add(['UB6461001'],'42',all(stam(false),any(g('Matematik'),g('Matematik Tambahan')),muet(1)));
add(['UB6441001'],'42',all(stam(false),any(...['Fizik','Biologi','Kimia','Sains','Sains Tambahan','Sains Komputer','Matematik','Matematik Tambahan','Lukisan Kejuruteraan'].map(s=>g(s))),muet(1)));
add(['UB6442001'],'42–43',all(stam(false),any(...['Kimia','Fizik','Biologi','Sains','Sains Tambahan','Matematik','Matematik Tambahan'].map(s=>g(s))),muet(1)));
add(['UB6462001'],'43',all(stam(false),any(g('Matematik'),g('Matematik Tambahan')),muet(1)));
add(['UB6462002'],'43',all(stam(false),any(g('Matematik'),g('Sains Komputer')),muet(1)));
add(['UB6421001'],'44',all(stam(false),any(...['Fizik','Biologi','Kimia','Sains','Sains Tambahan','Sains Pertanian','Sains Sukan','Sains Komputer','Matematik','Matematik Tambahan','Lukisan Kejuruteraan','Asas Kelestarian'].map(s=>g(s,'D'))),muet(1)));
export const reviewedStamRows=rows;
export async function prepare(){
  const bytes=await fs.readFile('tmp/pdfs/uthm-book-2026.pdf'),sourceHash=createHash('sha256').update(bytes).digest('hex');assert.equal(sourceHash,'5e59a19df7daeb41d9bedf7a51d75ee20b513b895e5c015d43e48ed47faa4d1b');
  const live=await fetch(sourceUrl,{signal:AbortSignal.timeout(30000)});assert.ok(live.ok);assert.equal(createHash('sha256').update(Buffer.from(await live.arrayBuffer())).digest('hex'),sourceHash,'Official PDF changed; review again.');
  const allOfferings=await db.programmeOffering.findMany({where:{academicSession:null,programme:{provider:{code:'UTHM'},level:'BACHELOR_DEGREE'}},include:{programme:true,requirements:true}}),records=[],held=[{officialCode:'UB6481002',programmeId:361,reason:'New Software Engineering award versus legacy Computer Science (Software Engineering) award: identity reconciliation required; no name-only match.'}];
  for(const row of rows){const os=allOfferings.filter(o=>o.programme.officialCode===row.code);assert.equal(os.length,1,'Expected a single undated UTHM offering for '+row.code);const o=os[0];
    for(const scope of ['GENERAL','PROGRAMME_SPECIFIC'])records.push({offeringId:o.id,provider:'UTHM',programmeName:o.programme.name,requirement:{qualificationRoute:'STAM',scope,verificationStatus:'VERIFIED',sourceUrl,academicSession:null,verifiedAt:at,conditions:{officialText:scope==='GENERAL'?'Syarat am UTHM bagi pemegang STAM; baca bersama syarat khusus program.':'Syarat khusus laluan STAM bagi kod '+row.code+'. Syarat am universiti turut terpakai.',sourceTitle:'UTHM Buku Syarat Kemasukan 2026 — Laluan STAM',sourcePages:scope==='GENERAL'?'39':row.pages,sourceHash,programmeCode:row.code,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',additional:['Buku 2026 tidak membuktikan pengambilan sesi tertentu. Penawaran tertakluk semester yang ditetapkan fakulti.','STAM dikekalkan sebagai pangkat asal; tiada penukaran CGPA atau keputusan kelayakan Form 3.'],rules:scope==='GENERAL'?general:row.rules}}});
  }
  const preview=await previewRequirements(db,{version:1,records}),report={generatedAt:at,scope:'Reviewed STAM routes supplement the consolidated four-university audit; retain all prior accepted routes.',facts:[],identities:[],requirements:preview.rows.filter(r=>r.action==='NEW').map(({offeringId,provider,programmeName,requirement})=>({offeringId,provider,programmeName,requirement})),held:[...held,...preview.rows.filter(r=>r.action==='REQUIRES_APPROVAL').map(r=>({offeringId:r.offeringId,scope:r.requirement.scope,reason:'Existing rule preserved.'}))],programmesToInsert:[],deletions:[],relationshipMigrations:[]};report.manifestHash=hash(report);
  await fs.writeFile('docs/catalogue-cleanup/stam-dry-run.json',JSON.stringify(report,null,2));console.log(JSON.stringify({hash:report.manifestHash,programmes:rows.length,newRequirements:report.requirements.length,held:report.held},null,2));
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/prepare-uthm-stam.js'))try{await prepare();}finally{await db.$disconnect();}
