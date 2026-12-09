import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const dir='docs/uitm-esyarat-2026-11-08',cache='tmp/uitm-esyarat-2026-11-08',clean=s=>s.replace(/\s+/g,' ').trim();
const rows=[];for(const key of ['degree','diploma']){
 const html=await fs.readFile(cache+'/'+key+'.html','utf8'),dom=load(html);
 dom('tr').each((_,e)=>{const cells=dom(e).children('td').toArray().map(c=>clean(dom(c).text())),i=cells.findIndex(c=>/^[A-Z]{2,6}\s*\d{3}$/.test(c));if(i<0)return;const name=cells[i+1];if(!name)return;rows.push({code:cells[i].replace(/\s/g,''),name,level:/ASASI/.test(name)?'FOUNDATION':key==='degree'?'BACHELOR_DEGREE':'DIPLOMA',sourceUrl:'https://online.uitm.edu.my/'+key+'.cfm'});});
}
await fs.writeFile(dir+'/additional-programmes.json',JSON.stringify(rows,null,2));
const inventory=JSON.parse(await fs.readFile(dir+'/source-inventory.json','utf8')),downloads=JSON.parse(await fs.readFile(dir+'/downloads.json','utf8')),attempts=[];
for(const code of ['AD290','AD291','FF125']){
 const reference=rows.find(r=>r.code===code);if(!reference)throw Error('Code absent from official programme list: '+code);
 if(downloads.some(r=>r.codes.includes(code)))continue;
 for(const prefix of ['UITM','UiTM']){
  const url=`https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/${prefix}-${code}.pdf`,res=await fetch(url,{signal:AbortSignal.timeout(20000)}),bytes=Buffer.from(await res.arrayBuffer());
  const item={url,label:reference.name,codes:[code],officialProgrammeList:reference.sourceUrl,discovery:'Public filename candidate, not an e-Syarat hyperlink; PDF identity must be verified.',httpStatus:res.status,checkedAt:new Date().toISOString()};
  if(res.ok&&bytes.subarray(0,5).toString()==='%PDF-'){
   item.file=cache+'/'+createHash('sha256').update(url).digest('hex').slice(0,12)+'-'+prefix+'-'+code+'.pdf';item.sha256=createHash('sha256').update(bytes).digest('hex');item.status='DOWNLOADED';item.finalUrl=res.url;await fs.writeFile(item.file,bytes);downloads.push(item);attempts.push(item);break;
  }else{item.status='HTTP_ERROR';attempts.push(item);}
 }
}
await fs.writeFile(dir+'/supplement-attempts.json',JSON.stringify(attempts,null,2));await fs.writeFile(dir+'/downloads.json',JSON.stringify(downloads,null,2));
console.log(JSON.stringify({additionalListRows:rows.length,supplementDownloads:attempts.filter(a=>a.file).length,failed:attempts.filter(a=>!a.file).map(a=>({codes:a.codes,url:a.url,httpStatus:a.httpStatus}))}));
