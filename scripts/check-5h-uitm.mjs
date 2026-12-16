// Local, read-only catalogue comparison. Write a NEW audit proposal only.
// Reuse the original column-aware extraction; never replace a source PDF or DB row.
import 'dotenv/config';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {offeringInclude} from '../server/catalogue.js';
import {displayRequirements} from '../shared/catalogueCompleteness.js';
import {siteDigest} from '../server/uitmDigest.js';
import {normalLevel} from './catalogue-audit-lib.js';
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const root='docs/uitm-esyarat-2026-11-08/';
const data=read('tmp/uitm-esyarat-2026-11-08/structured.json');
const list=[...read(root+'source-inventory.json').programmes,...read(root+'additional-programmes.json')];
const db=new PrismaClient();
const offers=await db.programmeOffering.findMany({where:{programme:{provider:{code:'UiTM'}}},include:offeringInclude,orderBy:{id:'asc'}});
await db.$disconnect();
const results=[],issues=[];
const queue=data.programmes.filter(d=>offers.some(o=>d.codes.includes(o.programme.officialCode)));
function paragraphs(doc,route){
  return doc.blocks.filter(b=>b.routes.includes(route)).map(b=>b.label+'\n[PDF halaman '+b.pages.join(', ')+']\n'+b.text)
    .join('\n\nLALUAN ALTERNATIF / ALTERNATIVE QUALIFICATION BRANCH:\n\n');
}
async function check(doc){
  const url=doc.url;
  if(!/^https:\/\/mediaserveroa\.uitm\.edu\.my\/prod\/bpp_syarat\/syarat\/UITM-[A-Z0-9]+\.pdf$/i.test(url))return;
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(!bytes.subarray(0,5).equals(Buffer.from('%PDF-'))||sha(bytes)!==doc.sha256||sha(readFileSync(doc.file))!==doc.sha256)
    throw Error('SOURCE_CHANGED');
  for(const code of doc.codes){
    const sites=offers.filter(o=>o.programme.officialCode===code);
    if(!sites.length)continue;
    const p=sites[0].programme;
    if(!doc.identityText?.includes(code)||normalLevel(p.level)!==list.find(c=>c.code===code)?.level||
      sites.some(o=>o.programmeId!==p.id)||!doc.general.length||!doc.blocks.length)throw Error('IDENTITY_REVIEW');
    const matches=[];
    for(const o of sites){
      const rs=displayRequirements(o).filter(r=>r.sourceUrl===url&&r.conditions.programmeCode===code&&r.conditions.sourceHash===doc.sha256);
      const general=[...new Set(doc.general.map(g=>g.text))].join('\n\n');
      const routes=[];
      for(const r of rs){
        if(r.scope!=='PROGRAMME_SPECIFIC'||!r.conditions.officialText||r.conditions.officialText!==paragraphs(doc,r.qualificationRoute))continue;
        const g=rs.find(g=>g.scope==='GENERAL'&&g.qualificationRoute===r.qualificationRoute&&g.conditions.officialText.endsWith(general));
        if(!g)continue;
        routes.push([r.qualificationRoute,r.id,g.id]);
      }
      if(routes.length)matches.push([o.id,routes,siteDigest(o,displayRequirements(o))]);
    }
    if(matches.length)results.push({id:p.id,code,level:p.level,name:p.name,url,sha256:doc.sha256,sites:matches});
    else issues.push([code,'NO_PAIRED_TEXT']);
  }
}
let cursor=0;
async function worker(){
  while(cursor<queue.length){
    const doc=queue[cursor++];
    try{await check(doc);}catch(e){issues.push([doc.codes.join('/'),e.message]);}
  }
}
await Promise.all(Array.from({length:4},worker));
results.sort((a,b)=>a.id-b.id);
console.log({documents:queue.length,matched:results.length,issues:issues.length},issues.slice(0,6));
writeFileSync('tmp/5h-uitm-pins.json',JSON.stringify({results,issues}),{flag:'wx'});
