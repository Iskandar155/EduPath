// Read-only preparation; creates no database records and applies no updates.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {previewCourseDetails} from '../server/courseDetails.js';
const db=new PrismaClient();
const sources=[
 ['IC110','11-diploma-in-muamalat','Pengajian muamalat yang menyokong persediaan dalam kewangan Islam, perbankan, takaful dan perniagaan.'],
 ['IC120','10-dimploma-in-halal-management','Pengajian pengurusan halal untuk meneroka bidang makanan, perkhidmatan, jaminan kualiti dan industri berkaitan.'],
 ['IC130','74-pra-diploma-pengajian-islam-2','Persediaan dalam pendidikan Islam melalui ilmu teras Islam, pengetahuan profesional dan pendekatan pengajaran.']
];
try {
 const records=[];
 for(const [code,slug,description] of sources){
  const sourceUrl=`https://acis.uitm.edu.my/index.php/component/content/article/${slug}?Itemid=101&catid=23`;
  const response=await fetch(sourceUrl,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('Official source unavailable: '+code);
  const bytes=Buffer.from(await response.arrayBuffer()),$=load(bytes.toString());$('script,style,nav,footer').remove();
  const text=$('body').text().replace(/\s+/g,' ');
  if(!text.includes(code)||!text.includes('5 semester')||!text.includes('½ tahun'))throw Error('Source changed; re-review '+code);
  const matches=await db.programmeOffering.findMany({where:{programme:{provider:{code:'UiTM'},officialCode:code}},include:{programme:true}});
  if(matches.length!==1)throw Error('Ambiguous offering: '+code);
  const o=matches[0];
  records.push({offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,
   facts:{description,duration:'2.5 years / 5 semesters',department:'Academy of Contemporary Islamic Studies (ACIS)'},
   provenance:{sourceUrl,sourceTitle:`UiTM ACIS ${code} programme profile`,sourceHash:createHash('sha256').update(bytes).digest('hex'),
    verifiedAt:new Date().toISOString(),academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',
    evidence:'Programme profile and study duration reviewed on the official ACIS page. This evidence has no explicit current academic session. Existing catalogue session is retained, not newly verified. No campus, intake, credit total or entry requirement is inferred.',status:'VERIFIED'}});
 }
 const manifest={version:1,records};console.log(JSON.stringify({manifest,preview:await previewCourseDetails(db,manifest)},null,2));
}finally{await db.$disconnect();}
