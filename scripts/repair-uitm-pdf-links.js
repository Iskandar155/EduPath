// UiTM's e-Syarat contains three case-sensitive filename errors. Preserve the
// original failures/Drive chain and record the accessible public case variant.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='docs/uitm-esyarat-2026-11-08',cache='tmp/uitm-esyarat-2026-11-08';
const rows=JSON.parse(await fs.readFile(root+'/downloads.json','utf8'));
for(const [code,name]of [['BE243','UITM-BE243.pdf'],['BE254','UiTM-BE254.pdf'],['LG243','UITM-LG243.pdf']]){
 const row=rows.find(r=>r.codes.includes(code));if(row.recoveredAttempt)continue;
 const url='https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/'+name,r=await fetch(url,{signal:AbortSignal.timeout(20000)}),bytes=Buffer.from(await r.arrayBuffer());
 if(!r.ok||bytes.subarray(0,5).toString()!=='%PDF-')throw Error(code+' public case-variant PDF unavailable');
 const file=cache+'/'+createHash('sha256').update(url).digest('hex').slice(0,12)+'-'+name;await fs.writeFile(file,bytes);
 row.recoveredAttempt={url,finalUrl:r.url,label:row.label,status:'DOWNLOADED',file,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,checkedAt:new Date().toISOString(),reason:'Case-only filename correction; PDF code/title must still match before import.'};
}
await fs.writeFile(root+'/downloads.json',JSON.stringify(rows,null,2));console.log('Recovered 3 public case-sensitive URLs; identity review required.');
