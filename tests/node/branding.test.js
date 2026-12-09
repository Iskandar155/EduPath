import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const file = path => readFile(new URL('../../'+path,import.meta.url));

test('official logo preserves the exact uploaded artwork', async () => {
  assert.equal(createHash('sha256').update(await file('public/images/edupath-logo.jpg')).digest('hex'), 'f8ce2c505753b139958f4e5b8c5a11a8b3f0a4fe917652192da795f70e8485ed');
});

test('application icons have the advertised dimensions and a valid ICO container', async () => {
  for (const size of [32,48,180,192,512]) {
    const png=await file(`public/images/edupath-icon-${size}.png`);
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
  }
  const ico=await file('public/favicon.ico');assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),1);
  assert.deepEqual(ico.subarray(ico.readUInt32LE(18)),await file('public/images/edupath-icon-48.png'));
});

test('browser metadata and manifest use the new branding and real assets', async () => {
  const html=(await file('index.html')).toString();
  assert.match(html,/<title>EduPath – Guiding Your Journey<\/title>/);
  const manifest=JSON.parse(await file('public/site.webmanifest'));
  assert.equal(manifest.name,'EduPath – Guiding Your Journey');
  for (const icon of manifest.icons) assert.ok((await file('public'+icon.src)).length>0);
  for (const match of html.matchAll(/href="(\/(?:images\/[^\"]+|site.webmanifest))"/g)) assert.ok((await file('public'+match[1])).length>0);
});
