// Read-only preparation. Reviewed page sections are asserted before proposing facts.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {load} from 'cheerio';
import {createHash} from 'node:crypto';
const db=new PrismaClient(),records=[],date=new Date().toISOString();
const descriptions={25:'Training in civil engineering practice, technical problem-solving and further study preparation.',132:'Training in electrical engineering for technical work and progression to further study.',133:'Training in mechanical engineering techniques, practical problem-solving and professional practice.',144:'Information technology training covering technical problem-solving, professional skills and further study preparation.',145:'Animation technology training with practical skills for animation and related creative technology work.',147:'Training in chemical engineering technology combining theoretical and practical skills.',146:'Applied science training combining theoretical knowledge, practical work and professional skills.'};
try {
 const offerings=await db.programmeOffering.findMany({include:{source:true,programme:{include:{provider:true}}}});
 for(const id of [25,132,133,144,145,147,146]){
  const url='https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id='+id+'&catid=9';
  const response=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Source unavailable: '+url);
  const bytes=Buffer.from(await response.arrayBuffer()),$=load(bytes.toString());$('script,style,nav,footer,header').remove();
  const content=$('body').text().replace(/\s+/g,' ');
  if(!content.includes('5 Semesters')||!content.includes('Full-Time')||!content.includes('July/August'))throw Error('Source changed: review Quick Info again: '+url);
  const matches=offerings.filter(o=>o.programme.provider?.code==='UTHM'&&o.programme.level==='DIPLOMA'&&new URL(o.programme.catalogueMetadata.sourceIdentity).searchParams.get('id')?.split(':')[0]===String(id));
  if(matches.length!==1)throw Error('Ambiguous offering: '+url);const o=matches[0];
  records.push({offeringId:o.id,provider:'UTHM',programmeName:o.programme.name,facts:{description:descriptions[id],duration:'5 semesters',studyMode:o.studyMode||'Full-Time',intake:o.intake||'July/August'},provenance:{sourceUrl:url,sourceTitle:o.programme.name+' — UTHM programme information',sourceHash:createHash('sha256').update(bytes).digest('hex'),verifiedAt:date,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',evidence:'Quick Info: Duration 5 Semesters; Mode Full-Time; Intake July/August. Description summarises the programme-specific About/Course Aims sections. No academic session or campus is inferred.',status:'VERIFIED'}});
 }
 const url='https://space.utm.my/foundation/',response=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Foundation source unavailable');const bytes=Buffer.from(await response.arrayBuffer()),$=load(bytes.toString()),content=$('body').text().replace(/\s+/g,' ');
 if(!content.includes('50 credit hours')||!content.includes('two semesters')||!content.includes('full-time'))throw Error('Foundation source changed; review again.');
 const o=offerings.find(o=>o.programme.provider?.code==='UTM'&&o.programme.level==='FOUNDATION');if(!o)throw Error('No UTM Foundation offering.');
 records.push({offeringId:o.id,provider:'UTM',programmeName:o.programme.name,facts:{description:'Pre-university preparation in engineering, science and social science before further study.',duration:'1 year / 2 semesters',creditUnits:50,applicationChannel:'Direct university application',applicationUrl:'https://space.utm.my/admission-apply-now/',applicationMethod:'Online application through the official SPACE UTM admissions page.',structure:'Two semesters. Physical Science, Life Science and Social Science alternatives; refer to the official curriculum for the subjects within each alternative.'},provenance:{sourceUrl:url,sourceTitle:'SPACE UTM Foundation Programme',sourceHash:createHash('sha256').update(bytes).digest('hex'),verifiedAt:date,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',evidence:'Programme details, study mode and FAQ sections specify one year, two semesters, 50 credits and the official online application link. No application window or current session inferred.',status:'VERIFIED'}});
 console.log(JSON.stringify({version:1,records},null,2));
}finally{await db.$disconnect();}
