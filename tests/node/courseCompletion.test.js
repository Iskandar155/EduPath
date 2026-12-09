import test from 'node:test';
import assert from 'node:assert/strict';
import {utmDiplomas,uitmCS110,upsiComputing} from '../../scripts/course-completion-reviewed.js';
import {upsiArts} from '../../scripts/course-completion-arts-reviewed.js';
import {ruleSchema} from '../../server/requirementSchema.js';
import {programmeDuration,programmeRequirements} from '../../src/studentProgramme.js';
const walk=r=>[r,...(r.children||[]).flatMap(walk)];
test('all reviewed course rules validate without weakening AND/OR branches',()=>{
 assert.equal(utmDiplomas.length,15);assert.equal(new Set(utmDiplomas.map(r=>r.name)).size,15);
 for(const r of utmDiplomas){ruleSchema.parse(r.general);ruleSchema.parse(r.rules);}
 for(const r of upsiComputing)for(const rule of Object.values(r.routes))ruleSchema.parse(rule);
 for(const k of ['general','specific','other'])ruleSchema.parse(uitmCS110[k]);
 const eng=utmDiplomas.find(r=>r.page===5);assert.equal(eng.rules.children[0].type,'ANY');
 assert.equal(eng.rules.children[0].children.length,2);
 assert.ok(walk(eng.rules).some(r=>r.type==='MANUAL'&&r.text.includes('Matematik Pengukuhan')));
});
test('durations preserve explicit units and distinct awards',()=>{
 assert.equal(utmDiplomas.find(r=>r.page===18).duration,'3 years');
 assert.equal(utmDiplomas.find(r=>r.page===19).duration,'2.5 years');
 assert.equal(programmeDuration({facts:{duration:'8 semesters'}}),'8 semesters');
 assert.equal(programmeDuration({facts:{duration:uitmCS110.duration}}),'2.5 Years');
});
test('UPSI Diploma admission does not inherit pre-university SPM conditions',()=>{
 for(const r of upsiComputing){
  assert.ok(walk(r.routes.STPM).some(n=>n.type==='GRADE'&&n.subject==='Matematik'));
  assert.ok(!walk(r.routes.DIPLOMA).some(n=>n.type==='GRADE'));
  assert.ok(walk(r.routes.OTHER).some(n=>n.type==='MANUAL'&&n.text.includes('bridging')));
  assert.ok(walk(r.routes.STAM).some(n=>n.type==='MANUAL'&&n.text.includes('Jayyid')));
 }
});
test('UiTM CS110 retains special subject and additional-credit requirements',()=>{
 const rules=walk(uitmCS110.specific);
 assert.ok(rules.some(n=>n.type==='GRADE'&&n.subject==='Bahasa Inggeris'&&n.minimum==='C'));
 assert.ok(rules.some(n=>n.type==='MANUAL'&&n.text.startsWith('Dua kepujian')));
 assert.equal(uitmCS110.other.type,'ANY');
});
test('student presentation keeps distinct offering and OTHER/STAM routes',()=>{
 const groups=programmeRequirements({id:10,requirements:[{offeringId:10,qualificationRoute:'STAM'},{offeringId:10,qualificationRoute:'OTHER'},{offeringId:11,qualificationRoute:'SPM'}]});
 assert.deepEqual(groups.map(g=>g.route).sort(),['OTHER','STAM']);
});
test('UPSI arts rules retain column boundaries, alternatives and exemptions',()=>{
 assert.equal(upsiArts.length,3);
 for(const r of upsiArts){
  for(const rule of Object.values(r.routes))ruleSchema.parse(rule);
  assert.ok(!walk(r.routes.DIPLOMA).some(n=>n.type==='GRADE'));
  assert.ok(walk(r.routes.DIPLOMA).some(n=>n.text?.includes('dikecualikan daripada ujian khas')));
  assert.ok(walk(r.routes.OTHER).some(n=>n.text?.includes('KPM-KPT-MSN')));
  assert.ok(walk(r.routes.OTHER).some(n=>n.text?.includes('A-Level')));
  const branches=r.routes.FOUNDATION.children[0];assert.equal(branches.type,'ANY');
  assert.ok(!walk(branches.children[1]).some(n=>n.type==='GRADE'));
  assert.equal(walk(r.routes.STPM).some(n=>n.type==='GRADE'),!!r.music);
 }
 assert.equal(upsiArts.find(r=>r.music).duration,'8 semesters');
 assert.equal(upsiArts.find(r=>r.id===295).duration,'6 semesters');
});
