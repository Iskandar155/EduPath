import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {comparisonSummary} from '../../src/roadmapComparison.js';
import {comparisonFixture} from '../fixtures/compareRoadmaps.js';
let vite,Comparison,Stage;
before(async()=>{vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});Comparison=(await vite.ssrLoadModule('/src/CompareRoadmaps.jsx')).default;Stage=(await vite.ssrLoadModule('/src/JourneyStage.jsx')).default;});
after(async()=>{await vite?.close();});
const render=data=>load(renderToStaticMarkup(React.createElement(Comparison,{data,t:(bm,en)=>en,language:'en',selections:{RECOMMENDED:110,INTEREST:210},onSpmSelect:()=>{},renderJourney:plan=>React.createElement('p',{},plan.field)})));
test('comparison has exactly three top-level sections and just two SPM selectors',()=>{
 const $=render(comparisonFixture());assert.equal($('.roadmap-comparison>section').length,3);assert.deepEqual($('.roadmap-comparison>section>h2').map((_,e)=>$(e).text()).get(),['Comparison Summary','SPM Requirements Comparison','Roadmap Comparison']);assert.equal($('select').length,2);assert.equal($('.compare-full-requirements[open]').length,0);assert.equal($('.compare-roadmaps-grid>div').length,2);
});
test('student explanation has seven sections per pathway, nontechnical labels and closed Explore More',()=>{
 const $=render(comparisonFixture());assert.equal($('.guidance-explore').length,2);assert.equal($('.guidance-explore[open]').length,0);assert.equal($('.pathway-guidance-list').length,14);
 assert.deepEqual($('[data-guidance-mode=RECOMMENDED]>.pathway-guidance-list>h4').map((_,e)=>$(e).text()).get(),['Academic Strengths','Career Interest Alignment','What You Will Study','Learning Challenges']);
 assert.doesNotMatch($('[data-comparison-summary]').text(),/Decision Tree|algorithm|classification|recommendation engine/i);assert.match($('[data-comparison-summary]').text(),/Pathway 1 · Academic Recommended Field/);assert.match($('[data-comparison-summary]').text(),/Pathway 2 · My Chosen Interest/);
});
test('summary compares both directions without mutating predictions or requirements',()=>{
 const data=comparisonFixture(),before=JSON.stringify(data),summary=comparisonSummary(data);
 assert.deepEqual(summary.sharedSubjects,['Mathematics']);assert.deepEqual(summary.recommendedSubjects,['Physics']);assert.deepEqual(summary.interestSubjects,['Art']);assert.deepEqual(summary.sharedRoutes,['STPM','DIPLOMA']);assert.deepEqual(summary.recommendedRoutes,[]);assert.equal(JSON.stringify(data),before);
});
test('empty records retain honest personalised cards without invented requirements',()=>{
 const data=comparisonFixture();for(const p of [data.recommended,data.interest])for(const k of ['packages','postSpm','degrees','careers'])p[k]=[];data.interest.field=data.recommended.field;data.comparison={};
 const $=render(data);assert.equal($('.compare-summary-cards>article').length,2);assert.equal($('.spm-comparison-table').length,0);assert.equal($('select:disabled').length,2);assert.match($('.compare-summary-cards').text(),/requirements for this selection are unavailable/);assert.equal($('.compare-personal-guidance').length,1);
});
test('comparison stages start closed while standalone stages remain expanded sections',()=>{
 const content=React.createElement('p',{},'Existing stage detail');
 const compact=load(renderToStaticMarkup(React.createElement(Stage,{compact:true,step:2,title:'Subjects',layer:'packages'},content)));assert.equal(compact('details').length,1);assert.equal(compact('details[open]').length,0);assert.equal(compact('.compare-stage-content').length,0);
 const normal=load(renderToStaticMarkup(React.createElement(Stage,{step:2,title:'Subjects',layer:'packages'},content)));assert.equal(normal('section').length,1);assert.match(normal.text(),/Existing stage detail/);
});
test('full comparison keeps OR, at-least counts, exclusions and supplementary conditions',()=>{
 const $=render(comparisonFixture());assert.ok($('[data-rule-type=ANY]').length);assert.ok($('[data-rule-type=AT_LEAST]').length);assert.match($('.compare-full-requirements').text(),/minimum 3 credits/);assert.match($('.compare-full-requirements').text(),/excluding: History/);assert.match($('.compare-full-requirements').text(),/Interview required/);assert.match($('.spm-comparison-table').text(),/An option, not required alone/);
});
