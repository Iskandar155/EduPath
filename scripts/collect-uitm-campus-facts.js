// Official programme-specific campus pages, not footer-address inference.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const url='https://terengganu.uitm.edu.my/index.php/en/academic/programme-offered';
const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Directory unavailable');
const bytes=Buffer.from(await response.arrayBuffer()),$=load(bytes.toString());
await fs.writeFile('tmp/course-completion/uitm-terengganu-directory.html',bytes);
const links=$('a[href]').map((i,e)=>({label:$(e).text().trim(),url:new URL($(e).attr('href'),url).href})).get().filter(l=>/^[A-Z]{2,4}\d{3}/.test(l.label)&&l.url.includes('id='));
const unique=[...new Map(links.map(l=>[l.url,l])).values()],out=[];let cursor=0;
await Promise.all(Array.from({length:3},async()=>{while(cursor<unique.length){const link=unique[cursor++];try{
 const r=await fetch(link.url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);
 const b=Buffer.from(await r.arrayBuffer()),$=load(b.toString()),clean=s=>s.replace(/\s+/g,' ').trim();
 const code=link.label.match(/^[A-Z]{2,4}\d{3}/)[0],file=`tmp/course-completion/uitm-campus-${code}.html`;await fs.writeFile(file,b);
 const rows=$('tr').map((i,e)=>$(e).find('td').map((j,c)=>clean($(c).text())).get()).get();
 const fields={};$('tr').each((i,e)=>{const c=$(e).find('td');if(c.length===2){const k=clean(c.eq(0).text()).toLowerCase(),v=clean(c.eq(1).text()).replace(/^:\s*/,'');if(k==='location')fields.campus=v;if(k==='duration of study')fields.duration=v;}});
 out.push({...link,code,file,sha256:createHash('sha256').update(b).digest('hex'),headings:$('h1,h2,h3').map((i,e)=>clean($(e).text())).get(),fields,status:'CANDIDATE_NOT_VERIFIED'});
}catch(e){out.push({...link,error:e.message});}}}));
out.sort((a,b)=>(a.code||'').localeCompare(b.code||''));await fs.writeFile('docs/course-completion/uitm-campus-sources.json',JSON.stringify({directory:{url,sha256:createHash('sha256').update(bytes).digest('hex')},sources:out},null,2));
console.log(JSON.stringify(out.map(({code,label,headings,fields,error})=>({code,label,headings,fields,error})),null,2));
