import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { requirementManifest } from '../../server/requirements.js';
test('reviewed ACIS import keeps three distinct programmes and SPM/alternative routes separate',async()=>{
  const bundle=JSON.parse(await readFile('docs/acis-requirements-preview.json','utf8'));
  const {records}=requirementManifest.parse(bundle.manifest);
  assert.equal(records.length,9);
  assert.deepEqual([...new Set(records.map(r=>r.requirement.conditions.programmeCode))],['IC110','IC120','IC130']);
  for(const id of [66,67,68]) {
    const rows=records.filter(r=>r.offeringId===id);assert.equal(rows.length,3);
    assert.deepEqual(rows.map(r=>[r.requirement.qualificationRoute,r.requirement.scope]),[['SPM','GENERAL'],['SPM','PROGRAMME_SPECIFIC'],['OTHER','PROGRAMME_SPECIFIC']]);
    assert.ok(rows.every(r=>r.requirement.conditions.sessionBasis==='UNDATED_OFFICIAL_POLICY'&&r.requirement.conditions.completeness==='PARTIAL'));
    const text=JSON.stringify(rows.find(r=>r.requirement.qualificationRoute==='SPM'&&r.requirement.scope==='PROGRAMME_SPECIFIC').requirement.conditions.rules);
    assert.doesNotMatch(text,/APEL|MUET|TAJ080/,'Alternative adult/pre-diploma routes must not become SPM obligations');
    assert.match(text,id===68?/B\+/:/"minimum":"E"/);
    const other=JSON.stringify(rows.find(r=>r.requirement.qualificationRoute==='OTHER').requirement.conditions.rules);
    assert.match(other,/"type":"ANY"/);assert.match(other,/APEL/);
    if(id===68)assert.match(other,/TAJ080/);
  }
});
