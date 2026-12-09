import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const dir='docs/uitm-esyarat-2026-11-08',cache='tmp/uitm-esyarat-2026-11-08';
const sources=[];
const queue=[['CS250','https://fskm.uitm.edu.my/v5/ms/component/content/article/29-cs230-bachelor-of-computer-science-hons-sarjana-muda-sains-komputer-kepujian?Itemid=156&catid=64'],['MC261','https://masscomm.uitm.edu.my/index.php/degree/mc241']];
queue.push(['MC262','https://masscomm.uitm.edu.my/index.php?id=35&option=com_sppagebuilder&view=page']);
for(let n=243;n<=249;n++)queue.push(['MC'+(n+20),'https://masscomm.uitm.edu.my/index.php/degree/mc'+n]);
for(let i=0;i<queue.length;i++){
 const [code,url]=queue[i];
 try{
  const res=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!res.ok){await res.arrayBuffer();throw Error('HTTP '+res.status);}
  const html=await res.text(),dom=load(html),text=dom('main,#sp-main-body').first().text().replace(/\s+/g,' ').trim()||dom('body').text().replace(/\s+/g,' ').trim();
  const file=cache+'/faculty-'+code+'.html';await fs.writeFile(file,html);
  sources.push({code,url,file,status:'DOWNLOADED',sha256:createHash('sha256').update(html).digest('hex'),checkedAt:new Date().toISOString(),text});
  if(code==='MC261')for(const el of dom('a[href]').toArray()){
   const link=new URL(dom(el).attr('href'),url),m=/\/degree\/mc(24[2-9])$/.exec(link.pathname);
   if(link.hostname==='masscomm.uitm.edu.my'&&m&&!queue.some(q=>q[1]===link.href))queue.push(['MC'+(Number(m[1])+20),link.href]);
  }
 }catch(e){sources.push({code,url,status:'ERROR',message:e.message});}
}
await fs.writeFile(dir+'/faculty-gap-sources.json',JSON.stringify(sources,null,2));
console.log(sources.map(s=>({code:s.code,status:s.status,location:s.text?.match(/(?:This programme is offered at|Location:).*?(?:Contact Details|Campus|Duration)/)?.[0]})));
