import test from 'node:test';
import assert from 'node:assert/strict';
import {reminderInput} from '../../server/reminders.js';
import {localMinute,reminderGroup,notificationGroup} from '../../shared/reminders.js';

const input={title:' Study ',description:'Practise science',category:'PREPARATION',enabled:true,date:'2027-01-01',time:'00:05'};
test('notification activity depends on the task, not read status or origin',()=>{
  const now=new Date('2027-01-01T00:00:00Z');
  for(const systemType of [null,'ACADEMIC_PROFILE']){
    for(const readAt of [null,now]){
      const row={systemType,enabled:true,dueAt:now.toISOString(),notification:{readAt}};
      assert.equal(notificationGroup(row,now),'active');
      assert.equal(notificationGroup({...row,completedAt:now},now),'history');
      assert.equal(notificationGroup({...row,enabled:false},now),null);
      assert.equal(notificationGroup({...row,dueAt:new Date(+now+1)},now),null);
      assert.equal(notificationGroup({...row,completedAt:now,notification:null},now),null);
    }
  }
});
test('reminders: Kuala Lumpur wall time is independent of browser/server timezone',()=>{
  const r=reminderInput.parse(input);
  assert.equal(r.dueAt.toISOString(),'2026-12-31T16:05:00.000Z');
  assert.equal(localMinute(r.dueAt),'2027-01-01 00:05');
  assert.equal(r.title,'Study');
  const before=new Date('2026-12-31T15:59:59Z');
  const after=new Date('2026-12-31T16:06:00Z');
  assert.equal(reminderGroup(r,before),'upcoming');
  assert.equal(reminderGroup(r,new Date('2026-12-31T16:00:00Z')),'today');
  assert.equal(reminderGroup(r,after),'overdue');
  assert.equal(reminderGroup({...r,enabled:false},after),'disabled');
  assert.equal(reminderGroup({...r,completedAt:after},after),'completed');
});

test('reminders: no invalid dates, hidden ownership fields or notification state accepted',()=>{
  for(const change of [{date:'2027-02-29'},{date:''},{time:'24:00'},{time:'01:60'},{title:' '},
    {description:''},{category:'OFFICIAL'},{userId:22},{completedAt:null},{notifiedAt:null},{enabled:1}]){
    assert.equal(reminderInput.safeParse({...input,...change}).success,false);
  }
});
