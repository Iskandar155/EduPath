import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeMeets,evaluateRule,requirementPlanning,checkRequirement} from '../../shared/entryRequirements.js';
import {ruleSchema,requirementSchema} from '../../server/requirementSchema.js';
import {parseRequirementFile} from '../../shared/requirementImport.js';
import { readFileSync } from 'node:fs';
const grade=(subject,minimum='C',qualification='SPM')=>({type:'GRADE',subject,minimum,qualification});
const results=[{subject:'Mathematics',grade:'B',qualification:'SPM'},{subject:'English',grade:'D',qualification:'SPM'}];
const requirement={qualificationRoute:'SPM',scope:'PROGRAMME_SPECIFIC',verificationStatus:'VERIFIED',conditions:{rules:grade('Matematik'),completeness:'PARTIAL'}};
test('SPM and STPM grading scales are separate; unknown grades never pass',()=>{
  assert.equal(gradeMeets('B','C','SPM'),true);assert.equal(gradeMeets('D','C','SPM'),false);
  assert.equal(gradeMeets('B-','C','STPM'),true);assert.equal(gradeMeets('B-','C','SPM'),null);
  assert.equal(gradeMeets('F','E','SPM'),null);assert.equal(gradeMeets('G','E','SPM'),false);
  assert.equal(gradeMeets(undefined,'C','SPM'),null);
});
test('AND and OR use three-valued logic without treating unknown as pass',()=>{
  assert.equal(evaluateRule({type:'ALL',children:[grade('Matematik'),grade('Bahasa Inggeris')]},{results}).status,'NOT_MET');
  assert.equal(evaluateRule({type:'ANY',children:[grade('Matematik'),grade('Kimia')]},{results}).status,'MET');
  assert.equal(evaluateRule({type:'ALL',children:[grade('Matematik'),grade('Kimia')]},{results}).status,'UNKNOWN');
  assert.equal(evaluateRule({type:'ANY',children:[grade('English'),grade('Kimia')]},{results}).status,'UNKNOWN');
});
test('Form 3 subjects cannot satisfy an SPM condition',()=>{
  assert.equal(evaluateRule(grade('Mathematics'),{results:[{subject:'Mathematics',grade:'A+',qualification:'FORM3'}]}).status,'UNKNOWN');
  assert.equal(checkRequirement(requirement,{qualification:'FORM3',results}).currentEligible,null);
});
test('minimum count, exclusions and incomplete transcripts are handled honestly',()=>{
  const rule={type:'SUBJECT_COUNT',qualification:'SPM',minimum:'C',count:1,exclude:['Matematik']};
  assert.equal(evaluateRule(rule,{results}).status,'UNKNOWN');
  assert.equal(evaluateRule(rule,{results,completeResults:['SPM']}).status,'NOT_MET');
  assert.equal(evaluateRule({...rule,exclude:[]},{results}).status,'MET');
  assert.equal(evaluateRule({type:'AT_LEAST',count:2,children:[grade('Matematik'),grade('Kimia')]},{results}).status,'UNKNOWN');
});
test('duplicate or conflicting results cannot count twice',()=>{
  assert.equal(evaluateRule(grade('Matematik'),{results:[results[0],{...results[0],subject:'Matematik'}]}).status,'UNKNOWN');
  assert.throws(()=>ruleSchema.parse({type:'AT_LEAST',count:2,children:[grade('Matematik'),grade('Mathematics')]}));
});
test('CGPA and MUET need matching qualification and test scale',()=>{
  const rule={type:'CGPA',qualification:'MATRICULATION',minimum:2.8};
  assert.equal(evaluateRule(rule,{cgpa:{MATRICULATION:2.79}}).status,'NOT_MET');
  assert.equal(evaluateRule(rule,{cgpa:{MATRICULATION:2.8}}).status,'MET');
  assert.equal(evaluateRule(rule,{cgpa:{STPM:4}}).status,'UNKNOWN');
  assert.equal(evaluateRule({type:'MUET',scale:'CEFR',minimum:2},{muet:{scale:'LEGACY',band:3}}).status,'UNKNOWN');
  assert.equal(evaluateRule({type:'MUET',scale:'CEFR',minimum:2},{muet:{scale:'CEFR',band:2}}).status,'MET');
});
test('interviews and unsupported special conditions always require review',()=>{
  assert.equal(evaluateRule({type:'MANUAL',text:'Interview'}).status,'UNKNOWN');
  assert.equal(evaluateRule({type:'INVENTED'}).status,'UNKNOWN');
});
test('admission is never declared by this planning application',()=>{
  const checked=checkRequirement(requirement,{qualification:'SPM',results});
  assert.equal(checked.checks.status,'MET');assert.equal(checked.currentEligible,null);assert.equal(checked.complete,false);
  assert.equal(checkRequirement(requirement,{qualification:'STPM',results}).status,'QUALIFICATION_ROUTE_MISSING_OR_DIFFERENT');
});
test('preparation reads actual saved names and grades; pending rules do not become verified',()=>{
  const p=requirementPlanning([requirement],[{subject:{name:'Mathematics'},grade:'D'}]);
  assert.equal(p.targets[0].recordedForm3Grade,'D');assert.equal(p.currentEligible,null);
  assert.deepEqual(requirementPlanning([requirement],[]).missingAcademicInformation,['Matematik']);
  assert.equal(requirementPlanning([{...requirement,verificationStatus:'OUTDATED'}],[]).targets.length,0);
});
test('verified requirements need evidence; invalid rules and deep trees are rejected',()=>{
  assert.throws(()=>requirementSchema.parse({...requirement,sourceUrl:'https://admission.utm.my/',academicSession:'2026/2027',verifiedAt:new Date().toISOString()}));
  assert.throws(()=>ruleSchema.parse(grade('Matematik','B-')));
  assert.throws(()=>ruleSchema.parse({type:'AT_LEAST',count:3,children:[grade('Matematik')]}));
  let tree=grade('Matematik');for(let i=0;i<10;i++)tree={type:'ALL',children:[tree]};assert.throws(()=>ruleSchema.parse(tree));
});
test('CSV supports quoted JSON, comma and newline; malformed rows fail',()=>{
  const r={conditions:{officialText:'A, B\nC'}};
  const csv='offeringId,provider,programmeName,requirement\r\n1,UTM,"Name, one","'+JSON.stringify(r).replaceAll('"','""')+'"';
  const parsed=parseRequirementFile(csv,'data.csv');assert.equal(parsed.records[0].requirement.conditions.officialText,'A, B\nC');
  assert.throws(()=>parseRequirementFile('bad,header','data.csv'));
  assert.throws(()=>parseRequirementFile('offeringId,provider,programmeName,requirement\n"broken','data.csv'));
});
test('reviewed import validates every row and never claims complete admission coverage',()=>{
  const {records}=JSON.parse(readFileSync(new URL('../../prisma/data/entry-requirements-reviewed.json',import.meta.url),'utf8'));
  const keys=new Set();
  for(const row of records){
    const r=requirementSchema.parse(row.requirement);
    const key=[row.offeringId,r.qualificationRoute,r.scope].join(':');
    assert.equal(keys.has(key),false);keys.add(key);
    assert.equal(r.conditions.completeness,'PARTIAL');
    assert.equal(checkRequirement(r,{qualification:'FORM3'}).currentEligible,null);
  }
  assert.equal(records.length,39);
  assert.equal(records.filter(r=>r.requirement.verificationStatus==='VERIFIED').length,33);
  assert.equal(records.filter(r=>r.provider==='KPM').length,11);
});
