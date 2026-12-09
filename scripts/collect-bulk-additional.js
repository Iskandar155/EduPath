import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const dir='tmp/bulk-completion-2026-11-07',audit=JSON.parse(await fs.readFile('docs/bulk-completion-2026-11-07/before.json','utf8'));
const urls=[
 ['upsi-pamphlet-2026','https://kemasukan.upsi.edu.my/wp-content/uploads/2026/01/pamplet_2026.pdf'],
 ['upsi-campus','https://www.upsi.edu.my/kampus-kami/?lang=ms'],
 ['upsi-quality','https://bpq.upsi.edu.my/wp-content/uploads/2024/08/Profil-Sistem-Pengurusan-Kualiti-PSPK.pdf'],
 ...[332,341,350,361].map(id=>['programme-'+id,audit.programmes.find(p=>p.id===id).sourceIdentity]),
 ['programme-527','https://space.utm.my/bba/'],
 ['programme-528','https://space.utm.my/bgs/'],
 ['uthm-iot-brochure','https://fkee.uthm.edu.my/images/2026/programmeOffered/BTech-IoT-FKEE%20UTHM%20Brochure.pdf'],
 ['uthm-software','https://fsktm.uthm.edu.my/bachelor-of-computer-science-software-engineering-with-honours/'],
 ['utm-diploma','https://space.utm.my/diploma/'],
 ['utm-diploma-ft-brochure','https://space.utm.my/wp-content/uploads/2025/09/diploma-brosur-FT-_DecemberIntake.pdf'],
 ['utm-diploma-pt-brochure','https://space.utm.my/wp-content/uploads/2025/10/Diploma-Separuh-Masa-Terkini_compressed.pdf'],
 ['upsi-offshore-english','https://fbk.upsi.edu.my/offshore-programme/'],
 ['utm-foundation','https://space.utm.my/foundation/']
];
const out=[];let next=0;
async function worker(){while(next<urls.length){const [key,url]=urls[next++];try{const r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('HTTP '+r.status);const b=Buffer.from(await r.arrayBuffer()),pdf=b.subarray(0,5).toString()==='%PDF-',file=dir+'/'+key+(pdf?'.pdf':'.html');await fs.writeFile(file,b);if(/\.pdf$/i.test(url)&&!pdf)throw Error('Official PDF URL returned HTML, not a usable PDF');let $=pdf?null:load(b.toString());if($)$('script,style,nav,footer').remove();out.push({key,url,file,sha256:createHash('sha256').update(b).digest('hex'),checkedAt:new Date().toISOString(),title:$?$('title').text():key,links:$?$('a[href]').toArray().map(el=>({text:$(el).text().replace(/\s+/g,' ').trim(),url:new URL($(el).attr('href'),url).href})).filter(l=>/syarat|requirement|\.pdf|learn more|read more/i.test(l.url+' '+l.text)):[]});console.log(key,b.length);}catch(e){out.push({key,url,error:e.message});console.log(key,e.message)}}}
await Promise.all(Array.from({length:4},worker));await fs.writeFile('docs/bulk-completion-2026-11-07/additional-sources.json',JSON.stringify(out,null,2));
