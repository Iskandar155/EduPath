import test from 'node:test';
import assert from 'node:assert/strict';
import {hasProgrammeEvidence} from '../../server/recommendationEvidence.js';
import {requirementSchema} from '../../server/requirementSchema.js';
import {programmeRequirements} from '../../src/studentProgramme.js';
import {reviewedStamRows} from '../../scripts/prepare-uthm-stam.js';
const o={source:{url:'https://study.uthm.edu.my/courses',contentHash:'abc'},programme:{provider:{code:'UTHM'},university:{universityCode:'UTHM'},catalogueMetadata:{sourceIdentity:'official-row-1'}}};
test('recommendations need identity evidence, not approval/code/requirements',()=>{
  assert.equal(hasProgrammeEvidence(o),true);
  assert.equal(hasProgrammeEvidence({...o,programme:{...o.programme,catalogueMetadata:null}}),false);
  assert.equal(hasProgrammeEvidence({...o,source:{...o.source,url:'https://uthm.edu.my.attacker.test/'}}),false);
  assert.equal(hasProgrammeEvidence({...o,programme:{...o.programme,university:{universityCode:'UTM'}}}),false);
  for(const classification of ['UNRESOLVED','UNSUPPORTED','HISTORICAL','DUPLICATE'])assert.equal(hasProgrammeEvidence({...o,programme:{...o.programme,catalogueMetadata:{...o.programme.catalogueMetadata,catalogueReview:{classification}}}}),false);
});
test('STAM route is preserved without invented grade conversions',()=>{
  const r=requirementSchema.parse({qualificationRoute:'STAM',sourceUrl:'https://www.utm.my/',conditions:{officialText:'Test fixture only',rules:{type:'MANUAL',text:'Review the original STAM conditions.'}}});
  assert.equal(programmeRequirements({id:1,requirements:[r]})[0].route,'STAM');
  assert.equal(r.conditions.rules.type,'MANUAL');
});
test('reviewed UTHM STAM rows exclude the ambiguous software award and preserve MUET continuations',()=>{
  assert.equal(reviewedStamRows.length,15);
  assert.equal(new Set(reviewedStamRows.map(r=>r.code)).size,15);
  assert.ok(!reviewedStamRows.some(r=>r.code==='UB6481002'));
  for(const code of ['UB6345004','UB6481001'])assert.ok(JSON.stringify(reviewedStamRows.find(r=>r.code===code).rules).includes('"minimum":2'));
});
test('STAM computer route preserves Add Maths OR (Maths AND science AND strengthening)',()=>{
  const rules=reviewedStamRows.find(r=>r.code==='UB6481003').rules;
  const alternative=rules.children.find(r=>r.type==='ANY');
  assert.equal(alternative.children[0].subject,'Matematik Tambahan');
  assert.equal(alternative.children[1].type,'ALL');
  assert.equal(alternative.children[1].children[1].type,'ANY');
  assert.equal(alternative.children[1].children[2].type,'MANUAL');
});
