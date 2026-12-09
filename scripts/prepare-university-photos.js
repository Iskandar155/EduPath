// Web delivery derivatives only: proportional resize/encoding, no crop or artwork changes.
// Original downloaded photographs and all logos remain byte-for-byte intact.
import {pathToFileURL,fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {universityAssets} from '../src/universityAssets.js';
const {default:sharp}=await import(process.env.EDUPATH_SHARP_MODULE?pathToFileURL(process.env.EDUPATH_SHARP_MODULE).href:'sharp');
for(const a of Object.values(universityAssets)) {
  if(process.argv[2]&&a.code.toUpperCase()!==process.argv[2].toUpperCase())continue;
  const input=fileURLToPath(new URL('../public'+a.campus,import.meta.url));
  for(const size of [640,1280]) {
    const output=new URL('../public'+a.campus.replace('.jpg',`-${size}.webp`),import.meta.url);
    const data=await sharp(input).resize({width:size,withoutEnlargement:true}).webp({quality:84}).toBuffer();
    await writeFile(output,data);console.log(`${a.code} ${size}: ${data.length} bytes`);
  }
}
