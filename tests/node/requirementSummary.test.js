import test from 'node:test';
import assert from 'node:assert/strict';
import {mandatoryLeaves,requirementHighlights} from '../../src/requirementSummary.js';
const grade=subject=>({type:'GRADE',qualification:'SPM',subject,minimum:'C'});
const wrap=rules=>[{conditions:{rules}}];
test('highlights retain only unconditional conjunctive subjects and thresholds',()=>{
 const rules={type:'ALL',children:[grade('Mathematics'),{type:'CGPA',qualification:'STPM',minimum:2.5},{type:'MUET',scale:'BAND',minimum:3},{type:'ANY',children:[grade('Physics'),grade('Chemistry')]}]};
 const original=JSON.stringify(rules),s=requirementHighlights(wrap(rules));
 assert.deepEqual(s.subjects,[{subject:'Mathematics',qualification:'SPM',minimum:'C'}]);
 assert.equal(s.cgpa[0].value,2.5);assert.equal(s.muet[0].value,3);assert.equal(JSON.stringify(rules),original);
});
test('nested ANY and AT_LEAST alternatives never become mandatory highlights',()=>{
 for(const type of ['ANY','AT_LEAST'])assert.deepEqual(mandatoryLeaves({type,count:1,children:[{type:'ALL',children:[grade('Physics'),{type:'CGPA',qualification:'DIPLOMA',minimum:2}]}]}),[]);
});
test('conflicting CGPA values, missing contexts and invalid numbers are omitted',()=>{
 const s=requirementHighlights(wrap({type:'ALL',children:[{type:'CGPA',qualification:'STPM',minimum:2},{type:'CGPA',qualification:'STPM',minimum:3},{type:'MUET',minimum:3},{type:'MUET',scale:'BAND',minimum:NaN},{type:'CGPA',qualification:'DIPLOMA',minimum:0}]}));
 assert.deepEqual(s,{cgpa:[],muet:[],subjects:[]});
});
test('nested ALL, duplicate subjects and missing/manual records are safe',()=>{
 const s=requirementHighlights(wrap({type:'ALL',children:[grade('Math'),{type:'ALL',children:[grade('Math')]},{type:'MANUAL',text:'Exception requires official review'}]}));
 assert.equal(s.subjects.length,1);assert.deepEqual(requirementHighlights([{}, {conditions:{}}]),{cgpa:[],muet:[],subjects:[]});
});
