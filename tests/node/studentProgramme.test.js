import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { readFile } from 'node:fs/promises';
import { durationInYears, programmeDuration, programmeRequirements, officialRequirementLink } from '../../src/studentProgramme.js';

let vite, View, Viewer;
before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  View = (await vite.ssrLoadModule('/src/StudentProgrammeView.jsx')).default;
  Viewer = (await vite.ssrLoadModule('/src/ProgrammeRequirementsViewer.jsx')).default;
});
after(async () => { await vite?.close(); });
const en = (bm, en) => en, bm = (bm) => bm;
const course = {
  id: 12, programme: { name: 'Nama Rasmi Program', officialCode: 'HIDDEN-CODE', faculty: 'HIDDEN-FACULTY' },
  facts: { campus: 'Kampus A', duration: '2.5 years (5 semesters)', studyMode: 'HIDDEN-MODE', creditUnits: 999, description: 'HIDDEN-DESCRIPTION' },
  provenance: { duration: { status: 'VERIFIED' } }, requirements: []
};
const renderCard = (props = {}) => load(renderToStaticMarkup(React.createElement(View, { course, t: en, ...props })));
// Test metadata and the shared viewer independently; real expansion is tested in Playwright.
const render = (props = {}) => load(renderToStaticMarkup(React.createElement(React.Fragment,null,React.createElement(View,{course,t:en,...props}),React.createElement(Viewer,{course,t:en,...props}))));
const requirement = (route, extras = {}) => ({ id: route, offeringId: 12, qualificationRoute: route, scope: 'PROGRAMME_SPECIFIC', verificationStatus: 'VERIFIED', conditions: { officialText: `${route} official conditions`, completeness: 'COMPLETE' }, ...extras });

