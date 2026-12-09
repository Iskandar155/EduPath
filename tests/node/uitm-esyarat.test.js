import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hash} from '../../server/catalogue.js';
import {requirementSchema} from '../../server/requirementSchema.js';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const root='docs/uitm-esyarat-2026-11-08';
test('UiTM manifest is fill-only, checksum-pinned and contains no other provider',()=>{
 const m=read(root+'/preview.json'),{manifestHash,...payload}=m;assert.equal(hash(payload),manifestHash);
 for(const r of [...m.facts,...m.requirements,...m.campusOfferings])assert.equal(r.provider,'UiTM');
 assert.deepEqual(m.identities,[]);const keys=m.requirements.map(r=>[r.offeringId,r.requirement.qualificationRoute,r.requirement.scope].join(':'));
 assert.equal(new Set(keys).size,keys.length);
 for(const r of m.requirements){requirementSchema.parse(r.requirement);assert.equal(r.requirement.conditions.rules,null);assert.notEqual(r.requirement.verificationStatus,'VERIFIED');}
 for(const r of m.mapping){assert.match(r.pdfIdentity,new RegExp('\\b'+r.code+'\\b'));assert.ok(r.routes.length);}
 assert.ok(!m.mapping.some(r=>['AD290','AD291','FF125'].includes(r.code)));
});
test('PDF parser preserves wrapped Matriculation/Foundation headings and numeric row association',()=>{
 const s=read('tmp/uitm-esyarat-2026-11-08/structured.json'),ac=s.programmes.find(p=>p.codes.includes('AC240'));
 assert.ok(ac.blocks.some(b=>b.label.startsWith('LEPASAN MATRIKULASI')&&b.routes.includes('FOUNDATION')));
 assert.ok(ac.blocks.find(b=>b.label==='LEPASAN DIPLOMA UiTM').text.includes('[Min CGPA / PNGK / MUET: 3.00 / Band 3]'));
 assert.ok(!s.programmes.flatMap(p=>p.blocks).some(b=>b.label.startsWith('Lepasan')),'Body sentence cannot start a new alternative');
 const ee=s.programmes.find(p=>p.codes.includes('EE270'));assert.equal(ee.duration,'4 Tahun/8 Semester');assert.equal(ee.blocks.length,8);
 assert.ok(ee.blocks.find(b=>b.label.startsWith('LEPASAN DIPLOMA INSTITUSI')).text.includes('2.30/ Band 2'));
 assert.ok(s.legend.B10&&s.legend.B11);assert.deepEqual(s.issues.filter(i=>i.kind==='CAMPUS_COUNT').map(i=>i.code).sort(),['BA262','CS230']);
});
