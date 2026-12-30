import test from 'node:test';
import assert from 'node:assert/strict';
import {conditions,gradeSignature,syncSystemReminders} from '../../server/systemReminders.js';
import {systemReminders,reminderContent} from '../../shared/systemReminders.js';
import {reminderInput} from '../../server/reminders.js';

const rows=['MATH','BI','SCI'].map(code=>({subject:{code},grade:'F'}));
const assessment={id:'current-attempt'};
const roadmap={version:'first',grades:gradeSignature(rows)};
test('unread sync avoids JSON filesort, breaking latest timestamp ties by highest owned ID',async()=>{
  let state;
  const tx={
    $queryRaw:async(sql,...params)=>{
      const query=sql.join('?');
      if(query.includes('FROM User'))return [{id:42}];
      if(query.includes('JSON_EXTRACT')){
        assert.deepEqual(params,[8,42]);
        return [{grades:rows}];
      }
      assert.match(query,/SELECT id,createdAt FROM Recommendation WHERE userId=\?/);
      assert.match(query,/JSON_CONTAINS_PATH/);
      assert.doesNotMatch(query,/ORDER BY/i);
      assert.deepEqual(params,[42]);
      return [[6,2],[8,2],[9,1],[7,2]].map(([id,t])=>({id,createdAt:new Date(t)}));
    },
    user:{findUniqueOrThrow:async()=>({}),update:async({data})=>{state=data.reminderState;}},
    academicResult:{findMany:async()=>rows},assessmentAttempt:{findFirst:async()=>assessment}
  };
  await syncSystemReminders({$transaction:fn=>fn(tx)},42,undefined,{poll:true});
  assert.deepEqual(state.roadmap,{savedId:8,version:'saved:8',grades:roadmap.grades});
});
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
