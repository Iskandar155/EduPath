// Entire 22-row official poster visually reviewed; preserve one unresolved award.
// Existing identities are reused; no existing programme fields are overwritten.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { manifestSchema, previewImport } from '../server/catalogue.js';
const db = new PrismaClient();
const sourceUrl='https://www.uthm.edu.my/images/intake/Iklan-Pengambilan-Sem-II-Sesi-20262027_15102026.jpg';
const listed = [
 ['BFF','Sarjana Muda Kejuruteraan Awam dengan Kepujian'],
 ['BEA','Sarjana Muda Kejuruteraan Elektronik (Robotik dan Sistem Kecerdasan Buatan) dengan Kepujian'],
 ['BES','Sarjana Muda Kejuruteraan Elektronik (Semikonduktor dan Reka Bentuk Litar Bersepadu) dengan Kepujian'],
 ['BEJ','Sarjana Muda Kejuruteraan Elektronik dengan Kepujian'],
 ['BEV','Sarjana Muda Kejuruteraan Elektrik dengan Kepujian'],
 ['BDD','Sarjana Muda Kejuruteraan Mekanikal dengan Kepujian'],
 ['BDJ','Sarjana Muda Teknologi Kejuruteraan Mekanikal (Loji) dengan Kepujian'],
 ['BDM','Sarjana Muda Teknologi Kejuruteraan Aeronautik (Penyenggaraan Pesawat Terbang) dengan Kepujian'],
 ['BDX','Sarjana Muda Teknologi Kejuruteraan (Pembuatan Pesawat) dengan Kepujian'],
 ['BBA','Sarjana Muda Pendidikan Vokasional (Pemesinan Am) dengan Kepujian'],
 ['BBB','Sarjana Muda Pendidikan Vokasional (Binaan Bangunan) dengan Kepujian'],
 ['BBC','Sarjana Muda Pendidikan Vokasional (Katering) dengan Kepujian'],
 ['BBD','Sarjana Muda Pendidikan Vokasional (Kimpalan dan Fabrikasi Logam) dengan Kepujian'],
 ['BBE','Sarjana Muda Pendidikan Vokasional (Elektrik dan Elektronik) dengan Kepujian'],
 ['BBG','Sarjana Muda Pendidikan Vokasional (Penyejukbekuan dan Penyamanan Udara) dengan Kepujian'],
 ['BBT','Sarjana Muda Teknologi Multimedia Kreatif dengan Pendidikan dengan Kepujian'],
 ['BIK','Sarjana Muda Kejuruteraan Perisian dengan Kepujian'],
 ['BIM','Sarjana Muda Sains Komputer (Pengkomputeran Multimedia) dengan Kepujian'],
 ['BIW','Sarjana Muda Sains Komputer (Teknologi Web) dengan Kepujian'],
 ['BWA','Sarjana Muda Sains (Matematik Teknologi) dengan Kepujian'],
 ['BWC','Sarjana Muda Sains (Fizik Gunaan) dengan Kepujian'],
 ['BWQ','Sarjana Muda Sains (Statistik Industri) dengan Kepujian']
];
try {
 const bytes = await fs.readFile('tmp/pdfs/uthm-intake-2026-2027.jpg');
 const sourceHash = createHash('sha256').update(bytes).digest('hex');
 assert.equal(sourceHash,'75ce3559944186c145c685cf52615954270b93001a73050a59330c01cd65f51f','Poster changed: visually review again before preparing an import.');
 const mapping = JSON.parse(await fs.readFile('docs/uthm-identity-enrichment-preview.json','utf8'));
 const records=[], reconciliation=[];
 for (const [code,posterName] of listed) {
   const match=mapping.rows.find(r=>r.internalCode===code);
   if (!match?.matchedProgrammeId) {reconciliation.push({code,posterName,status:'HELD_AWARD_NAME_CONFLICT',reason:'Book/poster say Software Engineering, stored web directory says Computer Science (Software Engineering). No rename/merge/duplicate without review.'});continue;}
   const p=await db.degreeProgramme.findUnique({where:{id:match.matchedProgrammeId},include:{provider:true}});
   assert.equal(p.provider.code,'UTHM');assert.equal(p.level,'BACHELOR_DEGREE');assert.equal(p.name,match.currentName);
   records.push({provider:'UTHM',sourceIdentity:p.catalogueMetadata.sourceIdentity,nameBm:p.nameBm,nameEn:p.nameEn,officialCode:p.officialCode,level:p.level,
     faculty:p.faculty,fieldOfStudy:p.fieldOfStudy,categories:p.categories||[],categoryEvidence:p.catalogueMetadata.categoryEvidence||null,duration:p.duration,
     academicSession:'2026/2027',intake:'Semester II',applicationRoute:'UTHM online intake',verificationStatus:'VERIFIED',
     source:{url:sourceUrl,title:'UTHM Permohonan Kemasukan Sarjana Muda Semester II Sesi Akademik 2026/2027 (15 October 2026)',retrievedAt:'2026-10-26T06:25:00.000Z',contentHash:sourceHash,scope:'SESSION_PROGRAMME_LIST',
       evidence:`Visually reviewed entire poster: ${code} — ${posterName}. Application: https://wapps.uthm.edu.my/intake/ ; 17 October 2026 08:00 to 17 November 2026 17:00. Programme ID ${p.id} reused with its stored name; no old identity fields overwritten. Campus, mode and prerequisites not stated on this poster; not inferred.`}});
   reconciliation.push({code,posterName,programmeId:p.id,storedName:p.name,status:'MATCHED_NEW_SESSION_OFFERING'});
 }
 assert.equal(listed.length,22);assert.equal(records.length,21);
 const manifest=manifestSchema.parse({version:1,records}),preview=await previewImport(db,manifest);
 assert.equal(preview.possibleDuplicates,0);assert.equal(preview.counts.UPDATE_REQUIRES_APPROVAL,0);
 await fs.writeFile('prisma/data/uthm-current-intake-reviewed.json',JSON.stringify(manifest,null,2));
 await fs.writeFile('docs/uthm-current-intake-review.json',JSON.stringify({reviewedAt:new Date().toISOString(),databaseWrites:0,sourceUrl,sourceHash,listed:listed.length,reconciliation,preview},null,2));
 console.log(JSON.stringify({listed:listed.length,matched:records.length,held:reconciliation.filter(r=>r.status.startsWith('HELD')),preview:preview.counts,hash:preview.manifestHash}));
} finally {await db.$disconnect();}
