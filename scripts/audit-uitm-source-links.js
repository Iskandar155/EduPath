// Read-only official-source inventory. A successful redirect is NOT verification
// of a prerequisite, current session or campus distribution.
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
const directory='https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat';
const clean=s=>(s||'').replace(/\s+/g,' ').trim();
const response=await fetch(directory,{signal:AbortSignal.timeout(25000)});
if(!response.ok)throw Error('Official directory unavailable: '+response.status);
const html=await response.text(),$=load(html),programmes=[];
$('tr').each((_,tr)=>{
 const cells=$(tr).children('td'),code=clean(cells.first().text()).match(/^([A-Z]{2,3})\s*(\d{3})\b/);
 const name=clean(cells.eq(1).text());
 if(!code||! /^(ASASI|DIPLOMA|(?:IJAZAH )?SARJANA MUDA)\b/i.test(name))return;
 const url=cells.find('a[href]').first().attr('href');
 programmes.push({code:code[1]+code[2],name,officialParent:directory,linkedUrl:url?new URL(url,directory).href:null});
});
const rows=[...new Map(programmes.map(p=>[p.code,p])).values()],urls=[...new Set(rows.map(p=>p.linkedUrl).filter(Boolean))];
const results=new Map();let cursor=0;
async function inspect(url) {
 const chain=[];let next=url;
 for(let attempt=0;attempt<6;attempt++) {
  const u=new URL(next);
  if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Unexpected URL scheme/credentials/port');
  if(!['afb.my','uitm.edu.my','drive.google.com','docs.google.com','drive.usercontent.google.com'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))return{chain,status:'EXTERNAL_HOST_REVIEW_REQUIRED',finalUrl:next};
  const r=await fetch(next,{redirect:'manual',signal:AbortSignal.timeout(12000)});
  const location=r.headers.get('location');chain.push({url:next,status:r.status,contentType:r.headers.get('content-type')});
  if(r.status>=300&&r.status<400&&location){await r.body?.cancel();next=new URL(location,next).href;continue;}
  // Read only the landing page; no account access, login or approval changes.
  if((r.headers.get('content-type')||'').includes('text/html')){
   const body=await r.text(),title=clean(load(body)('title').text());
   return{chain,finalUrl:next,status:r.ok?'DOCUMENT_REVIEW_REQUIRED':'HTTP_ERROR',title,landingHash:createHash('sha256').update(body).digest('hex')};
  }
  await r.body?.cancel();return{chain,finalUrl:next,status:r.ok?'DOCUMENT_REVIEW_REQUIRED':'HTTP_ERROR'};
 }
 return{chain,finalUrl:next,status:'REDIRECT_LIMIT'};
}
async function worker() {
 while(cursor<urls.length) {const url=urls[cursor++];try{results.set(url,await inspect(url));}catch(e){results.set(url,{status:'FETCH_FAILED',error:e.name+': '+e.message});}}
}
await Promise.all(Array.from({length:6},worker));
const report={checkedAt:new Date().toISOString(),databaseWrites:0,source:directory,directoryHash:createHash('sha256').update(html).digest('hex'),
 programmeCount:rows.length,uniqueLinkedDocuments:urls.length,completenessVerified:false,
 rows:rows.map(p=>({...p,...(results.get(p.linkedUrl)||{status:'NO_DOCUMENT_LINK'})})),
 notice:'Documents hosted outside the university domain must retain this official referral chain and be read in full before verified prerequisites are imported. This inventory itself approves nothing.'};
report.statusCounts=Object.fromEntries([...new Set(report.rows.map(r=>r.status))].map(status=>[status,report.rows.filter(r=>r.status===status).length]));
await fs.writeFile('docs/uitm-source-link-audit.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({programmeCount:report.programmeCount,uniqueLinkedDocuments:urls.length,statusCounts:report.statusCounts,databaseWrites:0}));
