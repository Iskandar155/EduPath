// Transcribed from all six visually reviewed pages (printed pp.64–69).
// No claim of an explicit 2026/2027 intake: the document is labelled 2026 only.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {manifestSchema,previewImport} from '../server/catalogue.js';
import {requirementManifest,previewRequirements} from '../server/requirements.js';
const db=new PrismaClient();
const url='https://kemasukan.upsi.edu.my/wp-content/uploads/2026/07/SYARAT-DIPLOMA.pdf';
const general='Calon mestilah memiliki Sijil Pelajaran Malaysia (SPM) dengan mendapat sekurang-kurangnya TIGA (3) kepujian termasuk Bahasa Melayu dan lulus dalam mata pelajaran Sejarah.';
const g=(subject,minimum)=>({type:'GRADE',qualification:'SPM',subject,minimum});
const all=(...children)=>({type:'ALL',children}),any=(...children)=>({type:'ANY',children});
const manual=text=>({type:'MANUAL',text});
const special='MEMENUHI SYARAT AM UNIVERSITI DAN\n';
const rows=[
 ['Diploma Bahasa Inggeris','A2150 / UA4224001','64',
 'Minimum Gred A- di peringkat SPM dalam mata pelajaran Bahasa Inggeris\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Matematik\ndan\nLulus Ujian Khas dan temu duga yang ditetapkan',all(g('Bahasa Inggeris','A-'),g('Matematik','E'),manual('Lulus Ujian Khas dan temu duga yang ditetapkan'))],
 ['Diploma Bahasa Etnik','A2151 / UA4222001','64',
 'Minimum Gred E di peringkat SPM dalam mata pelajaran Matematik\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Bahasa Iban/ Bahasa Kadazandusun/ Bahasa Semai\natau\nPenutur natif atau bukan natif yang berkebolehan berbahasa bagi Bahasa Iban/ Bahasa Kadazandusun/ Bahasa Semai\ndan\nLulus Ujian Khas dan temu duga yang ditetapkan',null],
 ['Diploma Keusahawanan','A2212 / UA4345001','64',
 'Minimum Gred C dalam dua (2) mata pelajaran berikut di peringkat SPM:\n• Matematik/ Matematik Tambahan\n• Bahasa Inggeris',all(any(g('Matematik','C'),g('Matematik Tambahan','C')),g('Bahasa Inggeris','C'))],
 ['Diploma Sains Sukan dan Kejurulatihan','A2039 / UA4813001','65–66',
 '1. Mendapat sekurang-kurangnya Gred C dalam mana-mana satu (1) mata pelajaran berikut di peringkat SPM:\n• Sains Tambahan/ Sains/ Fizik/ Biologi/ Kimia/ Sains Sukan\ndan\nMendapat sekurang-kurangnya Gred C dalam mana-mana satu (1) mata pelajaran lain di peringkat SPM\ndan\nMendapat sekurang-kurangnya Gred E dalam dua (2) mata pelajaran berikut di peringkat SPM\n• Bahasa Inggeris\n• Matematik\ndan\nSekurang-kurangnya mewakili negeri dalam bidang sukan dalam tempoh dua (2) tahun terkini.\natau\n2. Mendapat sekurang-kurangnya Gred E dalam mana-mana satu (1) mata pelajaran berikut di peringkat SPM:\n• Sains Tambahan/ Sains/ Fizik/ Biologi/ Kimia/ Sains Sukan\ndan\nMendapat sekurang-kurangnya Gred E dalam mana-mana satu (1) mata pelajaran lain di peringkat SPM\ndan\nMendapat sekurang-kurangnya Gred E dalam dua (2) mata pelajaran berikut di peringkat SPM\n• Bahasa Inggeris\n• Matematik\ndan\nSekurang-kurangnya pernah dan sedang menyertai kejohanan sukan utama peringkat Kebangsaan/ Asia/ Dunia atau\nSekurang-kurangnya sedang bernaung di bawah kelab/ persatuan sukan utama negeri/negara yang terikat dengan jadual latihan\natau\n3. Mendapat sekurang-kurangnya PNGK 3.00 dan lulus semua kursus di peringkat Pra Diploma Sains Sukan dan Kejurulatihan\ndan\n4. Lulus temu duga dan ujian kecergasan fizikal yang ditetapkan',null],
 ['Diploma Pendidikan Awal Kanak-Kanak','A2520 / UA4143001','66',
 'Minimum Gred B dalam dua (2) mata pelajaran berikut di peringkat SPM:\n• Bahasa Melayu\n• Bahasa Inggeris\ndan\nMinimum Gred C+ dalam dua (2) mata pelajaran berikut di peringkat SPM:\n• Matematik\n• Sains/ Fizik/ Kimia/ Biologi/ Sains Tambahan\ndan\nMinimum Gred C dalam mana-mana satu (1) mata pelajaran berikut di peringkat SPM:\n• Sejarah\n• Pendidikan Islam\n• Pendidikan Moral\n• Pend. Al-Quran dan Al-Sunnah\n• Pend. Syariah Islamiah\n• Tasawwur Islam\n• Usul Al-Din\n• Al-Syariah\n• Manahij Al-Ulum Al-Islamiah\n• Al-Lughah Al-Arabiah Al-Mu’asirah\n• Al-Adab Wa Al-Balaghah\n• Hifz Al-Quran\n• Maharat Al-Quran\n• Turath Dirasat Al-Islamiah\n• Turath Al-Quran Wa Al-Sunnah\n• Turath Bahasa Arab\ndan\nMinimum Gred C dalam mana-mana satu (1) mata pelajaran lain di peringkat SPM.\ndan\nLulus ujian khas dan temu duga yang ditetapkan',null],
 ['Diploma Sains','A2000 / UA4440001','67',
 'Minimum Gred C di peringkat SPM dalam mata pelajaran Matematik\ndan\nMinimum Gred C dalam mana-mana satu (1) mata pelajaran berikut di peringkat SPM:\n• Fizik\n• Kimia\n• Biologi\ndan\nMinimum Gred C dalam mana-mana satu (1) mata pelajaran berikut di peringkat SPM:\n• Matematik Tambahan\n• Lukisan Kejuruteraan\n• Pengajian Kejuruteraan Awam\n• Pengajian Kejuruteraan Mekanikal\n• Pengajian Kejuruteraan Elektrik dan Elektronik\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Bahasa Inggeris',all(g('Matematik','C'),any(...['Fizik','Kimia','Biologi'].map(s=>g(s,'C'))),any(...['Matematik Tambahan','Lukisan Kejuruteraan','Pengajian Kejuruteraan Awam','Pengajian Kejuruteraan Mekanikal','Pengajian Kejuruteraan Elektrik dan Elektronik'].map(s=>g(s,'C'))),g('Bahasa Inggeris','E'))],
 ['Diploma Sains (Matematik)','A2002 / UA4461001','67',
 'Minimum Gred C di peringkat SPM dalam mata pelajaran Matematik\ndan\nMinimum Gred E dalam dua (2) mata pelajaran berikut di peringkat SPM:\n• Matematik Tambahan\n• Bahasa Inggeris',all(g('Matematik','C'),g('Matematik Tambahan','E'),g('Bahasa Inggeris','E'))],
 ['Diploma Teknologi Makmal','A2003 / UA4545001','67',
 'Minimum Gred C di peringkat SPM dalam mata pelajaran Matematik\ndan\nMinimum Gred C dalam mana-mana satu (1) mata pelajaran berikut di peringkat SPM:\n• Fizik\n• Kimia\n• Biologi\n• Sains Tambahan\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Bahasa Inggeris',all(g('Matematik','C'),any(...['Fizik','Kimia','Biologi','Sains Tambahan'].map(s=>g(s,'C'))),g('Bahasa Inggeris','E'))],
 ['Diploma Sains Komputer','A2813 / UA4481001','68',
 'Minimum Gred C di peringkat SPM dalam mata pelajaran Matematik\ndan\nMinimum Gred C dalam mana-mana dua (2) mata pelajaran berikut di peringkat SPM:\n• Matematik Tambahan\n• Sains Komputer\n• Produksi Multimedia\n• Grafik Berkomputer/ Reka Bentuk Grafik Digital\n• Sains\n• Kimia\n• Fizik\n• Biologi\n• Prinsip Perakaunan\n• Pengajian Kejuruteraan Mekanikal\n• Pengajian Kejuruteraan Awam\n• Pengajian Kejuruteraan Elektrik dan Elektronik\n• Teknologi Kejuruteraan/ Asas Kelestarian\n• Lukisan Kejuruteraan\n• Grafik Komunikasi Teknikal\n• Perniagaan\n• Pengajian Keusahawanan\n• Reka Cipta\n• Sains Tambahan\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Bahasa Inggeris',null],
 ['Diploma Reka Bentuk Dan Pembangunan Permainan','A2160 / UA4481002','68',
 'Minimum Gred C di peringkat SPM dalam mata pelajaran Matematik\ndan\nMendapat sekurang-kurangnya Gred C dalam mana-mana dua (2) mata pelajaran yang belum diambil kira pada peringkat SPM.\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Bahasa Inggeris\ndan\nWajib menghantar portfolio mengikut format yang telah ditetapkan.',null],
 ['Diploma Muzik','A2112 / UA4212001','69',
 'Minimum Gred E di peringkat SPM dalam mata pelajaran Matematik\ndan\nLulus Ujian Khas (permainan alat muzik atau nyanyian) dan ujian pendengaran muzik (aural test)',all(g('Matematik','E'),manual('Lulus Ujian Khas (permainan alat muzik atau nyanyian) dan ujian pendengaran muzik (aural test)'))],
 ['Diploma Tarian','A2125 / UA4212002','69',
 'Minimum Gred E di peringkat SPM dalam mata pelajaran Matematik\ndan\nLulus Ujian Khas dan Temu Duga',all(g('Matematik','E'),manual('Lulus Ujian Khas dan Temu Duga'))],
 ['Diploma Teater','A2126 / UA4212003','69',
 'Minimum Gred E di peringkat SPM dalam mata pelajaran Matematik\ndan\nLulus Ujian Khas dan Temu Duga',all(g('Matematik','E'),manual('Lulus Ujian Khas dan Temu Duga'))],
 ['Diploma Turath Islami','A2201 / UA4220001','69',
 'Minimum Gred C dalam mana-mana dua (2) mata pelajaran berikut pada peringkat SPM:\n• Bahasa Arab/ Bahasa Arab Tinggi/ Turath Bahasa Arab/ Al-Lughah Al-Arabiyyah Al-Mu’asirah/ Bahasa Arab (Komunikasi)/ Al-Adab Wa Al-Balaghah\n• Pendidikan Islam/ Pendidikan Syari’ah Islamiah/ Hifz Al-Quran/ Usul Al-Din/ Pendidikan Al-Quran dan Al-Sunnah/ Maharat Al-Quran/ Al-Syariah/ Tasawwur Islam/ Manahij Al-Ulum Al-Islamiah/ Turath Al-Dirasat Islamiah/ Turath Al-Quran dan Al-Sunnah\ndan\nMinimum Gred E di peringkat SPM dalam mata pelajaran Matematik\ndan\nLulus ujian khas atau temuduga',null]
];
try {
 const bytes=await fs.readFile('tmp/pdfs/upsi-diploma-2026.pdf'),sourceHash=createHash('sha256').update(bytes).digest('hex');
 if(sourceHash!=='887f9e015c2c6f604ff814e47698fd9a6c2beaa7d2d5ac861b71c7dd791bd458')throw Error('Source changed; review the PDF again.');
 const verifiedAt='2026-10-25T10:30:00.000Z',records=[],missing=[];
 for(const [name,code,pages,description,rules] of rows) {
  const requirements=[{scope:'GENERAL',officialText:general,rules:all({type:'CREDITS',qualification:'SPM',count:3,minimum:'C'},g('Bahasa Melayu','C'),g('Sejarah','E'))},
    {scope:'PROGRAMME_SPECIFIC',officialText:special+description,rules:rules||manual(description)}].map(r=>({qualificationRoute:'SPM',scope:r.scope,verificationStatus:'VERIFIED',sourceUrl:url,academicSession:null,verifiedAt,
      conditions:{officialText:r.officialText,rules:r.rules,sourceTitle:'Buku Panduan & Syarat Kemasukan UPSI 2026 — Diploma',sourcePages:r.scope==='GENERAL'?'64':pages,sourceHash,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',additional:['Reviewed printed programme code: '+code,'2026 document; a particular academic intake is not stated. Complex alternatives and special tests require manual review.']}}));
  const o=await db.programmeOffering.findFirst({where:{academicSession:null,programme:{provider:{code:'UPSI'},level:'DIPLOMA',name}}});
  if(name==='Diploma Bahasa Etnik')missing.push({provider:'UPSI',sourceIdentity:'A2151',officialCode:'UA4222001',nameBm:name,level:'DIPLOMA',faculty:'Fakulti Bahasa dan Komunikasi',requirements,
    source:{url,title:'Buku Panduan & Syarat Kemasukan UPSI 2026 — Diploma',retrievedAt:verifiedAt,contentHash:sourceHash,scope:'OFFICIAL_DIRECTORY',evidence:'Printed page 64: Diploma Bahasa Etnik; UA4222001; A2151; Fakulti Bahasa dan Komunikasi. Intake/session not stated.'}});
  else if(o)records.push(...requirements.map(requirement=>({offeringId:o.id,provider:'UPSI',programmeName:name,requirement})));
  else throw Error('Reviewed programme identity missing: '+name);
 }
 const manifest=requirementManifest.parse({version:1,records}),preview=await previewRequirements(db,manifest);
 await fs.writeFile('prisma/data/upsi-diploma-requirements-reviewed.json',JSON.stringify(manifest,null,2));
 await fs.writeFile('docs/upsi-diploma-requirements-preview.json',JSON.stringify(preview,null,2));
 let newPreview=null;if(missing.length){const newManifest=manifestSchema.parse({version:1,records:missing});newPreview=await previewImport(db,newManifest);await fs.writeFile('prisma/data/upsi-missing-diploma-reviewed.json',JSON.stringify(newManifest,null,2));}
 console.log(JSON.stringify({programmesReviewed:rows.length,requirements:preview.counts,previewHash:preview.previewHash,missingProgramme:newPreview?.counts,newHash:newPreview?.manifestHash},null,2));
}finally{await db.$disconnect();}
