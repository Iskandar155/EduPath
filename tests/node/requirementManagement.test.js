import test from 'node:test';
import assert from 'node:assert/strict';
import {requirementFormSchema,requirementContentKey} from '../../server/requirementManagement.js';
const base={offeringId:1,qualificationRoute:'SPM',scope:'PROGRAMME_SPECIFIC',sourceUrl:'https://admission.utm.my/example',officialText:'Minimum grade C in Mathematics.',rules:{type:'ALL',children:[{type:'GRADE',subject:'Mathematics',qualification:'SPM',minimum:'C'}]},minimumCGPA:null,muet:'',interview:'',additional:[],subjectGroups:[],expectedVersion:null};
test('routine form needs no verification, intake approval, checksum or verified date',()=>{
 assert.ok(requirementFormSchema.safeParse(base).success);
 for(const key of ['verificationStatus','confirmReplace','verifiedAt','approvalStatus'])assert.equal(requirementFormSchema.safeParse({...base,[key]:'FORGED'}).success,false);
});
test('routine form rejects missing identity, wording, invalid sources and impossible rules',()=>{
 for(const change of [{offeringId:0},{officialText:''},{sourceUrl:'javascript:alert(1)'},{sourceUrl:'https://utm.my.attacker.test/x'},{qualificationRoute:'UNKNOWN'},{rules:{type:'ALL',children:[]}},{rules:{type:'AT_LEAST',count:3,children:[base.rules.children[0]]}},{rules:{type:'GRADE',qualification:'SPM',subject:'Math',minimum:'X'}},{rules:{type:'MUET',scale:'CEFR',minimum:6}},{minimumCGPA:4.1}])assert.equal(requirementFormSchema.safeParse({...base,...change}).success,false);
});
test('canonical duplicate comparison ignores property order and default labels, not logical changes',()=>{
 const copied={...base,rules:{children:[{minimum:'C',qualification:'SPM',subject:'Mathematics',type:'GRADE'}],label:null,type:'ALL'}};
 assert.equal(requirementContentKey(base),requirementContentKey(copied));
 assert.notEqual(requirementContentKey(base),requirementContentKey({...base,rules:{...base.rules,type:'ANY'}}));
 assert.notEqual(requirementContentKey(base),requirementContentKey({...base,interview:'A distinct interview condition.'}));
});
test('validation does not mutate imported nested rules or legacy conditional subject groups',()=>{
 const body={...base,rules:{type:'ANY',label:'Alternative qualifications',children:[base.rules,{type:'ALL',label:'Diploma',children:[{type:'CGPA',qualification:'DIPLOMA',minimum:3},{type:'MANUAL',text:'Accredited diploma only.'}]}]},subjectGroups:[{operator:'ANY',minimumCount:2,subjects:[{name:'Physics',minimumGrade:'B'},{name:'Chemistry',minimumGrade:'C'}]}]};
 const before=JSON.stringify(body);assert.ok(requirementFormSchema.safeParse(body).success);requirementContentKey(body);assert.equal(JSON.stringify(body),before);
});
