// Opt in only with a validated private, disposable fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import jwt from 'jsonwebtoken';
import {readIsolation,connectIsolation} from '../../scripts/phase4g-isolation.mjs';
import {processDue} from '../../server/reminders.js';
import {localMinute} from '../../shared/reminders.js';

const marker=process.env.EDUPATH_5C_ISOLATION;
test('student reminders: isolated MySQL, worker concurrency, ownership, browser, EN/BM',{skip:!marker,timeout:180000},async t=>{
  const config=readIsolation(marker);
  assert.ok(config.ready);
  const db=await connectIsolation(config);
  t.after(()=>db.$disconnect());
  const base=process.env.EDUPATH_ISOLATED_PORTS==='true'?'http://127.0.0.1:5275':'http://127.0.0.1:5173';
  const tokens=[];
  for(const {email,password,id} of config.accounts.slice(0,3)){
    assert.ok(email.endsWith('@example.invalid'));
    const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    assert.equal(login.status,200);
    const {token}=await login.json();
    assert.equal(Number(jwt.verify(token,config.jwtSecret).sub),id);
    tokens.push(token);
  }
  const userId=config.accounts[0].id;
  const call=async(path='',method='GET',body,i=0,status=204)=>{
    const res=await fetch(base+'/api/student/reminders'+path,{method,
      headers:{'Content-Type':'application/json',...(tokens[i]?{Authorization:'Bearer '+tokens[i]}:{})},
      body:body?JSON.stringify(body):undefined});
    assert.equal(res.status,status,method+' '+path);
    if(status===200)return res.json();
  };
  await call('','GET',null,3,401);
  await call('','GET',null,2,403);
  const unique='Synthetic '+randomUUID().slice(0,8);
  const fields={title:unique,category:'OTHER',description:'Study plan',date:'2098-03-02',time:'00:10',enabled:true};
  const item=await call('','POST',fields,0,200);
  const path='/'+item.id;
  const command={action:'complete'};
  for(const [method,body] of [['PATCH',command],['PUT',fields],['DELETE']])await call(path,method,body,1,404);
  assert.ok(!(await call('','GET',null,1,200)).reminders.some(r=>r.id===item.id));
  const row=()=>db.reminder.findUniqueOrThrow({where:{id:item.id},include:{notification:true}});
  assert.equal((await row()).dueAt.toISOString(),'2098-03-01T16:10:00.000Z');
  const tick=()=>processDue(db,new Date('2098-03-01T16:11:00Z'),userId);
  await call(path,'PATCH',{action:'enable',enabled:false});
  await tick();
  assert.equal((await row()).notification,null);
  await call(path,'PATCH',{action:'enable',enabled:true});
  await Promise.all([tick(),tick(),tick()]);
  const note=(await row()).notification;
  assert.ok(note&&!note.readAt);
  await call('/notifications/'+note.id+'/read','PATCH',null,1,404);
  await call('/notifications/'+note.id,'DELETE',null,1,404);
  await call('/notifications/read-all','PATCH',null,1);
  assert.equal((await row()).notification.readAt,null);
  await call('/notifications/'+note.id,'DELETE');
  await tick();
  assert.equal((await row()).notification,null);
  await call(path,'PUT',{...fields,time:'00:11'});
  const edited=await row();
  assert.equal(edited.dueAt.toISOString(),'2098-03-01T16:11:00.000Z');
  assert.equal(edited.templateKey,null);
  await call(path,'PUT',{...fields,templateKey:'ACADEMIC'},0,422);
  await call(path,'PUT',{...fields,title:' '},0,422);
  assert.deepEqual(await row(),edited);
  await call(path,'PATCH',command);
  await tick();
  assert.equal((await row()).notification,null);
  await call(path,'DELETE');

  const {chromium}=createRequire(import.meta.url)(process.env.EDUPATH_PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({headless:true,channel:'msedge'});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(30000);
  await page.addInitScript(token=>{
    sessionStorage.setItem('edupath-token',token);
    localStorage.setItem('edupath-assessment-language','en');
  },tokens[0]);
  await page.goto(base+'/student/reminders',{timeout:90000});
  const button=(name,loc=page)=>loc.getByRole('button',{name,exact:true});
  const card=page.getByRole('article',{name:unique,exact:true});
  const form=page.getByRole('dialog');
  const shot=async name=>{
    if(process.env.EDUPATH_DIALOG_SHOTS==='true')await page.screenshot({path:'tmp/5m-'+name+'.png'});
  };
  const [today,time]=localMinute(new Date(Date.now()-120000)).split(' ');
  await button('Create reminder').click();
  for(const [category,title] of [
    ['ROADMAP','Review Education Roadmap'],['REQUIREMENTS','Check Course Requirements'],
    ['PREPARATION','Academic Preparation'],['CAREER','Review Career Goals']
  ]){
    await form.getByLabel('Template').selectOption(category);
    assert.equal(await form.getByLabel('Title').inputValue(),title);
    assert.ok(await form.getByLabel('Description').inputValue());
    assert.equal(await form.getByLabel('Time',{exact:true}).inputValue(),'');
  }
  await form.getByLabel('Template').selectOption('ACADEMIC');
  assert.equal(await form.getByLabel('Title').inputValue(),'Update Academic Results');
  assert.equal(await form.getByLabel('Date',{exact:true}).inputValue(),'');
  await form.getByLabel('Title').fill(unique);
  await form.locator('[type=date]').fill(today);
  await form.locator('[type=time]').fill(time);
  for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:800});
    assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.clientWidth<=innerWidth));
    if(width===360)await shot('form');
  }
  await button('Save reminder').click();
  await card.waitFor();
  await card.getByText('Overdue',{exact:true}).waitFor();
  const bell=page.locator('.rm-bell');
  const panel=page.locator('.nt-panel');
  const toast=page.locator('.nt-toast');
  const viewAll=()=>panel.getByRole('link',{name:'View all notifications'}).click();
  await toast.getByText(unique,{exact:true}).waitFor();
  await button('Close',toast).click();
  await toast.waitFor({state:'detached'});
  await card.getByText(/Predefined/).waitFor();
  await bell.locator('b').waitFor();
  const before=page.url();
  for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:800});
    await bell.click();
    await panel.getByText(unique,{exact:true}).waitFor();
    assert.equal(page.url(),before);
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().left>=0&&el.getBoundingClientRect().right<=innerWidth+1));
    await shot('panel-'+width);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    assert.ok(await bell.evaluate(el=>document.activeElement===el));
  }
  await bell.click();
  await page.getByRole('heading',{name:'My Reminders'}).click();
  await panel.waitFor({state:'detached'});
  await bell.click();
  await viewAll();
  await button('Mark as read',card).waitFor();
  await shot('inbox');
  await button('Mark as read',card).click();
  await card.getByText('Read',{exact:true}).waitFor();
  await bell.click();
  await panel.getByText(unique,{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await button('Open reminder',card).click();
  await button('Snooze 15 min',card).click();
  await button('Snooze 15 min',card).waitFor({state:'detached'});
  const personal=(await call('','GET',null,0,200)).reminders.find(r=>r.title===unique);
  const feed=()=>call('/unread','GET',null,0,200);
  assert.ok(!personal.completedAt&&new Date(personal.dueAt)>new Date());
  assert.ok(!(await feed()).recent.some(n=>n.reminder.id===personal.id));
  await bell.click();
  await panel.getByText(unique,{exact:true}).waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await button('Edit',card).click();
  await form.getByLabel('Description').fill('Updated reminder');
  const update=page.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/reminders/'+personal.id));
  await button('Save reminder').click();
  const response=await update;
  assert.equal(response.status(),204);
  assert.equal(Object.hasOwn(response.request().postDataJSON(),'templateKey'),false);
  await form.waitFor({state:'detached'});
  const stored=await db.reminder.findUniqueOrThrow({where:{id:personal.id}});
  assert.equal(stored.templateKey,'ACADEMIC');
  assert.equal(stored.description,'Updated reminder');
  assert.equal(stored.dueAt.toISOString(),personal.dueAt);
  await page.reload();
  await card.getByText('Updated reminder').waitFor();
  await button('Disable',card).click();
  await button('Enable',card).click();
  await button('Disable',card).waitFor();
  // Move just this synthetic reminder to its next delivery, not the server clock.
  const dueAt=new Date(Date.now()-1000);
  const changed=await db.reminder.updateMany({where:{id:personal.id,userId,notifiedAt:null},data:{dueAt}});
  assert.equal(changed.count,1);
  // A concurrent poll may defer behind the owner lock. Require convergence
  // on the next worker cycle and check every observed delivery identity.
  const initial=await Promise.all([feed(),feed()]);
  await processDue(db,new Date(),userId);
  const [a,b]=await Promise.all([feed(),feed()]);
  const redelivery=a.recent.find(n=>n.reminder.id===personal.id);
  assert.ok(redelivery&&!redelivery.readAt);
  assert.equal(b.recent.find(n=>n.reminder.id===personal.id).id,redelivery.id);
  for(const result of [...initial,a,b]){
    const matches=result.recent.filter(n=>n.reminder.id===personal.id);
    assert.ok(matches.length<=1);
    for(const n of matches)assert.equal(n.id,redelivery.id);
  }
  assert.equal(await db.reminderNotification.count({where:{reminderId:personal.id,readAt:null}}),1);
  await page.evaluate(()=>window.dispatchEvent(new Event('edupath-reminder-change')));
  await page.locator('.rm-bell[aria-label*="'+a.count+' unread"]').waitFor();
  await toast.getByText(unique,{exact:true}).waitFor();
  await button('Close',toast).click();
  await toast.waitFor({state:'detached'});
  await button('Mark completed',card).click();
  await card.getByText('Completed',{exact:true}).waitFor();
  await page.locator('.rm-bell[aria-label*="'+(a.count-1)+' unread"]').waitFor({timeout:5000});
  await bell.click();
  await panel.getByText(unique,{exact:true}).waitFor({state:'detached'});
  await viewAll();
  await card.waitFor({state:'detached'});
  await page.getByRole('link',{name:'Notification history',exact:true}).click();
  await card.getByText('Completed',{exact:true}).waitFor();
  assert.equal((await db.reminderNotification.findUniqueOrThrow({where:{id:redelivery.id}})).reminderId,personal.id);
  await button('BM').click();
  await page.getByRole('link',{name:'Sejarah notifikasi'}).waitFor();
  await card.getByText('Selesai',{exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await button('EN').click();
  await card.getByRole('link',{name:'View reminder'}).click();
  page.on('dialog',dialog=>dialog.accept());
  await button('Delete',card).click();
  await card.waitFor({state:'detached'});

  await button('Create reminder').click();
  await form.getByLabel('Title').fill(unique);
  await form.getByLabel('Description').fill('Custom');
  await form.locator('[type=date]').fill(today);
  await form.locator('[type=time]').fill(time);
  await button('Save reminder').click();
  await card.waitFor();
  for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width===1440||width===390)await shot('list-'+width);
  }
  await bell.click();
  await button('Mark all as read',panel).click();
  await viewAll();
  await card.getByText('Read',{exact:true}).waitFor();
  await button('Delete notification',card).click();
  await card.waitFor({state:'detached'});
  await button('BM').click();
  await page.getByRole('heading',{name:'Peringatan Saya'}).waitFor();
  await page.getByRole('link',{name:'Peringatan Saya',exact:true}).click();
  await button('Padam',card).click();
  await card.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
});
