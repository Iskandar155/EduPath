import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import jwt from 'jsonwebtoken';
import { issueSession } from '../../server/authSecurity.js';
import {readIsolation,connectIsolation} from '../../scripts/phase4g-isolation.mjs';
import {V2_QUESTIONS} from '../../shared/assessmentV2.js';
import {localMinute} from '../../shared/reminders.js';
import {processDue} from '../../server/reminders.js';

const marker=process.env.EDUPATH_5C_ISOLATION;
test('system milestones, unsaved generation, protected history and cross-tab delivery',
  {skip:!marker,timeout:160000},async t=>{
  const config=readIsolation(marker);
  assert.ok(config.ready);
  const db=await connectIsolation(config);
  t.after(()=>db.$disconnect());
  const base=process.env.EDUPATH_ISOLATED_PORTS==='true'?'http://127.0.0.1:5275':'http://127.0.0.1:5173';
  const {email,password,id}=config.accounts[0];
  assert.ok(email.endsWith('@example.invalid'));
  const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email,password})});
  assert.equal(login.status,200);
  const owner=(await login.json()).token;
  assert.equal(Number(jwt.verify(owner,config.jwtSecret).sub),id);
  const user=await db.user.create({data:{name:'Test milestones',email:randomUUID()+'@example.invalid',password:randomUUID()}});
  const token=issueSession(user, config.jwtSecret);
  const call=async(path,method='GET',body,status=200,auth=token)=>{
    const response=await fetch(base+'/api/student/'+path,{method,
      headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    assert.equal(response.status,status,method+' '+path);
    if(status===200||status===201)return response.json();
  };
  const list=async()=> (await call('reminders')).reminders;
  const active=async()=> (await list()).filter(r=>!r.completedAt).map(r=>r.systemType).sort();
  await Promise.all([list(),list(),call('reminders/unread')]);
  assert.deepEqual(await active(),['ACADEMIC_PROFILE','CAREER_ASSESSMENT']);
  assert.equal((await call('reminders/unread')).count,2);
  const career=(await list()).find(r=>r.systemType==='CAREER_ASSESSMENT');
  const key='reminders/'+career.id;
  const [date,time]=localMinute(new Date(Date.now()-60000)).split(' ');
  const fields={date,time,category:'CAREER',title:'Private task',description:'Synthetic',enabled:true};
  await call('reminders','POST',{...fields,systemKey:'CAREER_ASSESSMENT'},422);
  await call(key,'PUT',fields,403);
  await call(key,'PATCH',{action:'enable',enabled:false},403);
  await call(key,'DELETE',null,404);
  await call(key,'PATCH',{action:'complete'},404,owner);
  await call(key,'PATCH',{action:'snooze',minutes:15},204);
  const afterSnooze=await call('reminders/unread');
  assert.equal(afterSnooze.count,1);
  assert.deepEqual(afterSnooze.recent.map(n=>n.reminder.systemType),['ACADEMIC_PROFILE']);
  const profileNote=afterSnooze.recent[0];
  const {attempt}=await call('assessments','POST',{},201);
  assert.deepEqual(await active(),['ACADEMIC_PROFILE','CAREER_ASSESSMENT']);
  const answers=Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,q.field==='COMPUTING'?5:1]));
  const draft=await call('assessments/'+attempt.id,'PUT',{answers,revision:attempt.revision,position:15});
  await call('assessments/'+attempt.id+'/submit','POST',{revision:draft.attempt.revision});
  assert.ok((await db.reminder.findUniqueOrThrow({where:{id:career.id}})).completedAt);
  assert.deepEqual(await active(),['ACADEMIC_PROFILE','GENERATE_ROADMAP']);
  const subjects=await db.subject.findMany({take:3,orderBy:{id:'asc'}});
  assert.equal(subjects.length,3);
  for(const {id:subjectId} of subjects)await call('academic-results','POST',{subjectId,grade:'A'},201);
  assert.deepEqual(await active(),['GENERATE_ROADMAP']);
  const afterProfile=await call('reminders/unread');
  assert.deepEqual(afterProfile.recent.map(n=>n.reminder.systemType),['GENERATE_ROADMAP']);
  assert.equal(afterProfile.count,1);
  assert.equal((await list()).find(r=>r.id===profileNote.reminder.id).notification.id,profileNote.id);
  await call('reminders/notifications/'+profileNote.id,'DELETE',null,404,owner);
  const generate=mode=>call('course-recommendations/generate','POST',{format:'unified-v1',
    request:{mode,...(mode==='CUSTOM'?{selectedField:'COMPUTING'}:{})}});
  assert.ok((await generate('ASSESSMENT')).snapshot.revision);
  assert.equal(await db.recommendation.count({where:{userId:user.id}}),0);
  assert.deepEqual(await active(),[]);
  const update=grade=>call('academic-results','PUT',{results:[{subjectId:subjects[0].id,grade}]});
  await update('A');
  assert.deepEqual(await active(),[]);
  await update('B');
  assert.deepEqual(await active(),['REVIEW_ROADMAP']);
  const review=(await list()).find(r=>!r.completedAt);
  await call('reminders/'+review.id,'PATCH',{action:'complete'},204);
  await update('B');
  assert.deepEqual(await active(),[]);
  await update('C');
  assert.deepEqual(await active(),['REVIEW_ROADMAP']);
  assert.ok((await generate('CUSTOM')).snapshot.revision);
  assert.deepEqual(await active(),[]);
  assert.equal((await list()).length,5);
  assert.equal((await call('reminders/unread')).count,0);
  assert.deepEqual((await call('reminders/unread')).recent,[]);

  const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({headless:true,channel:'msedge'});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:360,height:780}});
  await context.addInitScript(token=>{
    sessionStorage.setItem('edupath-token',token);
    localStorage.setItem('edupath-assessment-language','en');
  },token);
  const pages=[await context.newPage(),await context.newPage()];
  const [page,other]=pages;
  const bell=p=>p.locator('.rm-bell');
  const toast=p=>p.locator('.nt-toast');
  const refresh=p=>p.evaluate(()=>window.dispatchEvent(new Event('edupath-reminder-change')));
  for(const p of pages){
    await p.goto(base+'/student/reminders');
    await p.locator('.rm-bell[aria-label*="0 unread"]').waitFor();
    assert.equal(await toast(p).count(),0);
  }
  await page.route('**/reminders/unread',route=>route.abort(),{times:1});
  await bell(page).click();
  await page.getByText('Unable to update. Retry').waitFor();
  await page.getByText('Unable to update. Retry').click();
  await page.getByText('Unable to update. Retry').waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await page.getByRole('link',{name:'Notification history'}).click();
  const history=page.getByRole('article',{name:'Complete Your Academic Profile'});
  await history.getByText('Completed',{exact:true}).waitFor();
  await page.getByRole('link',{name:'My Reminders',exact:true}).click();
  // Polls can skip a busy owner. Capture even short-lived popups before
  // either tab polls; badge convergence can take a full 30-second interval.
  for(const p of pages)await p.evaluate(()=>{
    window.seenPopups=[];
    let previous;
    new MutationObserver(()=>{
      const popup=document.querySelector('.nt-toast');
      if(popup && popup!==previous && popup.getClientRects().length)
        window.seenPopups.push(popup.querySelector('strong').textContent);
      previous=popup;
    }).observe(document.body,{childList:true,subtree:true});
  });
  const seen=async()=>Promise.all(pages.map(p=>p.evaluate(()=>window.seenPopups)));
  const burst=['Poll A','Poll B'];
  const ids=[];
  for(const title of burst)ids.push((await call('reminders','POST',{...fields,title})).id);
  await Promise.all(pages.map(refresh));
  await Promise.all(pages.map(p=>p.locator('.rm-bell[aria-label*="2 unread"]').waitFor({timeout:40000})));
  const deliveries=()=>db.reminderNotification.findMany({where:{reminderId:{in:ids}},select:{reminderId:true}});
  assert.deepEqual((await deliveries()).map(n=>n.reminderId).sort(),ids.slice().sort());
  for(const title of burst)await Promise.any(pages.map(p=>p.waitForFunction(
    name=>window.seenPopups.includes(name),title,{timeout:10500})));
  await Promise.all(pages.map(p=>toast(p).waitFor({state:'detached',timeout:15000})));
  assert.deepEqual((await seen()).flat().sort(),burst);
  assert.equal((await deliveries()).length,2);
  for(const id of ids)await call('reminders/'+id,'DELETE',undefined,204);
  await Promise.all(pages.map(refresh));
  for(const p of pages)await bell(p).and(p.locator('[aria-label*="0 unread"]')).waitFor();

  // A single worker establishes an ordered batch before the competing
  // refreshes. Check its two titles and the winning tab independently.
  const first=await call('reminders','POST',fields);
  const second=await call('reminders','POST',{...fields,title:'Second task'});
  await processDue(db,new Date(),user.id);
  const ordered=await db.reminderNotification.findMany({where:{reminderId:{in:[first.id,second.id]}},orderBy:{id:'asc'}});
  assert.deepEqual(ordered.map(n=>n.reminderId),[first.id,second.id]);
  await Promise.all(pages.map(refresh));
  for(const p of pages)await p.locator('.rm-bell[aria-label*="2 unread"]').waitFor();
  const winner=await Promise.race(pages.map(async p=>{await toast(p).waitFor();return p;}));
  const loser=winner===page?other:page;
  assert.equal(await toast(loser).count(),0);
  await toast(winner).getByText(fields.title).waitFor();
  assert.ok(await toast(winner).evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().left>=0));
  await toast(winner).getByText('Second task').waitFor({timeout:10500});
  await toast(winner).getByRole('button',{name:'Close'}).click();
  await toast(winner).waitFor({state:'detached'});
  const displayed=await seen();
  assert.deepEqual(displayed.flat().filter(name=>!burst.includes(name)),[fields.title,'Second task']);
  assert.deepEqual(displayed.flat().filter(name=>burst.includes(name)).sort(),burst);
  assert.equal((await call('reminders/unread')).count,2);
  await winner.reload();
  await winner.locator('.rm-bell[aria-label*="2 unread"]').waitFor();
  assert.equal(await toast(winner).count(),0);
  await bell(winner).click();
  const panel=winner.locator('.nt-panel');
  await panel.getByRole('button',{name:'Mark as read',exact:true}).first().click();
  await winner.locator('.rm-bell[aria-label*="1 unread"]').waitFor();
  await panel.getByRole('button',{name:'Delete notification'}).first().click();
  await panel.getByText('Second task').waitFor({state:'detached'});
  await panel.getByText(fields.title).click();
  await winner.waitForURL('**/reminders?id='+first.id);
  assert.equal((await call('reminders/unread')).count,0);
  assert.ok((await list()).some(r=>r.title==='Second task'&&!r.notification));
  // A read task remains actionable. Completion in one tab retires the item
  // from the other tab's already-open bell without reopening or polling.
  await bell(loser).click();
  const otherPanel=loser.locator('.nt-panel');
  await otherPanel.getByText(fields.title,{exact:true}).waitFor();
  await otherPanel.getByText(/^Read ·/).waitFor();
  const personal=winner.getByRole('article',{name:fields.title,exact:true});
  await personal.getByRole('button',{name:'Mark completed'}).click();
  await otherPanel.getByText('No notifications yet').waitFor({timeout:5000});
  await loser.keyboard.press('Escape');
  await loser.getByRole('link',{name:'Notification history'}).click();
  await loser.getByRole('article',{name:fields.title,exact:true}).getByText('Completed',{exact:true}).waitFor();
  await loser.close();
  await winner.getByRole('button',{name:'BM',exact:true}).click();
  await call('academic-results/'+subjects[0].id,'DELETE',undefined,200);
  await refresh(winner);
  const suggestion=winner.getByRole('article',{name:'Lengkapkan profil akademik'}).filter({hasText:'Aktif'});
  await suggestion.waitFor();
  assert.equal(await suggestion.getByRole('button').count(),2);
  // Both review and academic notices are due. Follow the named notice,
  // not whichever worker happened to deliver first.
  await toast(winner).filter({hasText:'Lengkapkan profil akademik'})
    .getByRole('button',{name:'Lihat peringatan'}).click();
  await winner.waitForURL('**/student/academic-results');
  assert.equal((await call('reminders/unread')).count,1);
  await bell(winner).click();
  await panel.getByText('Semak semula peta laluan pendidikan',{exact:true}).first().click();
  await winner.waitForURL('**/student/roadmap');
  assert.equal((await call('reminders/unread')).count,0);
});
