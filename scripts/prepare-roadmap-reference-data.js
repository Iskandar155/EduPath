// Optional, approved fill-only enrichment. Never run at startup.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PrismaClient,Prisma} from '@prisma/client';
import {hash} from '../server/catalogue.js';
const db=new PrismaClient(),dir='docs/roadmap-2026-11-22';
const asasi='https://asasi.uitm.edu.my/index.php/academic/about-us';
const science='https://asasi.uitm.edu.my/index.php/about-us/science-foundation?print=1&tmpl=component';
const kpm='https://www.moe.gov.my/index.php/tempoh-pengajian';
const updates=[
 {id:39,code:'PI005',provider:'UiTM',level:'FOUNDATION',fields:{categories:['EDUCATION_SOCIAL']},sourceUrl:asasi,evidence:'Exact foundation law code identified by UiTM. EduPath taxonomy mapping to social sciences is a curated broad-field interpretation, not degree acceptance.'},
 {id:486,code:'PI007',provider:'UiTM',level:'FOUNDATION',fields:{categories:['EDUCATION_SOCIAL']},sourceUrl:asasi,evidence:'Exact foundation law code identified by UiTM; curated social-science taxonomy mapping, not a guaranteed progression route.'},
 {id:487,code:'PI009',provider:'UiTM',level:'FOUNDATION',fields:{categories:['ENGINEERING']},sourceUrl:asasi,evidence:'Exact foundation engineering programme identified. Broad field alignment only.'},
 {id:488,code:'PI020',provider:'UiTM',level:'FOUNDATION',fields:{categories:['EDUCATION_SOCIAL']},sourceUrl:asasi,evidence:'Exact Teaching English as a Second Language foundation identified. Curated education taxonomy mapping.'},
 {id:489,code:'PI080',provider:'UiTM',level:'FOUNDATION',fields:{categories:['HEALTH_SCIENCE','TECHNOLOGY','ENGINEERING']},sourceUrl:science,evidence:'Programme-specific study prospects list health/medicine/pharmacy, computer science, civil and electrical engineering faculties. Field alignment only, not named degree acceptance.'},
 {id:472,code:null,provider:'KPM',level:'STPM',fields:{duration:'1.5 years (3 semesters)',categories:['TECHNOLOGY','ENGINEERING','HEALTH_SCIENCE']},sourceUrl:kpm,evidence:'KPM states 1.5 years and three semesters. STEM mapping is curated from the existing KPM STEM stream and its stored entry conditions; actual subject package and degree prerequisites still apply.'},
 {id:473,code:null,provider:'KPM',level:'STPM',fields:{duration:'1.5 years (3 semesters)',categories:['BUSINESS','CREATIVE','EDUCATION_SOCIAL']},sourceUrl:kpm,evidence:'KPM states 1.5 years and three semesters. Social-science field mapping is exploratory and conditional on the actual centre subject package, not a degree progression guarantee.'},
 {id:413,code:'UT6481006',provider:'UTM',level:'BACHELOR_DEGREE',fields:{careers:['Software Engineer','System Analyst','Software Tester']},sourceUrl:'https://comp.utm.my/bachelor-in-software-engineering-w-honours/',evidence:'Three career examples listed in the exact UTM software-engineering programme page. No employment or professional-registration guarantee.'},
 {id:399,code:'UT6526003',provider:'UTM',level:'BACHELOR_DEGREE',fields:{careers:['Civil Engineer']},sourceUrl:'https://civil.utm.my/undergraduate/programme/',evidence:'The exact UTM Bachelor of Civil Engineering page describes civil-engineer career opportunities. No admission, registration or employment guarantee.'}
];
try {
 const args=process.argv.slice(2),mode=args.includes('--apply')?'apply':args.includes('--rollback')?'rollback':'preview';
 if(mode==='preview'){
  const rows=[];
  for(const u of updates){const p=await db.degreeProgramme.findUniqueOrThrow({where:{id:u.id},include:{provider:true}});
   if(p.officialCode!==u.code||p.provider?.code!==u.provider||p.level!==u.level)throw Error('Programme identity mismatch '+u.id);
   for(const field of Object.keys(u.fields))if(p[field]!=null&&(!Array.isArray(p[field])||p[field].length))throw Error('Refuse overwrite of existing '+field+' on '+u.id);
   rows.push({...u,name:p.name,beforeHash:hash(p),before:Object.fromEntries(Object.keys(u.fields).map(f=>[f,p[f]]))});
  }
  const plan={version:1,rows,reviewedAt:'2026-11-22',scope:'Fill only; no grades, requirements, campus, names, IDs, students or history are changed.'};
  await fs.mkdir(dir,{recursive:true});await fs.writeFile(dir+'/reference-preview.json',JSON.stringify({hash:hash(plan),plan},null,2));
  console.log(JSON.stringify({mode,rows:rows.length,hash:hash(plan)}));
 }else{
  const preview=JSON.parse(await fs.readFile(dir+'/reference-preview.json','utf8'));
  if(hash(preview.plan)!==preview.hash)throw Error('Preview altered.');
  if(mode==='apply'){
   if(!args.includes('--approved')||args[args.indexOf('--hash')+1]!==preview.hash)throw Error('Explicit approved preview hash is required.');
   const receipt=JSON.parse(await fs.readFile(args[args.indexOf('--backup')+1],'utf8'));
   const bytes=await fs.readFile(receipt.path);if(bytes.length!==receipt.bytes||createHash('sha256').update(bytes).digest('hex')!==receipt.sha256)throw Error('Backup mismatch.');
  }
  const protectedFingerprint=async()=>{
   const digest=createHash('sha256');
   for(const model of Prisma.dmmf.datamodel.models){if(model.name==='ProgrammeImportLog')continue;
    const key=model.name[0].toLowerCase()+model.name.slice(1);
    const rows=await db[key].findMany({...(key==='degreeProgramme'?{where:{id:{notIn:preview.plan.rows.map(r=>r.id)}}}:{}),orderBy:{id:'asc'}});
    digest.update(JSON.stringify(rows));
   }return digest.digest('hex');
  };
  const before=await protectedFingerprint(),rollback=new Error('ROLLBACK_ONLY');let count=0;
  try{await db.$transaction(async tx=>{
   for(const r of preview.plan.rows){const p=await tx.degreeProgramme.findUniqueOrThrow({where:{id:r.id},include:{provider:true}});if(hash(p)!==r.beforeHash)throw Error('Record changed since preview: '+r.id);
    await tx.degreeProgramme.update({where:{id:r.id},data:{...r.fields,catalogueMetadata:{...p.catalogueMetadata,
     ...(r.fields.categories?{categoryEvidence:r.evidence}:{}),roadmapEnrichment:{sourceUrl:r.sourceUrl,reviewedAt:preview.plan.reviewedAt,evidence:r.evidence,fields:Object.keys(r.fields),sessionBasis:'UNDATED_EDUCATIONAL_REFERENCE',previewHash:preview.hash}}}});count++;
   }
   if(mode==='rollback')throw rollback;
   await tx.programmeImportLog.create({data:{actor:'Approved roadmap reference enrichment',mode:'FILL_ONLY',manifestHash:preview.hash,summary:{ids:preview.plan.rows.map(r=>r.id),fields:preview.plan.rows.map(r=>Object.keys(r.fields))}}});
  },{timeout:60000});}catch(e){if(e!==rollback)throw e;}
  const after=await protectedFingerprint();if(before!==after)throw Error('Protected records changed.');
  const result={mode,updated:count,hash:preview.hash,protectedRecordsUnchanged:true};await fs.writeFile(dir+'/reference-'+mode+'-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
}finally{await db.$disconnect();}
