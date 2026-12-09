// Read-only: check each source independently, retain failures as evidence.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const root='tmp/bulk-completion-2026-11-07',out='docs/bulk-completion-2026-11-07';
const $=load(await fs.readFile('tmp/course-completion/uitm-directory.html','utf8'));
const records=$('tr').toArray().map(e=>({title:$(e).text().replace(/\s+/g,' ').trim(),indexLink:$(e).find('a[href]').attr('href')})).filter(r=>r.indexLink?.includes('afb.my/UITM-'));
const audit=JSON.parse(await fs.readFile(out+'/before.json','utf8'));
const codes=new Set(audit.programmes.filter(p=>p.university==='UiTM').map(p=>p.officialCode));
const queue=records.map(r=>({...r,key:r.indexLink.split('/').at(-1).replace(/\.pdf$/i,'')})).filter(r=>codes.has(r.key.replace('UITM-',''))||r.key.includes('TABURAN'));
const results=[];let next=0;
async function worker(){while(next<queue.length){const r=queue[next++],url='https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/'+r.key+'.pdf',file=root+'/'+r.key+'.pdf';
 try{let b;try{b=await fs.readFile(file);}catch{const res=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('HTTP '+res.status);b=Buffer.from(await res.arrayBuffer());if(b.subarray(0,5).toString()!=='%PDF-')throw Error('Non-PDF response');await fs.writeFile(file,b);}
 results.push({...r,url,file,sha256:createHash('sha256').update(b).digest('hex'),checkedAt:new Date().toISOString(),status:'DOWNLOADED_IDENTITY_REVIEW_REQUIRED'});
 }catch(e){results.push({...r,url,status:'INACCESSIBLE',error:e.cause?.message||e.message,checkedAt:new Date().toISOString()});}
 if(results.length%20===0)console.log(JSON.stringify({checked:results.length,total:queue.length,downloaded:results.filter(r=>r.file).length}));
 await fs.writeFile(out+'/uitm-source-checks.json',JSON.stringify(results,null,2));
 }}
await Promise.all(Array.from({length:4},worker));console.log(JSON.stringify({checked:results.length,downloaded:results.filter(r=>r.file).length}));
