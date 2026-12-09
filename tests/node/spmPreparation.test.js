import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {spmPreparation,preparationOptions,selectedSpmId,compareSpmTargets} from '../../src/spmPreparation.js';
const grade=(subject,minimum='C',qualification='SPM')=>({type:'GRADE',subject,minimum,qualification});
const option=(id,rule,route='SPM')=>({id,name:'Programme '+id,course:{id,requirements:[{id:id*10,offeringId:id,qualificationRoute:route,scope:'PROGRAMME_SPECIFIC',conditions:{rules:rule}}]}});
const all=(...children)=>({type:'ALL',children}),plan=(...postSpm)=>({postSpm,degrees:[]});
let vite,View,Comparison;
before(async()=>{vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});const m=await vite.ssrLoadModule('/src/SpmPreparation.jsx');View=m.default;Comparison=m.SpmComparison;});
after(async()=>{await vite?.close();});
const en=(bm,en)=>en,bm=bm=>bm;
const render=props=>load(renderToStaticMarkup(React.createElement(View,{t:en,onSelect:()=>{},...props})));
test('first ranked Post-SPM offering is default; at most three options; degrees never contribute',()=>{
 const p=plan(...[1,2,3,4].map(id=>option(id,grade('Subject '+id))));p.degrees=[option(9,grade('Unrelated degree'))];p.targets=[{subject:'Unrelated',minimum:'A+'}];
 assert.equal(preparationOptions(p).length,3);assert.deepEqual(spmPreparation(p).cards.map(c=>c.subject),['Subject 1']);assert.equal(selectedSpmId(p,null),1);assert.equal(selectedSpmId(p,2),2);
});
test('five key cards by default; aliases deduplicated without mutating full conditions',()=>{
 const p=plan(option(1,all(grade('Mathematics'),grade('Matematik'),...Array.from({length:8},(_,i)=>grade('Subject '+i))))),before=JSON.stringify(p),m=spmPreparation(p);
 assert.equal(m.cards.length,5);assert.equal(m.allCards.length,9);assert.equal(m.totalSubjects,9);assert.equal(JSON.stringify(p),before);assert.equal(m.requirements[0].conditions.rules.children.length,10);
 assert.ok(render({plan:p}).text().includes('Show All Subjects'));
});
test('switching selected programme gives its exact grade, never combines incompatible grades',()=>{
 const p=plan(option(1,grade('English','C')),option(2,grade('Bahasa Inggeris','B')));
 assert.equal(spmPreparation(p).cards[0].grade,'C');assert.equal(spmPreparation(p,2).cards[0].grade,'B');assert.equal(spmPreparation(p,999).cards.length,0);
});
test('AND leaves are independent; OR and minimum-count groups retain complete alternatives',()=>{
 const rules=all(grade('Math'),grade('Science'),{type:'ANY',children:[grade('Physics','B'),grade('Chemistry','C')]},{type:'AT_LEAST',count:3,children:[grade('History','Credit'),grade('English','Credit'),grade('Art','Credit'),grade('Music','Credit')]}),p=plan(option(1,rules)),m=spmPreparation(p);
 assert.equal(m.cards.filter(c=>c.kind==='subject').length,2);assert.equal(m.cards[2].kind,'group');assert.equal(m.cards[3].rule.count,3);assert.deepEqual(m.cards[2].subjects.map(s=>s.grade),['B','C']);assert.deepEqual(m.requirements[0].conditions.rules,rules);
 const text=render({plan:p}).text();assert.match(text,/Choose ONE/);assert.match(text,/at least 3/);assert.match(text,/Credit/);
});
test('Credit and Pass remain literal; missing grade is not invented',()=>{
 const p=plan(option(1,all(grade('Math','Credit'),grade('History','Pass'),{type:'GRADE',qualification:'SPM',subject:'English'}))),m=spmPreparation(p);
 assert.deepEqual(m.cards.map(c=>c.grade),['Credit','Pass',null]);assert.match(render({plan:p}).text(),/Not stated/);
});
test('only SPM route for exact offering; non-SPM grades and related offerings are never used',()=>{
 const o=option(1,grade('Math','A','STPM'));o.course.requirements.push({offeringId:99,qualificationRoute:'SPM',conditions:{rules:grade('Foreign')}});o.course.requirements.push({offeringId:1,qualificationRoute:'DIPLOMA',conditions:{rules:grade('English')}});o.course.relatedOfferings=[option(9,grade('Related')).course];
 assert.equal(spmPreparation(plan(o)).cards.length,0);assert.equal(spmPreparation({degrees:[option(9,grade('Degree'))]}).entries.length,0);
});
test('complex mixed-qualification OR remains indivisible, never turned into mandatory SPM grade',()=>{
 const rules={type:'ANY',children:[all(grade('Math'),grade('Science')),grade('English','B','STPM')]},m=spmPreparation(plan(option(1,rules)));
 assert.equal(m.cards.length,0);assert.deepEqual(m.additional[0].rule,rules);assert.equal(m.entries[0].context[0].type,'ANY');
});
test('credit counts, subject counts and exclusions are exact',()=>{
 const rules=all({type:'CREDITS',qualification:'SPM',count:3,minimum:'Credit',exclude:['History']},{type:'SUBJECT_COUNT',qualification:'SPM',count:5,minimum:'Pass'}),p=plan(option(1,rules)),m=spmPreparation(p);
 assert.equal(m.cards[0].rule.count,3);assert.deepEqual(m.cards[0].rule.exclude,['History']);assert.equal(m.cards[1].rule.minimum,'Pass');assert.match(render({plan:p}).text(),/Excluding: History/);
});
test('legacy ANY minimumCount is retained and ambiguous ALL count stays in full details',()=>{
 const o=option(1,null);o.course.requirements[0].conditions={subjectGroups:[{operator:'ANY',minimumCount:2,subjects:[{name:'Math',minimumGrade:'C'},{name:'Science',minimumGrade:'B'},{name:'History',minimumGrade:'Pass'}]},{operator:'ALL',minimumCount:1,subjects:[{name:'English',minimumGrade:'Credit'}]}]};const m=spmPreparation(plan(o));assert.equal(m.cards[0].rule.type,'AT_LEAST');assert.equal(m.cards[0].rule.count,2);assert.equal(m.additional[0].rule.type,'LEGACY_COMPLEX');
});
test('Form 3 B+ is shown separately from future SPM C; missing grades not treated as fail',()=>{
 const p=plan(option(1,all(grade('Mathematics'),grade('Physics')))),academics=[{subject:{name:'Matematik'},grade:'B+'}],m=spmPreparation(p,null,academics);
 assert.equal(m.cards[0].grade,'C');assert.equal(m.cards[0].currentGrade,'B+');assert.equal(m.cards[1].currentGrade,null);
 const text=render({plan:p,academics}).text();assert.match(text,/Future SPM target: C/);assert.match(text,/Current Form 3 grade: B\+/);assert.doesNotMatch(text,/eligible|probability|already met/i);
});
test('comparison uses selected courses only, keeps aliases, grade differences and alternative context',()=>{
 const left=spmPreparation(plan(option(1,all(grade('Matematik','B'),grade('History','Pass'))),option(2,grade('Unselected'))));
 const right=spmPreparation(plan(option(3,all(grade('Mathematics','C'),{type:'ANY',children:[grade('Physics'),grade('Chemistry')]}))));
 const rows=compareSpmTargets(left,right);assert.equal(rows.find(r=>r.key==='mathematics').group,'shared');assert.equal(rows.find(r=>r.key==='history').group,'recommended');assert.equal(rows.find(r=>r.key==='physics').group,'interest');assert.equal(rows.find(r=>r.key==='physics').right[0].context.at(-1).type,'ANY');assert.ok(!rows.some(r=>r.subject==='Unselected'));
 assert.equal(rows[0].left[0].grade,'B');assert.equal(rows[0].right[0].grade,'C');
});
test('empty rules and official-text-only conditions remain available without fabricated subjects',()=>{
 const o=option(1,null);o.course.requirements[0].conditions={officialText:'Manual source text only',additional:['Interview required']};const m=spmPreparation(plan(o));assert.equal(m.cards.length,0);assert.equal(m.requirements[0].conditions.additional[0],'Interview required');assert.equal(spmPreparation({}).option,null);
});
test('BM/EN selector and planning labels; full requirements collapsed by default',()=>{
 for(const t of [en,bm]){const $=render({plan:plan(option(1,grade('Math'))),t});assert.equal($('select option').length,1);assert.equal($('.spm-programme-details').length,0);assert.equal($('.spm-details-toggle').attr('aria-expanded'),'false');assert.ok($.text().includes(t('Lihat Syarat Penuh','View Full Requirements')));}
});
test('comparison identifies both selected programmes, no non-SPM routes',()=>{
 const data={recommended:plan(option(1,grade('Math'))),interest:plan(option(2,grade('Math','B'))),academics:[]};
 const $=load(renderToStaticMarkup(React.createElement(Comparison,{data,selections:{RECOMMENDED:1,INTEREST:2},onSelect:()=>{},t:en})));assert.match($.text(),/SPM Requirements Comparison/);assert.match($.text(),/Programme 1/);assert.match($.text(),/Programme 2/);assert.equal($('.spm-comparison-table tbody tr').length,1);assert.equal($('select').length,2);assert.equal($('.compare-full-requirements[open]').length,0);
});
test('labelled conjunctive condition is never stripped from the grouped card or comparison',()=>{
 const p=plan(option(1,{type:'ALL',label:'For the specified route only',children:[grade('Math'),grade('Science')]})),m=spmPreparation(p);
 assert.equal(m.cards.length,1);assert.equal(m.cards[0].kind,'group');assert.equal(m.cards[0].rule.label,'For the specified route only');
 const text=renderToStaticMarkup(React.createElement(Comparison,{data:{recommended:p,interest:p,academics:[]},selections:{RECOMMENDED:1,INTEREST:1},onSelect:()=>{},t:en}));assert.match(text,/For the specified route only/);assert.match(text,/Subject to labelled conditions/);
});
test('long alternative group is compact by default and every subject remains in the full model',()=>{
 const p=plan(option(1,{type:'ANY',children:Array.from({length:35},(_,i)=>grade('Subject '+i))})),m=spmPreparation(p),$=render({plan:p});assert.equal(m.cards[0].subjects.length,35);assert.equal($('.spm-group li').length,5);assert.match($.text(),/Show All Subjects/);assert.equal(m.requirements[0].conditions.rules.children.length,35);
});
