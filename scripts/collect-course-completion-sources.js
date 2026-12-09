// Read-only MySQL inventory and source snapshots. No source is auto-approved.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {auditCatalogue} from './catalogue-audit-lib.js';
const dir='docs/course-completion', cache='tmp/course-completion';
const sources=[
 ['utm-general','https://admission.utm.my/entry-requirements-ug-malaysian/'],
 ['utm-diploma','https://space.utm.my/diploma/'],
 ['utm-diploma-requirements','https://space.utm.my/wp-content/uploads/2026/03/16.3.26-SYARAT-KEMASUKAN-PROGRAM-DIPLOMA-2025-DSPx-.pptx-1.pdf'],
 ['upsi-bachelor','https://kemasukan.upsi.edu.my/?page_id=1121'],
 ['upsi-pamphlet','https://kemasukan.upsi.edu.my/wp-content/uploads/2026/01/pamplet_2026.pdf'],
 ['uitm-cs110','https://fskm.uitm.edu.my/v5/ms/component/content/article/25-cs110-diploma-in-computer-science-diploma-sains-komputer?Itemid=156&catid=60'],
 ['uitm-directory','https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat'],
 ...['FBK','FSK','FKMT','FPM','FTV','FMSP','FSM','FSSK','FPE','FSKIK'].map(f=>['upsi-'+f,'https://kemasukan.upsi.edu.my/wp-content/uploads/2026/06/'+f+'.pdf']),
 ...['CS110.png','CS110-1.jpg','CS110-2.jpg'].map(f=>['uitm-'+f,'https://fskm.uitm.edu.my/v5/images/Syarat_Kemasukan/Diploma/'+f])
];
const db=new PrismaClient();
try{
 await fs.mkdir(dir,{recursive:true});await fs.mkdir(cache,{recursive:true});
 const inventory=await auditCatalogue(db);
 // Never replace the baseline used to verify preservation on later reruns.
 try{await fs.writeFile(`${dir}/before.json`,JSON.stringify(inventory,null,2),{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
 const out=[];
 for(const [key,url] of sources){
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(`HTTP ${r.status}`);
   const b=Buffer.from(await r.arrayBuffer()),pdf=b.subarray(0,5).toString()==='%PDF-',img=/image\/(png|jpeg)/.test(r.headers.get('content-type')||''), $=pdf||img?null:load(b.toString());
   if(!pdf&&/\.pdf(?:$|\?)/i.test(url))throw Error('PDF URL returned non-PDF content; not reviewed');
   const file=`${cache}/${key}${img?'':pdf?'.pdf':'.html'}`;await fs.writeFile(file,b);
   if($)$('script,style,nav,footer').remove();
   const text=$?$('body').text().replace(/\s+/g,' ').trim():null;
   if($)await fs.writeFile(`${cache}/${key}.txt`,text);
   out.push({key,url,finalUrl:r.url,file,sha256:createHash('sha256').update(b).digest('hex'),bytes:b.length,title:$?$('title').text().trim():key,status:'AVAILABLE_NOT_REVIEWED',links:$?$('a[href]').map((i,e)=>({text:$(e).text().trim(),url:new URL($(e).attr('href'),url).href})).get().filter(x=>/syarat|requirement|duration|tempoh|\.pdf|kampus|campus/i.test(x.url+' '+x.text)):[]});
  }catch(e){out.push({key,url,status:'UNAVAILABLE',reason:e.message});}
 }
 await fs.writeFile(`${dir}/sources.json`,JSON.stringify({checkedAt:new Date().toISOString(),sources:out},null,2));
 console.log(JSON.stringify({inventory:inventory.totals,sources:out.map(({key,status,bytes,reason})=>({key,status,bytes,reason}))},null,2));
}finally{await db.$disconnect();}
