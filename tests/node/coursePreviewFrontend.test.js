import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { load } from 'cheerio';
import { initialCoursePreview, coursePreviewReducer as reduce, coursePreviewRequest, coursePreviewPath, selectedCourseOffering } from '../../src/coursePreviewModel.js';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { mockContrastingOfferings, mockRepository } from '../fixtures/courseRecommendation.js';
let vite, View, Entry, MemoryRouter;
const sample = JSON.parse(fs.readFileSync(new URL('../../docs/course-recommendation-phase1/sample-preview.mock.json', import.meta.url))).preview;
before(async () => {
  vite = await createServer({ ssr: { resolve: { conditions: ['module', 'import'] }, noExternal: ['react-router-dom', 'react-router'] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ CoursePreviewView: View } = await vite.ssrLoadModule('/src/CoursePreview.jsx'));
  ({ CoursePreviewLink: Entry } = await vite.ssrLoadModule('/src/CoursePreviewEntry.jsx'));
  ({ MemoryRouter } = await vite.ssrLoadModule('react-router-dom'));
});
after(async () => { await vite?.close(); });
const ready = () => ({ ...initialCoursePreview(), field: 'COMPUTING', data: structuredClone(sample) });
const render = (state = ready(), language = 'en', capability = { enabled: true }) => load(renderToStaticMarkup(React.createElement(MemoryRouter, {}, React.createElement(View, { state, language, capability, setLanguage() {}, onMode() {}, onChange() {}, onSelect() {}, onRetry() {}, onRefresh() {} }))));

test('experimental opt-in is absent by default and unranked options remain selectable in BM/EN', () => {
  assert.equal(render()('.cp-experiment-toggle').length,0);
  const state=ready();state.experimentalRanking=true;
  state.data.browseCourses=state.data.courses.map(c=>({...c,experimental:{status:'NO_COURSE_ACADEMIC_FEATURES',ranked:false}}));
  state.data.courses=[];state.data.ranking={modelInvoked:false};
  for(const language of ['en','bm']){
    const $=render(state,language,{enabled:true,experimentalRankingAvailable:true});
    assert.equal($('.cp-experiment-toggle input').attr('type'),'checkbox');
    assert.equal($('.cp-browse [data-course-id]').length,1);
    assert.match($.text(),language==='en'?/not mean unsuitable/:/tidak bermaksud tidak sesuai/);
    assert.equal($('.cp-browse .cp-card button').length,1);
  }
});

test('experimental label is attached to an exact offering, never all campuses',()=>{
 const state=ready(),c=state.data.courses[0],o=c.offerings[0];state.experimentalRanking=true;state.data.ranking={modelInvoked:true};
 c.experimental={status:'PREDICTED',ranked:true,label:'MIXED_FOUNDATION',recommendedOfferingId:o.offeringId,relevantRecordedGrades:[{subject:'MATH',grade:'B'}],sources:[]};
 const $=render(state,'en',{enabled:true,experimentalRankingAvailable:true});
 assert.match($.text(),/Training labels are synthetic/);assert.ok($.text().includes('#'+o.offeringId));
 assert.match($.text(),/Prediction only for offering/);assert.match($.text(),/MATH: B/);
});

test('five-field experimental labels and limited pilot coverage are clear in BM/English',()=>{
 for(const label of ['STRONG_FOUNDATION','DEVELOPING_FOUNDATION','PREPARATION_PRIORITY'])for(const language of ['en','bm']){
  const state=ready(),c=state.data.courses[0];state.experimentalRanking=true;
  state.data.ranking={modelVersion:'five-field-v1',modelInvoked:true,rankableProgrammes:2,candidateProgrammes:9};
  c.experimental={status:'PREDICTED',ranked:true,label,recommendedOfferingId:c.offerings[0].offeringId,
   relevantRecordedGrades:[{subject:'MATH',grade:'B'}],sources:[],assumptionStatus:'RESEARCH_ASSUMPTION'};
  const $=render(state,language,{enabled:true,experimentalRankingAvailable:true});
  assert.match($('.cp-card [data-experimental-status] strong').first().text(),/FYP/);
  assert.match($('[data-five-field-pilot]').text(),/13/);assert.match($('[data-five-field-pilot]').text(),/2 \/ 9/);
  assert.match($.text(),language==='en'?/not an official university requirement/:/bukan keperluan rasmi universiti/);
  assert.match($.text(),language==='en'?/not individual expert reviews/:/bukan penilaian individu oleh pakar/);
 }
});

test('experimental ties explicitly distinguish model equivalence from the three displayed cards in BM/EN',()=>{
 const state=ready(),c=state.data.courses[0];state.experimentalRanking=true;state.data.ranking={modelInvoked:true,top3BoundaryTie:true};
 c.experimental={status:'PREDICTED',ranked:true,label:'MIXED_FOUNDATION',recommendedOfferingId:c.offerings[0].offeringId,relevantRecordedGrades:[{subject:'MATH',grade:'B'}],sources:[],equalPredictionCount:5,modelTierRank:1};
 for(const language of ['en','bm']){
  const $=render(state,language,{enabled:true,experimentalRankingAvailable:true});
  assert.match($.text(),language==='en'?/display subset/:/subset paparan/);
  assert.match($.text(),language==='en'?/not academic advantage/:/bukan kelebihan akademik/);
 }
});

test('CUSTOM requires explicit field; ASSESSMENT sends no client-resolved field until a tie choice', () => {
  assert.equal(coursePreviewRequest(initialCoursePreview()), null);
  assert.deepEqual(coursePreviewRequest(initialCoursePreview('ASSESSMENT')), { mode: 'ASSESSMENT', targetQualificationLevel: 'BACHELOR_DEGREE' });
  assert.deepEqual(coursePreviewRequest({ ...initialCoursePreview('ASSESSMENT'), tieField: 'ICT' }), { mode: 'ASSESSMENT', targetQualificationLevel: 'BACHELOR_DEGREE', selectedField: 'ICT' });
  assert.equal(coursePreviewRequest({ ...initialCoursePreview(), field: 'BUSINESS_STUDIES', level: 'DIPLOMA' }).selectedField, 'BUSINESS_STUDIES');
});
test('explicit programme/offering identity, invalid offering rejected, changes clear selections', () => {
  const state = ready(), c = state.data.courses[0], o = c.offerings[0];
  const selected = reduce(state, { type: 'SELECT', programmeId: c.programmeId });
  assert.equal(selected.selection.offeringId, null);
  assert.deepEqual(reduce(selected, { type: 'SELECT', programmeId: c.programmeId, offeringId: -1 }), selected);
  const full = reduce(selected, { type: 'SELECT', programmeId: c.programmeId, offeringId: o.offeringId });
  assert.deepEqual(full.selection, { programmeId: c.programmeId, offeringId: o.offeringId });
  const change = reduce(full, { type: 'CHANGE', values: { level: 'DIPLOMA' } });
  assert.equal(change.data, null); assert.equal(change.selection, null);
});
test('late responses ignored; loading and errors clear old courses and selection', () => {
  const state = reduce(ready(), { type: 'START', id: 10 });
  assert.equal(state.data, null);
  assert.equal(reduce(state, { type: 'RESULT', id: 9, data: sample }), state);
  assert.equal(reduce(state, { type: 'SELECT', programmeId: sample.courses[0].programmeId }), state);
  const error = reduce(state, { type: 'ERROR', id: 10, error: new Error('Network') });
  assert.equal(error.loading, false); assert.equal(error.data, null);
});
test('cards show official identities, campus options, duration, and unscored reference notice', () => {
  const $ = render(), c = sample.courses[0];
  assert.equal($('[data-course-id]').length, 1); assert.ok($.text().includes(c.name)); assert.ok($.text().includes(c.officialCode));
  assert.equal($('[data-offering-id]').length, c.offerings.length);
  assert.ok($.text().includes('not an academic ranking')); assert.ok($.text().includes('not fully verified'));
  assert.ok($.text().includes('Saved Form 3 grades')); assert.ok($.text().includes('4 years'));
  assert.equal($('.cp-card select').prop('disabled'), true);
});
test('compound rules and qualification alternatives remain present', () => {
  const $ = render();
  for (const operator of ['ALL', 'ANY', 'AT_LEAST']) assert.ok($(`[data-rule-type=${operator}]`).length > 0);
  assert.equal($('[data-requirement-route=SPM]').length, 1); assert.equal($('[data-requirement-route=DIPLOMA]').length, 1);
  assert.ok($.text().includes('alternatives, not conditions to combine'));
});
test('missing course facts and missing grades have honest messages in both languages', () => {
  const state = ready(); state.data.academicEvidence.results = []; state.data.courses[0].offerings[0].facts.duration = null;
  assert.ok(render(state).text().includes('No saved grades')); assert.ok(render(state).text().includes('Not available'));
  const bm = render(state, 'bm'); assert.equal(bm('.course-preview').attr('lang'), 'ms');
  assert.ok(bm.text().includes('Tiada gred disimpan')); assert.ok(bm.text().includes('Belum tersedia'));
});
test('ties show only server top fields with no automatic first choice', () => {
  const state = { ...initialCoursePreview('ASSESSMENT'), data: { status: 'NEEDS_FIELD_SELECTION', selection: { topFields: ['ICT', 'ACCOUNTING'] }, courses: [] } };
  const $ = render(state); assert.deepEqual($('input[type=radio]').map((_, e) => $(e).val()).get(), ['ICT', 'ACCOUNTING']);
  assert.equal($('input:checked').length, 0); assert.equal($('.cp-card').length, 0);
});

test('switching offerings changes the highlighted facts, summary and rules only by exact identity', async () => {
  const rows = mockContrastingOfferings();
  const data = await previewCourseRecommendations(mockRepository({ offerings: rows }).db, 101, { mode: 'CUSTOM', selectedField: 'COMPUTING' });
  let state = { ...ready(), data };
  for (const [row, duration, excludedDuration, marker, other] of [[rows[0], '2 years', '7 years', 'A', rows[1]], [rows[1], '7 years', '2 years', 'B', rows[0]]]) {
    state = reduce(state, { type: 'SELECT', programmeId: row.programmeId, offeringId: row.id });
    const $ = render(state);
    assert.equal($('.cp-offering-selected').attr('data-selected-offering-id'), String(row.id));
    assert.equal($('.cp-selection').attr('data-selection-offering-id'), String(row.id));
    for (const selector of ['.cp-offering-selected', '.cp-selection']) {
      assert.ok($(selector).text().includes(row.campus)); assert.ok($(selector).text().includes(duration));
      assert.ok($(selector).text().includes(row.studyMode)); assert.ok($(selector).text().includes(row.academicSession));
      assert.ok(!$(selector).text().includes(other.campus)); assert.ok(!$(selector).text().includes(excludedDuration));
      assert.ok(!$(selector).text().includes('99 years'));
    }
    assert.ok($('.cp-offering-selected').text().includes(`requirement ${marker} only`));
    assert.equal($('.cp-other-offerings[open]').length, 0);
    assert.equal($('.cp-other-offerings [data-offering-id]').attr('data-offering-id'), String(other.id));
    assert.ok(render(state, 'bm').text().includes('Penawaran dipilih'));
  }
  const forged = structuredClone(data); forged.courses[0].offerings[0].programmeId = -1;
  assert.equal(selectedCourseOffering(forged, { programmeId: rows[0].programmeId, offeringId: rows[0].id }).offering, null);
  assert.equal(reduce({ ...state, data: forged }, { type: 'SELECT', programmeId: rows[0].programmeId, offeringId: rows[0].id }).selection.offeringId, rows[1].id);
});
test('disabled, required, invalid, empty, loading and network error states', () => {
  const off = render(ready(), 'en', { enabled: false }); assert.ok(off.text().includes('Preview is not enabled')); assert.equal(off('.cp-controls').length, 0);
  for (const [status, text] of [['ASSESSMENT_REQUIRED', 'Complete your Career Assessment'], ['ASSESSMENT_UNAVAILABLE', 'incomplete or invalid'], ['NO_COURSES', 'No evidenced courses']]) {
    const $ = render({ ...ready(), data: { status, courses: [] } }); assert.ok($.text().includes(text)); assert.equal($('.cp-card').length, 0);
  }
  assert.ok(render({ ...initialCoursePreview(), loading: true }).text().includes('Loading course options'));
  assert.ok(render({ ...initialCoursePreview(), error: new Error('x') }).text().includes('Unable to load'));
});
test('navigation is server-flagged, explicitly mode-tagged and keeps legacy return paths', () => {
  const markup = enabled => renderToStaticMarkup(React.createElement(MemoryRouter, {}, React.createElement(Entry, { enabled, mode: 'ASSESSMENT', t: (bm, en) => en })));
  assert.equal(markup(false), ''); assert.ok(markup(true).includes(coursePreviewPath('ASSESSMENT').replaceAll('&', '&amp;')));
  assert.equal(coursePreviewPath('CUSTOM'), '/student/roadmap?workflow=course&mode=CUSTOM');
  const $ = render(); assert.equal($('a[href="/student/roadmap"]').length, 1); assert.equal($('a[href="/student/academic-results"]').length, 1);
  assert.equal($('button').filter((_, e) => /save roadmap|generate roadmap/i.test($(e).text())).length, 0);
});
