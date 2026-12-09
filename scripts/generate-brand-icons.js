// Deterministic crop of the supplied symbol, explicitly permitted for app icons.
// The full JPG used by Logo is never modified. No generative image processing.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const { default: sharp } = await import(process.env.EDUPATH_SHARP_MODULE ? pathToFileURL(process.env.EDUPATH_SHARP_MODULE).href : 'sharp');
const input = new URL('../public/images/edupath-logo.jpg', import.meta.url);
const original = await readFile(input);
if (createHash('sha256').update(original).digest('hex') !== 'f8ce2c505753b139958f4e5b8c5a11a8b3f0a4fe917652192da795f70e8485ed') throw new Error('Logo changed: inspect the image before choosing a new crop.');
// Square surrounding the complete book/path/star symbol, excluding the wordmark.
const symbol = await sharp(original).extract({ left:168, top:142, width:240, height:276 })
  .extend({ left:18, right:18, top:0, bottom:0, background:'#ffffff' }).png().toBuffer();
for (const size of [32, 48, 180, 192, 512]) {
  const png = await sharp(symbol).resize(size, size).png().toBuffer();
  await writeFile(new URL(`../public/images/edupath-icon-${size}.png`, import.meta.url), png);
  if (size === 48) {
    // ICO container containing a PNG image (supported by modern browsers/Windows).
    const header = Buffer.alloc(22);
    header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
    header[6] = size; header[7] = size;
    header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12);
    header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
    await writeFile(new URL('../public/favicon.ico', import.meta.url), Buffer.concat([header, png]));
  }
}
console.log('Generated app icons; original logo bytes unchanged.');
