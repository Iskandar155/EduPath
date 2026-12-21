import test from 'node:test';
import assert from 'node:assert/strict';
import {conditions,gradeSignature} from '../../server/systemReminders.js';
import {systemReminders,reminderContent} from '../../shared/systemReminders.js';
import {reminderInput} from '../../server/reminders.js';

const rows=['MATH','BI','SCI'].map(code=>({subject:{code},grade:'F'}));
const assessment={id:'current-attempt'};
const roadmap={version:'first',grades:gradeSignature(rows)};
test('only outstanding milestones are suggested; no periodic review dates',()=>{
  assert.deepEqual(Object.keys(conditions({rows:[]})),['CAREER_ASSESSMENT','ACADEMIC_PROFILE']);
  assert.deepEqual(Object.keys(conditions({rows,assessment})),['GENERATE_ROADMAP']);
  assert.deepEqual(Object.keys(conditions({rows,roadmap})),['CAREER_ASSESSMENT']);
  assert.deepEqual(conditions({rows,assessment,roadmap}),{});
});
test('grade comparisons are independent of input order, timestamps and historical code formats',()=>{
  const same=rows.map(r=>({subjectCode:r.subject.code,grade:r.grade,recordedAt:new Date()})).reverse();
  assert.equal(gradeSignature(same),roadmap.grades);
  same[1].grade='A';
  const review=conditions({rows:same,assessment,roadmap});
  assert.ok(review.REVIEW_ROADMAP);
  assert.notEqual(conditions({rows:same,assessment,roadmap:{...roadmap,version:'new'}}).REVIEW_ROADMAP,review.REVIEW_ROADMAP);
  assert.deepEqual(conditions({rows,assessment,roadmap:{version:1,grades:null}}),{});
  for(const bad of [null,[{}],[...rows,rows[0]],[{code:'BM',grade:'?'}]])assert.equal(gradeSignature(bad),null);
});
test('system destinations are fixed and bilingual; manual forms cannot set provenance',()=>{
  const input={title:'Custom',description:'Test',date:'2027-01-01',time:'09:00',enabled:true,category:'OTHER'};
  for(const systemType of Object.keys(systemReminders)){
    const en=reminderContent({systemType},(a,b)=>b);
    const bm=reminderContent({systemType},a=>a);
    assert.notEqual(en.title,bm.title);
    assert.match(en.to,/^\/student\/(academic-results|career-assessment|roadmap)$/);
    assert.equal(en.to,bm.to);
    assert.equal(reminderInput.safeParse({...input,systemKey:systemType}).success,false);
  }
  assert.equal(reminderContent({id:5}).to,'/student/reminders?id=5');
});
