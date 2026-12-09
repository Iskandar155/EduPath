// Downloads only publicly available images from university-owned websites.
// Existing assets are reused, not silently overwritten. No database access.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {universityAssets} from '../src/universityAssets.js';
const report=[];
for(const asset of Object.values(universityAssets)) for(const type of ['logo','campus']) {
  const file=new URL('../public'+asset[type],import.meta.url),url=asset[type+'Source'];
  let bytes;
  try {bytes=await readFile(file);} catch(e) {if(e.code!=='ENOENT')throw e;}
  if(!bytes) {
    if(type==='campus'&&asset.campusSourceType==='USER_PROVIDED')throw new Error(`Restore the user-supplied photo ${asset.campus}; it has no public download URL.`);
    const r=await fetch(url,{signal:AbortSignal.timeout(45000)});
    if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw new Error(`${asset.code} ${type}: HTTP ${r.status}, ${r.headers.get('content-type')}`);
    bytes=Buffer.from(await r.arrayBuffer());
    if(bytes.length<100)throw new Error('Empty image: '+url);
    await mkdir(dirname(fileURLToPath(file)),{recursive:true});
    await writeFile(file,bytes,{flag:'wx'});
  }
  report.push({university:asset.code,type,file:asset[type],source:url,sourceType:type==='campus'&&asset.campusSourceType==='USER_PROVIDED'?'USER_PROVIDED':'OFFICIAL_WEBSITE',sourcePage:asset[type+'Page'],bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
await mkdir('docs/university-images',{recursive:true});
await writeFile('docs/university-images/assets.json',JSON.stringify({reviewedOn:'2026-11-22',notice:'Copyright/trademarks remain with their respective owners. USER_PROVIDED identifies an uploaded asset, not a verified official-source licence. Educational identification does not imply endorsement or permission for public redistribution. Review asset usage terms before public deployment.',assets:report},null,2));
console.log(JSON.stringify(report));
