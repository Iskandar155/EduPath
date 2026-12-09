import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const a=JSON.parse(await fs.readFile('docs/course-completion/before.json','utf8'));
const clean=v=>v.replace(/\s+/g,' ').trim();
const rows=a.programmes.filter(p=>p.university==='UTHM'&&p.status==='ACTIVE'&&p.sourceIdentity?.startsWith('https://')&&(p.gaps.includes('CAMPUS_MISSING')||p.gaps.includes('DURATION_MISSING')));
const out=[];let cursor=0;
await Promise.all(Array.from({length:4},async()=>{while(cursor<rows.length){const p=rows[cursor++];try{
 const r=await fetch(p.sourceIdentity,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);
 const b=Buffer.from(await r.arrayBuffer()),$=load(b.toString());
 const file=`tmp/course-completion/uthm-${p.id}.html`;await fs.writeFile(file,b);
 $('script,style,nav,footer').remove();const text=clean($('body').text());
 const headings=$('h1,h2,h3').map((i,e)=>clean($(e).text())).get();
 const facts=$('li').filter((i,e)=>!$(e).find('li').length).map((i,e)=>clean($(e).text())).get().filter(v=>/^(Campus|Duration|Mode)\b/.test(v));
 out.push({programmeId:p.id,name:p.name,code:p.officialCode,url:p.sourceIdentity,file,sha256:createHash('sha256').update(b).digest('hex'),headings,facts,context:text.match(/.{0,80}(?:Campus|Duration).{0,100}/g),status:'CANDIDATE_NOT_VERIFIED'});
}catch(e){out.push({programmeId:p.id,url:p.sourceIdentity,error:e.message});}}}));
out.sort((a,b)=>a.programmeId-b.programmeId);await fs.writeFile('docs/course-completion/uthm-sources.json',JSON.stringify(out,null,2));
console.log(JSON.stringify(out.map(({programmeId,name,facts,context,error})=>({programmeId,name,facts,context,error})),null,2));
