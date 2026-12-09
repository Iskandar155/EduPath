import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { load } from 'cheerio';
import { preparationEvidence } from '../../src/coursePreparation.js';
import { mockContrastingOfferings, mockRepository } from '../fixtures/courseRecommendation.js';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { generateCourseRoadmap } from '../../server/courseRoadmap.js';
let vite, View, Router, snapshot;
before(async()=>{
 const rows=mockContrastingOfferings(),db=mockRepository({offerings:rows}).db,request={mode:'CUSTOM',selectedField:'COMPUTING'};
 const preview=await previewCourseRecommendations(db,101,request);
 snapshot=await generateCourseRoadmap(db,101,{request,programmeId:rows[0].programmeId,offeringId:rows[0].id,revision:preview.revision});
 vite=await createServer({ssr:{resolve:{conditions:['module','import']},noExternal:['react-router-dom','react-router']},server:{middlewareMode:true,hmr:false},appType:'custom'});
 ({default:View}=await vite.ssrLoadModule('/src/CourseAnchoredJourney.jsx'));
 ({MemoryRouter:Router}=await vite.ssrLoadModule('react-router-dom'));
});
after(async()=>{await vite?.close();});
const evidence=s=>preparationEvidence(s.offering,s.programme.university.code,s.programme.officialCode);
const render=(s=snapshot,bm=false)=>load(renderToStaticMarkup(React.createElement(Router,{},React.createElement(View,{snapshot:s,t:(ms,en)=>bm?ms:en,saved:true}))));
test('extracts only source-backed SPM structured mentions with intact ALL/ANY/AT_LEAST',()=>{
 const e=evidence(snapshot);assert.equal(e.length,2);assert.deepEqual(e[0].subjects,['Mathematics','Additional Mathematics','English','Science']);
 assert.equal(e[0].tree.type,'ALL');assert.equal(e[0].tree.children[0].type,'ANY');assert.equal(e[0].tree.children[1].type,'AT_LEAST');assert.equal(e[0].tree.children[1].count,1);
});
test('keeps non-SPM/manual alternatives as placeholders, never mandatory remaining SPM leaves',()=>{
 const s=structuredClone(snapshot);s.offering.requirements[0].conditions.rules={type:'ANY',children:[{type:'GRADE',qualification:'SPM',subject:'Mathematics',minimum:'C'},{type:'GRADE',qualification:'STPM',subject:'Physics',minimum:'B'}]};
 const e=evidence(s)[0];assert.deepEqual(e.subjects,['Mathematics']);assert.equal(e.tree.type,'ANY');assert.equal(e.tree.children.length,2);assert.equal(e.tree.children[1].type,'DETAIL');
});
test('plain text, missing source, other offering, session and programme do not infer subjects',()=>{
 for(const edit of [r=>{r.conditions.rules=null; r.conditions.officialText='Must take invented subject Chemistry with A+';},r=>r.sourceUrl='https://example.invalid/requirements',r=>r.offeringId=-1,r=>r.academicSession='other',r=>r.conditions.programmeCode='WRONG']){
  const s=structuredClone(snapshot);s.offering.requirements=s.offering.requirements.slice(0,1);edit(s.offering.requirements[0]);assert.equal(evidence(s).flatMap(e=>e.subjects).length,0);
 }
});
test('structured credit counts have a summary without inventing subject names',()=>{
 const s=structuredClone(snapshot);s.offering.requirements=s.offering.requirements.slice(0,1);s.offering.requirements[0].conditions.rules={type:'CREDITS',qualification:'SPM',count:5,minimum:'C'};
 assert.equal(evidence(s)[0].hasSpm,true);assert.deepEqual(evidence(s)[0].subjects,[]);
});
test('legacy structured subject groups are interpreted only in explicit SPM route',()=>{
 const s=structuredClone(snapshot);s.offering.requirements.forEach(r=>{r.conditions.rules=null;r.conditions.subjectGroups=[{operator:'ANY',minimumCount:2,subjects:[{name:'English',minimumGrade:'C'},{name:'Science',minimumGrade:'C'}]}];});
 const e=evidence(s);assert.deepEqual(e[0].subjects,['English','Science']);assert.equal(e[0].tree.children[0].type,'AT_LEAST');assert.equal(e[0].tree.children[0].count,2);assert.deepEqual(e[1].subjects,[]);
});
test('routes remain separate and full reference text stays inside closed disclosures',()=>{
 const $=render();assert.deepEqual($('[data-preparation-route]').map((_,e)=>$(e).attr('data-preparation-route')).get(),['SPM','DIPLOMA']);
 assert.equal($('[data-course-full-requirements][open]').length,0);
 assert.ok($('[data-course-full-requirements]').text().includes('SYNTHETIC requirement A only'));
 assert.equal($('.course-preparation-summary > section .course-preserve-lines').length,0);
 assert.equal($('[data-preparation-operator="ANY"]').length,2);
});
test('empty evidence explains limitations in English and BM and retains exact destination',()=>{
 const s=structuredClone(snapshot);s.offering.requirements=[];s.preparationSubjects=['DO NOT TRUST OLD FLAT LIST'];
 for(const bm of [false,true]){const $=render(s,bm);assert.equal($('[data-preparation-unavailable]').length,1);assert.ok(!$('[data-layer="packages"]').text().includes('DO NOT TRUST'));assert.ok($('[data-layer="degrees"]').text().includes(s.programme.name));assert.ok($('[data-layer="degrees"]').text().includes(s.offering.facts.campus));assert.match($('[data-layer="postSpm"]').text(),bm?/Tiada sambungan/:/No documented/);assert.match($('[data-layer="careers"]').text(),bm?/belum tersedia/:/unavailable/);}
});
test('rendering older course snapshots without preparationSubjects does not mutate history',()=>{
 const s=structuredClone(snapshot);delete s.preparationSubjects;const before=JSON.stringify(s);
 render(s);render(s,true);evidence(s);assert.equal(JSON.stringify(s),before);
 const $=render(s);assert.ok($('[data-layer="packages"]').text().includes('Mathematics'));assert.ok($.text().includes('Historical snapshot'));
});