test('four fields only, exact official name/campus, explicit years, no extra facts', () => {
  const $ = renderCard();
  assert.equal($('[aria-expanded=false]').length,1);
  assert.equal($('[data-requirements-viewer]').length,0);
  assert.deepEqual($('[data-programme-field]').map((i, e) => $(e).attr('data-programme-field')).get(), ['name', 'campus', 'duration', 'requirements']);
  assert.equal($('h3').text(), course.programme.name);
  assert.equal($('[data-programme-field=campus] dd').text(), 'Kampus A');
  assert.equal($('[data-programme-field=duration] dd').text(), '2.5 Years');
  assert.doesNotMatch($.text(), /HIDDEN|999|Verification|Study Mode|Faculty|Application|Intake/);
});
test('duration never guesses semester conversion and displays stored reference years', () => {
  for (const value of ['5 semesters', '6 semester', '', 'unknown', '0 years', '4–2 years', '3 years full time / 5 years part time']) {
    assert.equal(durationInYears({ ...course, facts: { duration: value } }), null);
  }
  assert.equal(durationInYears({ ...course, provenance: {} }), '2.5');
  assert.equal(durationInYears({ ...course, facts: { duration: '3–4 tahun' } }), '3–4');
  assert.equal(durationInYears({ ...course, facts: { duration: '1 year (2 semesters)' } }), '1');
  assert.equal(durationInYears({ ...course, facts: { duration: '2.5 years / 5 semesters' } }), '2.5');
  assert.equal(durationInYears({ ...course, facts: { duration: '1 year / 2 semesters' } }), '1');
  for (const value of ['3½ Years', '3 and 1/2 Years', '3.5Years']) assert.equal(durationInYears({ ...course, facts: { duration: value } }), '3.5');
  assert.equal(durationInYears({ ...course, facts: { duration: '4 to 6 years' } }), '4–6');
});
test('only exact-offering routes; pending and verified conditions are both references', () => {
  const requirements = ['SPM', 'STPM', 'MATRICULATION', 'FOUNDATION', 'DIPLOMA', 'OTHER'].map(r => requirement(r));
  requirements.push(requirement('SPM', { offeringId: 13, conditions: { officialText: 'OTHER CAMPUS' } }), requirement('SPM', { verificationStatus: 'PENDING_VERIFICATION', conditions: { officialText: 'UNVERIFIED' } }));
  const c = { ...course, requirements }, $ = render({ course: c });
  assert.equal(programmeRequirements(c).length, 6);
  assert.equal($('[role=tab]').length,6);
  assert.equal($('[role=tabpanel]').length,1);
  assert.equal($('.student-programme-condition').length,2);
  for (const r of requirements.slice(0,6)) {
    const single=render({course:{...c,requirements:c.requirements.filter(q=>q.qualificationRoute===r.qualificationRoute)}});
    assert.ok(single.text().includes(r.conditions.officialText));
  }
  assert.doesNotMatch($.text(), /OTHER CAMPUS|PENDING_VERIFICATION/);
  assert.match($.text(), /UNVERIFIED/); // Stored wording, not a status label.
});
test('verified non-year durations reach both shared views without inferred conversion',()=>{
  for(const duration of ['5 semesters','2 semesters','18 months','Minimum 8 Semesters / Maximum 12 Semesters']) {
    const c={...course,facts:{...course.facts,duration}};
    assert.equal(programmeDuration(c),duration);
    assert.equal(render({course:c})('[data-programme-field=duration] dd').text(),duration);
    assert.equal(programmeDuration({...c,provenance:{}}),duration);
  }
});
test('missing/general-only requirements are explicit and irrelevant routes are absent', () => {
  assert.match(render().text(), /Entry requirements are not available in the EduPath catalogue yet/);
  const $ = render({ course: { ...course, requirements: [requirement('SPM', { scope: 'GENERAL' })] } });
  assert.match($.text(), /General requirements/);
  assert.match($.text(), /Programme-specific requirements are not available yet/);
  assert.doesNotMatch($.text(), /STPM|Matriculation|Diploma/);
});
test('BM/EN labels switch without changing official names or conditions', () => {
  const c = { ...course, requirements: [requirement('SPM', { conditions: { subjectGroups: [{ operator: 'ALL', subjects: [{ name: 'Matematik', minimumGrade: 'C' }] }] } })] };
  const english = render({ course: c }), malay = render({ course: c, t: bm });
  for (const label of ['Campus', 'Duration', 'View Requirements', 'For each of these subjects', 'Minimum grade']) assert.ok(english.text().includes(label));
  for (const label of ['Kampus', 'Tempoh Pengajian', 'Lihat Syarat', 'Bagi setiap subjek berikut', 'Gred minimum', 'Tahun']) assert.ok(malay.text().includes(label));
  assert.equal(english('h3').text(), malay('h3').text());
  assert.match(render({ course: null, savedName: 'Historical name', t: bm }).text(), /Tidak tersedia/);
});
test('structured AND/OR grades, credits, CGPA, MUET and special conditions stay inside requirements', () => {
  const c = { ...course, requirements: [requirement('DIPLOMA', { conditions: { rules: { type: 'ALL', children: [
    { type: 'CGPA', qualification: 'DIPLOMA', minimum: 3 }, { type: 'MUET', scale: 'BAND', minimum: 3 },
    { type: 'ANY', children: [{ type: 'GRADE', qualification: 'SPM', subject: 'Mathematics', minimum: 'C' }, { type: 'CREDITS', qualification: 'SPM', count: 5, minimum: 'C' }] },
    { type: 'MANUAL', text: 'Interview required' }
  ] } } })] };
  const $ = render({ course: c }), text = $('details').text();
  for (const expected of ['Required', 'Choose one', 'CGPA', 'MUET', 'Mathematics', 'credits', 'Interview required']) assert.ok(text.includes(expected));
  assert.equal($('[data-rule-type=ANY]').length,1);
});
test('errors are retryable and snapshot values do not impersonate current facts', () => {
  const $ = render({ course: null, savedName: 'Saved selection', error: true, onRetry() {} });
  assert.equal($('h3').text(), 'Saved selection');
  assert.equal($('button').text().trim(), 'View Requirements');
  assert.match($.text(), /Open Entry Requirements to retry/);
});
test('a short official excerpt cannot hide detailed structured admission conditions', () => {
  const $ = render({ course: { ...course, requirements: [requirement('STPM', { conditions: {
    officialText: 'Memenuhi syarat am universiti.', completeness: 'PARTIAL', rules: { type: 'ALL', children: [
      { type: 'CGPA', qualification: 'STPM', minimum: 2.8 },
      { type: 'GRADE', qualification: 'STPM', subject: 'Mathematics (T)', minimum: 'B-' }
    ] }
  } })] } });
  assert.match($.text(), /2.8/); assert.match($.text(), /Mathematics \(T\)/); assert.match($.text(), /B-/);
  assert.doesNotMatch($.text(), /All conditions \(AND\)/);
  assert.match($.text(), /Recorded official excerpt/);
});
test('planning copy and official portal fallback work in both languages without eligibility labels', () => {
  const c = {...course, programme:{...course.programme,provider:{code:'UiTM'}}};
  const english = render({course:c}), malay = render({course:c,t:bm});
  assert.match(english.text(), /Entry requirements are not available in the EduPath catalogue yet\./);
  assert.match(malay.text(), /Syarat kemasukan belum tersedia dalam katalog EduPath/);
  assert.doesNotMatch(english.text(), /current intake|PENDING|APPROVED/);
  assert.equal(english('a').attr('href'),'https://pengambilan.uitm.edu.my/');
  assert.doesNotMatch(english.text(), /Eligible|Not Eligible|Rejected|Form 3 results/);
  for(const url of ['javascript:alert(1)','https://utm.my.evil.test/','https://user:pass@utm.my/','https://uitm.edu.my/']) assert.equal(officialRequirementLink(url,'UTM'),undefined);
  assert.equal(officialRequirementLink('https://admission.utm.my/','UTM'),'https://admission.utm.my/');
  assert.equal(officialRequirementLink('https://mpmweb.mpm.edu.my/','KPM'),'https://mpmweb.mpm.edu.my/');
  assert.equal(officialRequirementLink('https://mpm.edu.my.evil.test/','KPM'),undefined);
});
test('Form 3 planning shows every stored accepted route for diploma, foundation and degree', () => {
  for(const level of ['DIPLOMA','FOUNDATION','BACHELOR_DEGREE']) {
    const routes=level==='BACHELOR_DEGREE'?['STPM','MATRICULATION','FOUNDATION','DIPLOMA']:['SPM'];
    const c={...course,programme:{...course.programme,level},requirements:routes.map(r=>requirement(r))};
    const $=render({course:c});
    assert.equal($('[role=tab]').length,routes.length);
    assert.equal($('[role=tabpanel]').length,1);
    for(const route of routes)assert.ok(render({course:{...c,requirements:[requirement(route)]}}).text().includes(route+' official conditions'));
  }
});
test('university grid preserves offering identity; roadmap and admin rich cards remain intact', async () => {
  const [university, roadmap, admin] = await Promise.all(['UniversityCourses.jsx', 'EducationRoadmap.jsx', 'ProgrammeCatalogue.jsx'].map(f => readFile(new URL('../../src/' + f, import.meta.url), 'utf8')));
  assert.match(university, /article key=\{o\.id\} data-offering-id=\{o\.id\}/);
  assert.match(university, /target=\{courseKey\(o\.id\)\}/);
  assert.match(university, /<h3>\{p\.name\}<\/h3>/);
  assert.match(university, /onOpen\(o,e\.currentTarget\)/);
  assert.match(roadmap, /StudentProgrammeView course=/);
  const historical=await readFile(new URL('../../src/HistoricalEducationRoadmap.jsx',import.meta.url),'utf8');
  assert.match(historical, /StudentProgrammeCard course=\{!studentProgrammeAllowed\(o.programme\)/);
  assert.match(historical, /requirements:o.requirements\|\|\[\]/);
  assert.match(historical, /offeringId=\{o.id\} savedName=\{o.programme.name\}/);
  assert.match(admin, /OfferingCard offering=\{o\}/);
  assert.match(admin, /CourseInformationEditor/);
});

test('route sections are expandable and source hashes are not student notes',()=>{
 const $=render({course:{...course,requirements:[requirement('SPM',{conditions:{rules:{type:'MANUAL',text:'Reviewed condition'},additional:['Continuation SHA256: '+'a'.repeat(64),'Keep this meaningful note']}})]}});
 assert.equal($('[role=tabpanel][data-qualification-route=SPM] .requirements-full > summary').length,1);assert.equal($('.requirements-full').attr('open'),undefined);
 assert.doesNotMatch($.text(),/SHA256/);assert.match($.text(),/Keep this meaningful note/);
});
test('generic reference shows recorded related campuses but a specific offering keeps its own campus',()=>{
 const campuses=[{name:'Kampus A'},{name:'Kampus B'},{name:'Kampus A'}];
 const generic=render({course:{...course,facts:{...course.facts,campus:null},campuses}});
 assert.match(generic('[data-programme-field=campus]').text(),/Kampus A/);assert.match(generic('[data-programme-field=campus]').text(),/Kampus B/);
 const specific=render({course:{...course,campuses}});assert.equal(specific('[data-programme-field=campus] dd').text(),'Kampus A');
});
test('requirements on related offerings are labelled, not merged into the selected offering',()=>{
 const c={...course,requirements:[],relatedOfferings:[{offeringId:99,academicSession:'2026/2027',campus:'Campus B',requirements:[requirement('STPM',{offeringId:99,conditions:{officialText:'Related source conditions'}})]}]};
 assert.deepEqual(programmeRequirements(c),[]);
 const $=render({course:c});assert.match($.text(),/Requirements on related offerings/);assert.match($.text(),/2026\/2027/);assert.match($.text(),/Related source conditions/);assert.match($.text(),/Separate references, not merged conditions/);
 assert.equal($('[data-programme-field]').length,4);assert.equal($('[data-requirement-reference=99]').length,1);
});
test('related duration is visibly qualified and never silently replaces a known duration',()=>{
 const relatedOfferings=[{offeringId:99,academicSession:'2026/2027',studyMode:'Full-time',duration:'8 semesters',requirements:[]}];
 const $=render({course:{...course,facts:{...course.facts,duration:null},relatedOfferings}});assert.match($('[data-programme-field=duration]').text(),/8 semesters.*2026\/2027/);assert.match($.text(),/not a confirmed duration/);
 assert.equal(render({course:{...course,relatedOfferings}})('[data-programme-field=duration] dd').text(),'2.5 Years');
});
test('related campus, duration and criteria retain study-mode context',()=>{
 const c={...course,facts:{campus:null,duration:null},campuses:[{name:'Campus PT',studyMode:'Part-time'}],requirements:[],relatedOfferings:[{offeringId:99,studyMode:'Full-time',duration:'8 semesters',requirements:[requirement('STPM',{offeringId:99})]}]};
 const dom=render({course:c});
 assert.match(dom('[data-programme-field=campus]').text(),/Campus PT.*Part-time/);
 assert.match(dom('[data-programme-field=duration]').text(),/8 semesters.*Full-time/);
 assert.match(dom('[data-requirement-reference=99]').text(),/Full-time/);
});
test('general-only own requirements do not hide related programme-specific evidence',()=>{
 const c={...course,requirements:[requirement('STPM',{scope:'GENERAL'})],relatedOfferings:[{offeringId:99,studyMode:'Full-time',requirements:[requirement('STPM',{offeringId:99,conditions:{officialText:'Specific sibling condition'}})]}]};
 const dom=render({course:c});assert.match(dom.text(),/Specific sibling condition/);
 assert.equal(dom('[data-requirement-reference=99]').length,1);
 assert.equal(programmeRequirements(c)[0].requirements.length,1);
});
test('equal-grade subject lists become readable sentences without losing AND, OR or counts',()=>{
 for(const [type,phrase] of [['ALL','each of these subjects'],['ANY','one of these subjects'],['AT_LEAST','at least 2 of these subjects']]){
  const rules={type,count:2,children:['Biologi','Kimia','Fizik'].map(subject=>({type:'GRADE',qualification:'SPM',subject,minimum:'C'}))};
  const $=render({course:{...course,requirements:[requirement('SPM',{conditions:{rules}})]}});
  assert.ok($.text().includes(phrase));assert.match($.text(),/SPM.*minimum grade C/);assert.match($.text(),/Biologi; Kimia; Fizik/);assert.equal($('[data-rule-type] ul').length,0);
 }
});
test('legacy minimum-count alternatives retain count, all grades and source wording',()=>{
 const c={...course,requirements:[requirement('SPM',{conditions:{subjectGroups:[{operator:'ANY',minimumCount:2,subjects:[{name:'Physics',minimumGrade:'B'},{name:'Chemistry',minimumGrade:'C'},{name:'Biology',minimumGrade:'A'}]}],officialText:'At least two subjects, at their stated grades.'}})]};
 const $=render({course:c});assert.match($.text(),/Choose at least 2/);assert.match($.text(),/Physics.*Minimum grade B/);assert.match($.text(),/Chemistry.*Minimum grade C/);assert.match($.text(),/Biology.*Minimum grade A/);assert.match($.text(),/At least two subjects, at their stated grades/);
});
test('deep labelled alternatives retain group boundaries, thresholds, exclusions and notes',()=>{
 const rules={type:'ALL',label:'General and specific conditions',children:[{type:'ANY',label:'Qualification alternatives',children:[{type:'ALL',label:'STPM option',children:[{type:'CGPA',qualification:'STPM',minimum:2.75},{type:'GRADE',qualification:'STPM',subject:'Mathematics (T)',minimum:'B-'}]},{type:'ALL',label:'Diploma option',children:[{type:'CGPA',qualification:'DIPLOMA',minimum:3.1},{type:'MANUAL',text:'Accredited diploma in the stated field.'}]}]},{type:'AT_LEAST',count:2,label:'Subject choices',children:[{type:'GRADE',qualification:'SPM',subject:'Physics',minimum:'B'},{type:'GRADE',qualification:'SPM',subject:'Chemistry',minimum:'C'},{type:'GRADE',qualification:'SPM',subject:'Biology',minimum:'A'}]},{type:'SUBJECT_COUNT',qualification:'SPM',count:3,minimum:'C',exclude:['Bahasa Melayu']}]};
 const c={...course,requirements:[requirement('OTHER',{conditions:{rules,officialText:'Exact original source.',additional:['Attend the required interview.'],muet:'Recorded special MUET exception.'}})]},original=JSON.stringify(c),$=render({course:c});
 for(const text of ['STPM option','Diploma option','2.75','3.1','Mathematics (T)','B-','Physics','Chemistry','Biology','at least 2','excluding','Bahasa Melayu','Accredited diploma in the stated field.','Attend the required interview.','Recorded special MUET exception.','Exact original source.'])assert.ok($.text().includes(text),text);
 assert.equal($('[data-rule-type=ANY]').length,1);assert.equal($('[data-rule-type=AT_LEAST]').length,1);assert.equal($('.requirements-highlights').text(),'');assert.equal(JSON.stringify(c),original);
});
