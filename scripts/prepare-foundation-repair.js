// Manually reviewed official UiTM programme pages. Preparation only, no DB writes.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {load} from 'cheerio';
import {offeringInclude,hash} from '../server/catalogue.js';
import {publicCourse,previewCourseDetails} from '../server/courseDetails.js';
import {previewRequirements} from '../server/requirements.js';
import {isApproved} from '../server/catalogueApproval.js';
const db=new PrismaClient(),at=new Date().toISOString(),sources=[];
async function source(url){const r=await fetch(url,{signal:AbortSignal.timeout(30000)});assert.ok(r.ok);const bytes=Buffer.from(await r.arrayBuffer()),$=load(bytes.toString());const s={url,hash:createHash('sha256').update(bytes).digest('hex'),title:$('title').text().trim(),text:$('body').text().replace(/\s+/g,' ').trim()};sources.push({url,hash:s.hash,title:s.title,checkedAt:at});return s;}
const all=children=>({type:'ALL',children}),any=children=>({type:'ANY',children});
const grade=(subject,minimum='C')=>({type:'GRADE',qualification:'SPM',subject,minimum});
const manual=text=>({type:'MANUAL',text});
const count=(n,min,exclude)=>({type:'SUBJECT_COUNT',qualification:'SPM',count:n,minimum:min,exclude});
try {
  const intro=await source('https://asasi.uitm.edu.my/index.php/academic/introduction');
  const campus=await source('https://selangor.uitm.edu.my/index.php/ms/?id=26&task=view');
  assert.match(intro.text,/two semesters/i);assert.match(campus.text,/Asasi Undang-undang/i);assert.match(campus.text,/Kampus UiTM Dengkil/i);
  const pages={};for(const kind of ['law','science','engineering','tesl'])pages[kind]=await source(`https://asasi.uitm.edu.my/index.php/about-us/${kind}-foundation`);
  const kinds={PI005:'law',PI007:'law',PI009:'engineering',PI020:'tesl',PI080:'science'};
  const offerings=await db.programmeOffering.findMany({where:{programme:{provider:{code:'UiTM'},officialCode:{in:Object.keys(kinds)}}},include:offeringInclude,orderBy:{id:'asc'}});
  assert.equal(offerings.length,5);const facts=[],requirements=[];
  for(const o of offerings) {
    const code=o.programme.officialCode,kind=kinds[code],s=pages[kind];assert.ok(intro.text.includes(code));
    const c=publicCourse(o),missing={};
    if(!c.facts.campus)missing.campus='UiTM Cawangan Selangor, Kampus Dengkil';
    if(!c.facts.duration)missing.duration='2 semesters';
    if(Object.keys(missing).length)facts.push({offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,facts:missing,provenance:{sourceUrl:s.url,sourceTitle:`UiTM Pusat Asasi — ${code}`,sourceHash:s.hash,verifiedAt:at,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence:`Official programme page and programme-specific contact reviewed. Duration corroborated for all five exact codes by ${intro.url} (SHA256 ${intro.hash}); Dengkil programme list corroborated by ${campus.url} (SHA256 ${campus.hash}). Two semesters retained without guessed years. No current intake claim.`}});
    const citizenship=manual('Malaysian citizenship and Bumiputera status are required by the published policy.');
    const common=[citizenship,{type:'CREDITS',qualification:'SPM',minimum:'C',count:5},grade('Bahasa Melayu'),grade('Sejarah','E')];
    const maths=any([grade('Mathematics'),grade('Additional Mathematics')]);
    let general,specific;
    if(kind==='law') {
      assert.match(s.text,/excluding Mathematics, Additional Mathematics and English Language/);
      general=all([citizenship,grade('English','A-'),maths,count(3,'A-',['Mathematics','Additional Mathematics','English'])]);
      specific=all([grade('English','A-'),maths,count(3,'A-',['English','Mathematics']),manual('Read both sections together: the general section also excludes Additional Mathematics from the three-subject count; the programme section lists English and Mathematics only. Ask UiTM to clarify this wording before applying. These are published targets, not a computed admission decision.')]);
    } else if(kind==='tesl') {
      assert.match(s.text,/Pass Written test and interview/i);
      general=all(common);specific=all([grade('English','A'),count(3,'A-',['English']),maths,manual('A written test and interview must be passed.')]);
    } else {
      assert.match(s.text,/ONE \(1\).*A-.*THREE \(3\).*B/);
      const subjects=kind==='science'?['Physics','Chemistry','Biology','Additional Mathematics']:['Physics','Chemistry','Mathematics','Additional Mathematics'];
      general=all(common);specific=all([...subjects.map(subject=>grade(subject,'B')),{type:'AT_LEAST',count:1,children:subjects.map(subject=>grade(subject,'A-'))},grade('English','B'),grade('Bahasa Melayu')]);
    }
    for(const [scope,rules] of [['GENERAL',general],['PROGRAMME_SPECIFIC',specific]])requirements.push({offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,requirement:{qualificationRoute:'SPM',scope,verificationStatus:'VERIFIED',sourceUrl:s.url,academicSession:o.academicSession,verifiedAt:at,conditions:{officialText:kind==='law'?'Distinction (A-) in English Language':'Be Malaysian citizen with Bumiputera status.',sourceTitle:`UiTM Pusat Asasi — ${code}: entry requirements`,sourceHash:s.hash,programmeCode:code,sessionBasis:'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules}}});
  }
  const factsManifest={version:1,records:facts},requirementsManifest={version:1,records:requirements};
  const factsPreview=facts.length?await previewCourseDetails(db,factsManifest):{rows:[],counts:{MATCH:0}},requirementsPreview=await previewRequirements(db,requirementsManifest);
  const report={generatedAt:at,factsManifest,requirementsManifest,factsPreview,requirementsPreview,sources,retainedApprovals:offerings.filter(isApproved).map(o=>o.id),held:['Law source wording differs between general and specific subject exclusions; both are retained as separate partial verified source statements, with manual clarification required.','Undated policies do not establish current-session availability.']};
  report.approvalHash=hash(report);
  const output=process.argv.find(a=>a.startsWith('--output='))?.slice(9)||'docs/foundation-repair-preview.json';
  await fs.writeFile(output,JSON.stringify(report,null,2));
  console.log(JSON.stringify({approvalHash:report.approvalHash,facts:factsPreview.counts,requirements:requirementsPreview.counts,retainedApprovals:report.retainedApprovals,ids:offerings.map(o=>({programme:o.programmeId,offering:o.id,code:o.programme.officialCode}))},null,2));
} finally {await db.$disconnect();}
