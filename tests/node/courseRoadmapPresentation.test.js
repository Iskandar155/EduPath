import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { load } from 'cheerio';
import { dataEngineeringFixture } from '../fixtures/courseRoadmapPresentation.js';
import { sourceBackedRequirements, recordedQualificationRoutes, requirementPresentationTree, identifiableConditions, recordedCareerExamples } from '../../shared/courseRoadmapPresentation.js';
import { writeCourseRoadmapReport } from '../../server/roadmapReport.js';

let vite, View, Router, snapshot;
before(async () => {
  snapshot = await dataEngineeringFixture().generate();
  vite = await createServer({ ssr: { resolve: { conditions: ['module', 'import'] }, noExternal: ['react-router-dom', 'react-router'] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ default: View } = await vite.ssrLoadModule('/src/CourseAnchoredJourney.jsx'));
  ({ MemoryRouter: Router } = await vite.ssrLoadModule('react-router-dom'));
});
after(async () => { await vite?.close(); });
const render = (s = snapshot, bm = false) => load(renderToStaticMarkup(React.createElement(Router, {}, React.createElement(View, { snapshot: s, t: (ms,en) => bm ? ms : en, saved: true }))));
const routes = s => recordedQualificationRoutes(s.offering, 'UTM', 'UT6481002');

test('real UTM Data Engineering: typed later-qualification conditions replace placeholders, not SPM equivalence', () => {
  const $ = render(), summary = $('[data-preparation-route="STPM"]');
  assert.equal($('[data-layer]').length, 6);
  assert.match(summary.text(), /STPM · Minimum CGPA: 2.8/);
  assert.match(summary.text(), /STPM · Mathematics \(T\): minimum grade B-/);
  assert.match(summary.text(), /MUET \(CEFR\): 2/);
  assert.match(summary.text(), /SPM · Matematik: minimum grade C/);
  assert.match(summary.text(), /at least 1 of these subjects: Physics; Chemistry; Biology; Information/);
  assert.doesNotMatch($.text(), /Other condition — see full requirements/);
  assert.match($('[data-layer="spm"]').text(), /Pre-university grades are not SPM/);
  assert.equal($('[data-preparation-operator="AT_LEAST"]').length, 3);
  assert.equal($('[data-preparation-route="STPM"] .course-condition-details').length, 1);
  assert.equal($('[data-course-full-requirements][open]').length, 0);
});

test('all six original requirement records, exact rules, text and sources remain available', () => {
  const $ = render(), full = $('[data-course-full-requirements]');
  assert.equal(full.children('section').length, snapshot.offering.requirements.length);
  for (const r of snapshot.offering.requirements) {
    if (r.conditions.officialText) assert.ok(full.text().includes(r.conditions.officialText));
    assert.ok(full.find('a').toArray().some(a => $(a).attr('href') === r.sourceUrl));
  }
  assert.match(full.text(), /lima tahun/);
});

test('recorded qualification options are separate from programme-specific progression in EN/BM', () => {
  assert.deepEqual(routes(snapshot).map(r => r.route), ['STPM', 'MATRICULATION', 'FOUNDATION']);
  assert.equal(snapshot.pathways.length, 0);
  for (const bm of [false, true]) {
    const $ = render(snapshot, bm), stage = $('[data-layer="postSpm"]');
    assert.equal(stage.find('[data-recorded-route]').length, 3);
    assert.match(stage.text(), bm ? /bukan urutan wajib/ : /not a compulsory sequence/);
    assert.match(stage.text(), bm ? /Tiada sambungan program khusus/ : /No documented programme-specific progression/);
    assert.match(stage.text(), bm ? /pindahan kredit tidak dijamin/ : /credit transfer are not guaranteed/);
    assert.equal(stage.find('[data-recorded-route="DIPLOMA"]').length, 0);
    assert.match(stage.text(), bm ? /Matrikulasi/ : /Matriculation/);
    assert.match(stage.text(), bm ? /Asasi/ : /Foundation/);
    stage.find('a[href^="#"]').each((_, a) => assert.equal($('[id]').filter((_, n) => $(n).attr('id') === $(a).attr('href').slice(1)).length, 1));
  }
});

test('mixed ANY and AT_LEAST with manual branches keep complete alternatives collapsed', () => {
  for (const type of ['ANY', 'AT_LEAST']) {
    const s = structuredClone(snapshot), r = s.offering.requirements[0];
    s.offering.requirements = [r];
    r.conditions.rules = { type, ...(type === 'AT_LEAST' ? { count: 2 } : {}), label: 'SYNTHETIC mixed alternatives', children: [
      { type: 'GRADE', qualification: 'SPM', subject: 'Mathematics', minimum: 'C' },
      { type: 'ALL', children: [{ type: 'GRADE', qualification: 'STPM', subject: 'Physics', minimum: 'B' }, { type: 'MANUAL', text: 'SYNTHETIC alternative experience condition' }] },
      { type: 'MANUAL', text: 'SYNTHETIC alternative qualification condition' }
    ] };
    const $ = render(s), details = $(`details[data-preparation-operator="${type}"]`);
    assert.equal(details.length, 1); assert.equal(details.attr('open'), undefined);
    assert.match(details.text(), /SPM · Mathematics/); assert.match(details.text(), /STPM · Physics/);
    assert.match(details.text(), /alternative experience condition/); assert.match(details.text(), /alternative qualification condition/);
    if (type === 'AT_LEAST') assert.match(details.text(), /at least 2/i);
  }
});

test('unknown/text-only evidence is not parsed; mixed route names do not invent links or diploma options', () => {
  const s = structuredClone(snapshot); s.offering.requirements = [s.offering.requirements[0]];
  s.offering.requirements[0].conditions = { officialText: 'SYNTHETIC prose: Diploma, Chemistry A and invented career' };
  const $ = render(s);
  assert.equal($('[data-preparation-unavailable]').length, 1);
  assert.equal($('[data-layer="packages"]').text().includes('Chemistry'), false);
  assert.deepEqual(routes(s).map(r => r.route), ['STPM']);
  assert.equal($('[data-layer="careers"]').text().includes('invented career'), false);
});

test('offering, source, programme and session mismatches cannot supply route options', () => {
  for (const edit of [r => r.offeringId = 999, r => r.conditions.programmeCode = 'WRONG', r => r.sourceUrl = 'https://utm.my.evil.invalid/guide', r => r.academicSession = 'OTHER', r => r.verificationStatus = 'ARCHIVED']) {
    const s = structuredClone(snapshot); s.offering.requirements = [s.offering.requirements[0]]; edit(s.offering.requirements[0]);
    assert.equal(routes(s).length, 0); assert.equal(sourceBackedRequirements(s.offering, 'UTM', 'UT6481002').length, 0);
    assert.equal(render(s)('[data-course-full-requirements] > section').length, 1, 'Historical evidence is retained, not erased');
  }
});

test('invalid structured thresholds remain unavailable, not silently repaired', () => {
  for (const rule of [{ type: 'GRADE', qualification: 'SPM', subject: 'Science', minimum: 'made-up' }, { type: 'CGPA', qualification: 'SPM', minimum: 2 }, { type: 'MUET', scale: 'UNKNOWN', minimum: 2 }, { type: 'AT_LEAST', count: 4, children: [{ type: 'MANUAL', text: 'only one' }] }]) {
    const tree = requirementPresentationTree(rule);
    assert.equal(identifiableConditions(tree), 0); assert.deepEqual(tree.original, rule);
  }
});

test('career references use only sourced recorded examples, with honest absence in Data Engineering', () => {
  assert.deepEqual(recordedCareerExamples(snapshot), []);
  assert.match(render()('[data-layer="careers"]').text(), /unavailable/);
  const s = structuredClone(snapshot); s.careers = [
    { name: 'SYNTHETIC sourced example', sourceUrl: 'https://utm.my/SYNTHETIC-TEST' },
    { name: 'Unreliable', sourceUrl: 'https://example.invalid/career' },
    { name: 'Unverified', sourceUrl: 'https://utm.my/SYNTHETIC-TEST', verificationStatus: 'UNVERIFIED' }
  ];
  assert.equal(recordedCareerExamples(s).length, 1);
  const text = render(s)('[data-layer="careers"]').text(); assert.match(text, /not an employment guarantee/); assert.doesNotMatch(text, /Unreliable|Unverified/);
});

test('ambiguous legacy subject groups remain intact in full details, never partial alternatives', () => {
  const s = structuredClone(snapshot), r = s.offering.requirements[0];
  s.offering.requirements = [r]; r.qualificationRoute = 'SPM';
  r.conditions.rules = null;
  r.conditions.subjectGroups = [{ operator: 'ANY', subjects: [
    { name: 'Mathematics', minimumGrade: 'C' },
    { name: 'SYNTHETIC unknown scale', minimumGrade: 'UNMAPPED' }
  ] }];
  const before = JSON.stringify(s), $ = render(s);
  assert.equal($('[data-preparation-unavailable]').length, 1);
  assert.equal($('[data-preparation-route] [data-preparation-operator]').length, 0);
  assert.match($('[data-course-full-requirements]').text(), /Choose one of these subjects/);
  assert.match($('[data-course-full-requirements]').text(), /Mathematics/);
  assert.match($('[data-course-full-requirements]').text(), /UNMAPPED/);
  assert.equal(JSON.stringify(s), before);
});

test('saved course history/PDF keep exact identity, original rules and immutable snapshot', () => {
  const s = structuredClone(snapshot); delete s.preparationSubjects;
  const before = JSON.stringify(s), lines = [], doc = { fontSize() { return this; }, text(value) { lines.push(value); return this; } };
  render(s); render(s, true); writeCourseRoadmapReport(doc, s);
  assert.equal(JSON.stringify(s), before);
  const text = lines.join('\n');
  assert.match(text, /Programme ID: 414 \/ Offering ID: 376/);
  assert.match(text, /UT6481002/); assert.match(text, /Matriculation/); assert.match(text, /Foundation/);
  assert.match(text, /STPM: minimum CGPA 2.8/); assert.match(text, /At least 1 of:/);
  assert.match(text, /No documented programme-specific connection/); assert.match(text, /No sourced course-specific career information/);
  assert.match(text, /credit transfer are not guaranteed/);
});
