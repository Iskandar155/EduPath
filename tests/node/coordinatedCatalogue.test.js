import test from 'node:test';
import assert from 'node:assert/strict';
import {withRelatedCampuses} from '../../server/courseCampuses.js';
import {utmGroups,utmRules,upsiFpm,upsiFpmRoutes,ac110} from '../../scripts/coordinated-requirements-reviewed.js';
import {ruleSchema} from '../../server/requirementSchema.js';
import {uitmCampusFields} from '../../scripts/uitm-campus-fields.js';
const walk=r=>[r,...(r.children||[]).flatMap(walk)];
test('campus association is deterministic, programme-scoped and never copies requirements',()=>{
 const cs=[{id:2,programmeId:1,facts:{campus:'Z'},requirements:['A']},{id:1,programmeId:1,facts:{campus:'B'},requirements:['B']},{id:3,programmeId:2,facts:{campus:'Other'},requirements:[]},{id:4,programmeId:1,facts:{campus:null},requirements:[]}];
 const result=withRelatedCampuses(cs);assert.deepEqual(result[3].campuses.map(c=>c.name),['B','Z']);assert.deepEqual(result[3].requirements,[]);
 assert.deepEqual(result[3],withRelatedCampuses([...cs].reverse())[0]);assert.equal(cs[3].campuses,undefined);
});
test('all reviewed rules satisfy the existing strict admission schema',()=>{
 for(const g of utmGroups)for(const route of ['STPM','MATRICULATION','FOUNDATION'])ruleSchema.parse(utmRules(g.kind,route));
 for(const r of upsiFpm)for(const rule of Object.values(upsiFpmRoutes(r)))ruleSchema.parse(rule);
 Object.values(ac110).forEach(r=>ruleSchema.parse(r));
});
test('UTM electrical alternatives keep different SPM Physics thresholds',()=>{
 const r=utmRules('electrical','STPM'),alternatives=r.children[1];assert.equal(alternatives.type,'ANY');assert.equal(alternatives.children.length,2);
 assert.deepEqual(alternatives.children.map(branch=>walk(branch).filter(n=>n.type==='GRADE'&&n.qualification==='SPM'&&n.subject==='Fizik').map(n=>n.minimum)),[['C'],['B']]);
 assert.ok(walk(alternatives.children[1]).some(n=>n.subject==='Biologi'&&n.qualification==='STPM'&&n.minimum==='B'));
});
test('UPSI psychology has MUET 3, no unsupported STAM or MEdSI and no copied diploma SPM conditions',()=>{
 const r=upsiFpmRoutes(upsiFpm.find(r=>r.kind==='psychology'));assert.deepEqual(Object.keys(r),['STPM','MATRICULATION','FOUNDATION','DIPLOMA']);
 assert.ok(walk(r.STPM).some(n=>n.type==='MUET'&&n.minimum===3));assert.equal(walk(r.DIPLOMA).filter(n=>n.type==='GRADE').length,0);assert.doesNotMatch(JSON.stringify(r),/MEdSI|temu duga/);
});
test('UPSI DVM is only attached to the reviewed early childhood award',()=>{
 for(const row of upsiFpm)assert.equal(Boolean(upsiFpmRoutes(row).OTHER),row.kind==='early');
});
test('UiTM AC110 requires English B AND a mathematics alternative',()=>{
 assert.equal(ac110.specific.type,'ALL');assert.equal(ac110.specific.children[0].minimum,'B');assert.equal(ac110.specific.children[1].type,'ANY');
 assert.deepEqual(ac110.specific.children[1].children.map(r=>r.subject),['Matematik','Matematik Tambahan']);
});
test('Malay programme fields are parsed while footer campus information is excluded',()=>{
 const html='<main id="sp-main-body">Lokasi Penawaran : Kampus Kuala Terengganu Kod Akreditasi : MQA Tempoh Program : 7 semester Mod Pengajian : Sepenuh Masa</main><footer>Kampus Dungun</footer>';
 assert.deepEqual(uitmCampusFields(html),{campus:'UiTM Kuala Terengganu Campus',duration:'7 semester',fullTime:true});assert.equal(uitmCampusFields('<footer>Lokasi Penawaran : Kampus Dungun Kod Akreditasi</footer>').campus,null);
});
