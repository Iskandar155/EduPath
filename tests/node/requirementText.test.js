import test from 'node:test';
import assert from 'node:assert/strict';
import {requirementBlocks,isMalayRequirement} from '../../src/requirementBlocks.js';

test('PDF reflow preserves operators, clause numbering, bullets, thresholds and exceptions',()=>{
  const text='LEPASAN SPM\r\n[PDF halaman 1]\r\n1. Lulus mata\npelajaran Bahasa\nMelayu\nDAN\n• Gred C dalam\nMatematik\n• Gred B dalam Sains\nATAU\n2. PNGK 2.50 / MUET Band 3\n\nNota: tidak termasuk\ncalon ulangan.';
  const blocks=requirementBlocks(text);
  assert.equal(blocks.map(b=>b.text).join(' '),text.replace(/\s+/g,' '));
  assert.deepEqual(blocks.filter(b=>b.kind==='operator').map(b=>b.text),['DAN','ATAU']);
  assert.equal(blocks.filter(b=>b.kind==='item').length,4);
  assert.equal(blocks[2].text,'1. Lulus mata pelajaran Bahasa Melayu');
  assert.equal(isMalayRequirement(text),true);
  assert.equal(isMalayRequirement('Credit in Bahasa Melayu at SPM level'),false);
});

test('only exact repeated title/code blocks move to the original; no blind metadata filtering',()=>{
  const text='Diploma Sains Komputer\nCS110 / UE4481001\n(2 ½ tahun / 5 Semester)\nTerbuka kepada pemohon\nsyarat-\nsyarat tambahan';
  const programme={name:'DIPLOMA SAINS KOMPUTER',officialCode:'CS110'};
  const blocks=requirementBlocks(text,programme);
  assert.equal(blocks[0].kind,'metadata');
  assert.ok(blocks[0].text.includes('UE4481001'));
  assert.equal(blocks[1].text,'Terbuka kepada pemohon syarat-syarat tambahan');
  for(const p of [undefined,{...programme,officialCode:'CS111'},{...programme,name:'Other'}]){
    assert.ok(!requirementBlocks(text,p).some(b=>b.kind==='metadata'));
  }
});

test('unknown tables require verbatim disclosure, not inferred grade associations',()=>{
  for(const table of ['A\tB\n1\t2','A    B','Subject | Grade'])assert.deepEqual(requirementBlocks(table),[]);
  assert.equal(requirementBlocks('a\n\nb').length,2);
});
