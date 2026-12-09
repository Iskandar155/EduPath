import 'dotenv/config';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {auditCatalogue,protectedState} from './catalogue-audit-lib.js';
import {hash,offeringInclude} from '../server/catalogue.js';
const dir='docs/uitm-esyarat-2026-11-08',cache='tmp/uitm-esyarat-2026-11-08';
await fs.mkdir(dir,{recursive:true});await fs.mkdir(cache,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex'),clean=s=>(s||'').replace(/\s+/g,' ').trim();
const db=new PrismaClient();
try{
 try{await fs.access(dir+'/before.json');}catch{
  const audit=await auditCatalogue(db),otherProgrammes=await db.degreeProgramme.findMany({where:{NOT:{provider:{code:'UiTM'}}},orderBy:{id:'asc'}}),otherOfferings=await db.programmeOffering.findMany({where:{programme:{NOT:{provider:{code:'UiTM'}}}},include:offeringInclude,orderBy:{id:'asc'}});
  const preserved={otherProgrammes,otherOfferings,universities:await db.university.findMany({orderBy:{id:'asc'}}),providers:await db.educationProvider.findMany({orderBy:{id:'asc'}}),pathways:await db.educationPathway.findMany({orderBy:{id:'asc'}}),packages:await db.subjectPackage.findMany({orderBy:{id:'asc'}}),links:await db.pathwayProgrammeRelation.findMany({orderBy:{id:'asc'}})};
  await fs.writeFile(dir+'/before.json',JSON.stringify(audit,null,2),{flag:'wx'});await fs.writeFile(dir+'/protected.json',JSON.stringify({hash:hash(preserved),student:await protectedState(db)},null,2),{flag:'wx'});
 }
}finally{await db.$disconnect();}
const parent='https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat',pages=[];
for(const [key,url]of [['esyarat',parent],['degree','https://online.uitm.edu.my/degree.cfm'],['diploma','https://online.uitm.edu.my/diploma.cfm']]){
 const r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(key+' HTTP '+r.status);const html=await r.text(),file=cache+'/'+key+'.html';await fs.writeFile(file,html);pages.push({key,url,file,sha256:sha(html),retrievedAt:new Date().toISOString()});
}
const dom=load(await fs.readFile(cache+'/esyarat.html','utf8')),rows=[];
dom('tr').each((_,el)=>{
 const cells=dom(el).children('td'),code=clean(cells.first().text()).match(/^([A-Z]{2,6})\s*(\d{3})\b/),name=clean(cells.eq(1).text()),links=cells.find('a[href]').toArray().map(e=>new URL(dom(e).attr('href'),parent).href);
 if(code&&name)rows.push({code:code[1]+code[2],name,codeText:clean(cells.first().text()),level:/^ASASI/i.test(name)?'FOUNDATION':/^DIPLOMA/i.test(name)?'DIPLOMA':/^(?:IJAZAH )?SARJANA MUDA/i.test(name)?'BACHELOR_DEGREE':'OTHER',links,parent});
});
const campus=dom('a[href]').toArray().map(e=>({label:clean(dom(e).closest('tr').text()),url:new URL(dom(e).attr('href'),parent).href})).filter(l=>/taburan/i.test(l.label+' '+l.url)&&!/^(?:https?:\/\/[^/]+)?[^#]*#/.test(l.url));
const documentLinks=dom('a[href]').toArray().filter(e=>/Muat Turun/i.test(dom(e).text())).map(e=>({url:new URL(dom(e).attr('href'),parent).href,label:clean(dom(e).closest('tr').text())}));
const legacy=load(await fs.readFile('tmp/course-completion/uitm-directory.html','utf8'));
const legacyLinks=new Map();legacy('tr').each((_,e)=>{const c=clean(legacy(e).children('td').first().text()).match(/^([A-Z]{2,3})\s*(\d{3})\b/),a=legacy(e).find('a[href]').first().attr('href');if(c&&a)legacyLinks.set(c[1]+c[2],new URL(a,parent).href);});
const inventory={retrievedAt:new Date().toISOString(),pages,programmes:rows.map(r=>({...r,legacyLink:legacyLinks.get(r.code)||null})),campusDocuments:campus};
await fs.writeFile(dir+'/source-inventory.json',JSON.stringify(inventory,null,2));
const queue=[...new Map([...documentLinks,...campus].filter(l=>/\.pdf(?:[?#]|$)|afb\.my|drive\.google/.test(l.url)).map(l=>[l.url,l])).values()];
const allowed=u=>['uitm.edu.my','afb.my','drive.google.com','docs.google.com','drive.usercontent.google.com','usercontent.google.com'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d));
async function download(url,label,suffix=''){
 const chain=[];let next=url;
 for(let hop=0;hop<10;hop++){
  const u=new URL(next);if(!['https:','http:'].includes(u.protocol)||!allowed(u)||u.username||u.password||u.port)return{url,label,chain,finalUrl:next,status:'UNEXPECTED_REDIRECT_HOST'};
  let r;try{r=await fetch(next,{redirect:'manual',signal:AbortSignal.timeout(20000)});}catch(e){return{url,label,chain,finalUrl:next,status:'FETCH_ERROR',error:e.cause?.message||e.message};}
  const location=r.headers.get('location');chain.push({url:next,httpStatus:r.status,contentType:r.headers.get('content-type'),location});
  if(r.status>=300&&r.status<400&&location){await r.body?.cancel();next=new URL(location,next).href;continue;}
  const bytes=Buffer.from(await r.arrayBuffer());
  if(r.ok&&bytes.subarray(0,5).toString()==='%PDF-'){
   const name=decodeURIComponent(u.pathname.split('/').at(-1)||'document').replace(/[^a-zA-Z0-9_.-]/g,'_'),file=cache+'/'+sha(url).slice(0,12)+'-'+(name.endsWith('.pdf')?name:'document.pdf');await fs.writeFile(file,bytes);return{url,label,chain,finalUrl:next,status:'DOWNLOADED',file,sha256:sha(bytes),bytes:bytes.length};
  }
  const html=bytes.toString('utf8'),title=clean(load(html)('title').text());
  const id=/\/file\/d\/([\w-]+)/.exec(next)?.[1]||u.searchParams.get('id');
  if(id&&u.hostname==='drive.google.com'&&!suffix){const publicUrl='https://drive.google.com/uc?export=download&id='+encodeURIComponent(id);return{url,label,chain,finalUrl:next,status:r.ok?'NON_PDF_RESPONSE':'HTTP_ERROR',httpStatus:r.status,title,publicAttempt:await download(publicUrl,label,'public')};}
  return{url,label,chain,finalUrl:next,status:r.ok?'NON_PDF_RESPONSE':'HTTP_ERROR',httpStatus:r.status,title,accessMessage:/request access|need access|permission|sign in|access denied/i.exec(html)?.[0]||null};
 }
 return{url,label,chain,finalUrl:next,status:'REDIRECT_LIMIT'};
}
let prior=[];try{prior=JSON.parse(await fs.readFile(dir+'/downloads.json','utf8'));}catch{}
const results=[];let cursor=0;
async function worker(){while(cursor<queue.length){const q=queue[cursor++],saved=prior.find(r=>r.url===q.url&&(r.file||r.recoveredAttempt?.file));let result;
 if(saved){const s=saved.file?saved:saved.recoveredAttempt;const bytes=await fs.readFile(s.file);if(sha(bytes)!==s.sha256)throw Error('Cached PDF changed');result=saved;}else result=await download(q.url,q.label);
 const matching=rows.filter(r=>r.links.includes(q.url));result.codes=matching.map(r=>r.code);result.checkedAt=new Date().toISOString();
 if(result.status!=='DOWNLOADED'&&result.publicAttempt?.status!=='DOWNLOADED'&&result.recoveredAttempt?.status!=='DOWNLOADED'){
  result.legacyAttempts=[];for(const old of new Set(matching.map(r=>legacyLinks.get(r.code)).filter(u=>u&&u!==q.url)))result.legacyAttempts.push(await download(old,q.label));
 }
 results.push(result);if(results.length%20===0)console.log(JSON.stringify({checked:results.length,total:queue.length,downloaded:results.filter(r=>r.status==='DOWNLOADED').length}));await fs.writeFile(dir+'/downloads.json',JSON.stringify(results,null,2));}}
await Promise.all(Array.from({length:6},worker));
console.log(JSON.stringify({programmes:rows.length,documents:queue.length,downloaded:results.filter(r=>r.status==='DOWNLOADED').length,campusDocuments:campus.length},null,2));
