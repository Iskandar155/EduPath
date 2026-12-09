// Read-only preparation: manually reviewed ACIS programme pages, 28 Oct 2026.
// Imports are separate, insert-only and require the saved preview and a backup.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { load } from 'cheerio';
import { previewRequirements } from '../server/requirements.js';
import { offeringInclude } from '../server/catalogue.js';
import { isApproved } from '../server/catalogueApproval.js';
const db=new PrismaClient(), verifiedAt=new Date().toISOString();
const all=(children,label=null)=>({type:'ALL',children,label});
const any=(children,label=null)=>({type:'ANY',children,label});
const manual=text=>({type:'MANUAL',text});
const grade=(subject,minimum='C')=>({type:'GRADE',qualification:'SPM',subject,minimum});
const arabic=['Bahasa Arab','Bahasa Arab Tinggi','Bahasa Arab Komunikasi','Turath Bahasa Arab','Al-Lughah Al-Arabiah Al-Mu’asirah','Al-Adab Wa Al-Balaghah'];
const islam=['Pendidikan Islam','Tasawwur Islam','Pendidikan Al-Quran dan Al-Sunnah','Pendidikan Syariah Islamiah','Turath Al-Quran dan Al-Sunnah','Turath Dirasat Islamiah','Usul Al-Din','Al-Syariah','Manahij Al-‘Ulum Al-Islamiah'];
const one=(subjects,min)=>any(subjects.map(s=>grade(s,min)));
const population=manual('Permohonan terhad kepada keturunan Melayu, Anak Negeri Sabah/Sarawak dan Orang Asli sebagaimana dasar pada halaman program.');
const practical=manual('Perlu berupaya menjalankan komponen amali.');
const interview=manual('Wajib lulus ujian serta temu duga fakulti.');
const sources=[
  {code:'IC110',id:66,name:'DIPLOMA MUAMALAT',path:'11-diploma-in-muamalat'},
  {code:'IC120',id:67,name:'DIPLOMA PENGURUSAN HALAL',path:'10-dimploma-in-halal-management'},
  {code:'IC130',id:68,name:'DIPLOMA PENDIDIKAN ISLAM',path:'74-pra-diploma-pengajian-islam-2'}
];
try {
  const records=[], evidence=[], retainedApprovals=[];
  for(const s of sources) {
    const o=await db.programmeOffering.findUnique({where:{id:s.id},include:offeringInclude});
    assert.equal(o.programme.officialCode,s.code);assert.equal(o.programme.name,s.name);assert.equal(o.programme.provider.code,'UiTM');
    const url=`https://acis.uitm.edu.my/index.php/component/content/article/${s.path}?Itemid=101&catid=23`;
    const response=await fetch(url,{signal:AbortSignal.timeout(30000)});assert.equal(response.status,200);
    assert.equal(new URL(response.url).hostname,'acis.uitm.edu.my');
    const bytes=Buffer.from(await response.arrayBuffer()), $=load(bytes.toString());
    const body=$('body').text().replace(/\s+/g,' ').trim();
    for(const text of [s.code,'Syarat Am Universiti','Lepasan SPM','Lepasan Pra-Diploma','APEL','Bahasa Inggeris','Bahasa Arab','Matematik'])assert.ok(body.includes(text),`Source changed: ${s.code} ${text}`);
    if(s.code==='IC130')for(const text of ['3.30','TAJ080','B+'])assert.ok(body.includes(text));
    const sourceHash=createHash('sha256').update(bytes).digest('hex');
    const add=(route,scope,rules)=>records.push({offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,requirement:{qualificationRoute:route,scope,verificationStatus:'VERIFIED',sourceUrl:url,academicSession:o.academicSession,verifiedAt,
      conditions:{officialText:'Rujukan halaman program ACIS; syarat am dan syarat khas perlu dibaca bersama. Sesi pengambilan tidak dinyatakan dalam sumber ini.',sourceTitle:`UiTM ACIS — ${s.code} ${s.name}`,sourceHash,programmeCode:s.code,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules}}});
    add('SPM','GENERAL',all([population,{type:'CREDITS',qualification:'SPM',count:3,minimum:'C'},grade('Bahasa Melayu'),manual('Keputusan SPM mulai 2013 memerlukan lulus Sejarah. Kelayakan setara perlu diiktiraf Kerajaan Malaysia.')]));
    const education=s.code==='IC130';
    add('SPM','PROGRAMME_SPECIFIC',all([grade('Bahasa Inggeris'),one(islam,education?'B+':'C'),one(arabic,education?'C':'E'),one(['Matematik','Matematik Tambahan'],education?'C':'E'),...(education?[interview,practical]:[])]));
    const preIslam=education?all([manual('Lulus Naik Taraf Pra-Diploma Pengajian Islam UiTM (IC001/IC002), PNGK sekurang-kurangnya 3.30.'),manual('TAJ080 Bahasa Arab memerlukan sekurang-kurangnya B+.'),interview,practical],'Pra-Diploma Pengajian Islam'):
      manual('Lulus Naik Taraf Pra-Diploma Pengajian Islam UiTM (IC001/IC002).');
    const preOther=all([manual(education?'Lulus Naik Taraf Pra-Diploma UiTM Sains (AS007/AS008), Perdagangan (BA002/BA003), atau Sains STEM C & Sastera (AS002/AS003), PNGK sekurang-kurangnya 3.30.':'Lulus Naik Taraf Pra-Diploma UiTM Sains (PD007/PD008) atau Perdagangan (BA002/BA003).'),one(islam,education?'B+':'C'),one(arabic,education?'C':'E'),...(education?[interview,practical]:[])],'Pra-Diploma lain yang disenaraikan');
    const apel=all([manual('Lulus penilaian MQA melalui ujian aptitud dan portfolio.'),manual('Umur minimum 20 tahun pada tahun permohonan; sekurang-kurangnya lima tahun pengalaman kerja berkaitan.'),manual('Wajib lulus temu duga fakulti.'),...(education?[practical]:[])],'APEL');
    add('OTHER','PROGRAMME_SPECIFIC',all([population,any([preIslam,preOther,apel],'Pra-Diploma atau APEL — laluan alternatif, bukan syarat tambahan SPM')]));
    evidence.push({offeringId:o.id,code:s.code,sourceUrl:url,sourceHash,reviewedAt:verifiedAt,sessionConfirmed:false});
    if(isApproved(o))retainedApprovals.push(o.id);
  }
  const manifest={version:1,records}, preview=await previewRequirements(db,manifest);
  await fs.writeFile('docs/acis-requirements-preview.json',JSON.stringify({manifest,preview,evidence,retainedApprovals,scope:'Insert missing requirements only; preserve existing current-intake approvals atomically after explicit confirmation. Undated faculty policies are not proof of current intake.'},null,2));
  console.log(JSON.stringify({previewHash:preview.previewHash,counts:preview.counts,offerings:sources.map(s=>s.id),retainedApprovals}));
} finally {await db.$disconnect();}
