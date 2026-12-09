import 'dotenv/config';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {load} from 'cheerio';
import {auditCatalogue} from './catalogue-audit-lib.js';
const root='docs/bulk-completion-2026-11-07',cache='tmp/bulk-completion-2026-11-07';
await fs.mkdir(root,{recursive:true});await fs.mkdir(cache,{recursive:true});
const db=new PrismaClient();
try{const a=await auditCatalogue(db);await fs.writeFile(root+'/before.json',JSON.stringify(a,null,2),{flag:'wx'});console.log(JSON.stringify({liveDatabase:a.totals,protected:a.protectedState}));}finally{await db.$disconnect();}
const urls=[
 ['uitm','https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat'],
 ['upsi','https://kemasukan.upsi.edu.my/?page_id=1121'],
 ['upsi-bhea','https://bhea.upsi.edu.my/syarat-sarjana-muda-2/'],
 ['utm','https://admission.utm.my/entry-requirements-ug-malaysian/'],
 ['uthm','https://ppa.uthm.edu.my/index.php/kemasukan/warganegara/senarai-dan-syarat-program']
];
const sources=await Promise.all(urls.map(async([key,url])=>{try{const res=await fetch(url,{signal:AbortSignal.timeout(30000)}),html=await res.text();if(!res.ok)throw Error('HTTP '+res.status);const file=cache+'/'+key+'.html';await fs.writeFile(file,html);const $=load(html),links=$('a[href]').toArray().map(el=>({text:$(el).text().replace(/\s+/g,' ').trim(),row:$(el).closest('tr').text().replace(/\s+/g,' ').trim(),url:new URL($(el).attr('href'),url).href})).filter(r=>/\.pdf(?:\?|$)|syarat|handbook|buku|kampus/i.test(r.url+' '+r.text));return{key,url,file,sha256:createHash('sha256').update(html).digest('hex'),checkedAt:new Date().toISOString(),links};}catch(e){return{key,url,error:e.message};}}));
await fs.writeFile(root+'/discovery.json',JSON.stringify(sources,null,2));console.log(JSON.stringify(sources.map(s=>({key:s.key,error:s.error,links:s.links?.length,pdfs:s.links?.filter(l=>/\.pdf(?:\?|$)/i.test(l.url)).length})),null,2));
