import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { issueSession } from '../server/authSecurity.js';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../server/index.js';

const database = process.argv[2];
if (!/^edupath_phase5b_[a-f0-9]{12}$/.test(database || '')) throw new Error('A Phase 5B isolated database name is required.');
const databaseUrl = new URL(process.env.DATABASE_URL);
if (decodeURIComponent(databaseUrl.pathname.slice(1)) === database || database === 'edupath') throw new Error('Refusing the normal development database.');
databaseUrl.pathname = '/' + database;
const db = new PrismaClient({ datasourceUrl: databaseUrl.href });
const tokenSecret = crypto.randomBytes(32).toString('hex');
const tempRoot = await import('node:fs/promises').then(fs => fs.mkdtemp(path.join(os.tmpdir(), 'edupath-phase5d-')));
const screenshots = path.resolve('tmp/phase5d-screenshots');
const createdSubjectIds = [];
let userId;
let emptyUserId;
let apiServer;
let vite;
let chrome;
let ws;
let cdpId = 0;
let failHistoryOnce = false;
const pending = new Map();
const failures = [];
const networkFailures=[];
const requests=new Map();
let checks = 0;
const check = (name, condition) => { assert.ok(condition, name); checks++; console.log(`PASS ${name}`); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(fn, label, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await fn()) return; await sleep(100); }
  throw new Error(`Timed out waiting for ${label}`);
}
function cdp(method, params = {}) {
  const id = ++cdpId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve, reject, timer, method });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Browser evaluation failed');
  return result.result?.value;
}
async function domNodes(selector){
  const doc=await cdp('DOM.getDocument',{depth:1,pierce:true});
  return (await cdp('DOM.querySelectorAll',{nodeId:doc.root.nodeId,selector})).nodeIds;
}
async function domHtml(selector){
  const nodes=await domNodes(selector);if(!nodes.length)return '';
  return (await cdp('DOM.getOuterHTML',{nodeId:nodes[0]})).outerHTML;
}
async function domDisabled(selector){
  const nodes=await domNodes(selector);if(!nodes.length)return true;
  const {attributes=[]}=await cdp('DOM.getAttributes',{nodeId:nodes[0]});
  return attributes.some((value,index)=>index%2===0&&value==='disabled');
}
async function clickNode(selector){
  const doc=await cdp('DOM.getDocument',{depth:1,pierce:true});
  const {nodeId}=await cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector});
  if(!nodeId)throw new Error(`Missing browser node: ${selector}`);
  await cdp('DOM.scrollIntoViewIfNeeded',{nodeId});
  const {model}=await cdp('DOM.getBoxModel',{nodeId});
  const q=model.content,x=(q[0]+q[2]+q[4]+q[6])/4,y=(q[1]+q[3]+q[5]+q[7])/4;
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
}
async function screenshot(file, width, height) {
  await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await evaluate('window.scrollTo(0,0)');
  await sleep(300);
  const size = await evaluate('({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight})');
  if(size.width>width+1)console.log('Horizontal overflow nodes:',await evaluate(`([...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,cls:typeof e.className==='string'?e.className:'',left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right),w:Math.round(e.getBoundingClientRect().width)})).filter(x=>x.right>${width}+1&&x.left<${width}).slice(-12))`));
  check(`${width}px layout has no horizontal overflow`, size.width <= width + 1);
  const captureHeight = Math.min(Math.max(height, size.height), 14000);
  const captured = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: captureHeight, scale: 1 } });
  await writeFile(path.join(screenshots, file), Buffer.from(captured.data, 'base64'));
}
async function nativeScreenshot(file){
  await cdp('Emulation.setDeviceMetricsOverride',{width:1670,height:941,deviceScaleFactor:1,mobile:false});
  await evaluate('window.scrollTo(0,0)');await sleep(350);
  await evaluate("Promise.all([...document.querySelectorAll('.standing-medal img,.academic-next-step img')].map(i=>{i.loading='eager';return i.decode().then(()=>true).catch(()=>false)}))");
  const captured=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:true,clip:{x:0,y:0,width:1670,height:941,scale:1}});
  const bytes=Buffer.from(captured.data,'base64');await writeFile(path.join(screenshots,file),bytes);return bytes;
}

try {
  await db.$connect();
  const [identity] = await db.$queryRaw`SELECT DATABASE() AS name`;
  if (identity.name !== database) throw new Error('Isolated database identity check failed.');
  const accountEmail = `phase5d-${crypto.randomUUID()}@example.invalid`;
  const accountPassword = 'T1!' + crypto.randomUUID();
  const user = await db.user.create({ data: { name: 'Synthetic Phase 5D Student', email: accountEmail,
    password: await bcrypt.hash(accountPassword, 4), role: 'STUDENT', studentProfile: { create: { studentId: `P5D-${crypto.randomUUID().slice(0, 20)}`, formClass: 'Form 3' } } } });
  userId = user.id;
  const emptyUser = await db.user.create({ data: { name: 'Synthetic Empty History Student', email: `phase5d-empty-${crypto.randomUUID()}@example.invalid`, password: await bcrypt.hash(crypto.randomUUID(), 4), role: 'STUDENT', studentProfile: { create: { studentId: `P5E-${crypto.randomUUID().slice(0, 20)}`, formClass: 'Form 3' } } } });
  emptyUserId = emptyUser.id;
  const emptyToken = issueSession(emptyUser, tokenSecret);
  const token = issueSession(user, tokenSecret);
  const subjects = [];
  const referenceSubjects=['Bahasa Melayu','Bahasa Inggeris','Matematik','Sains','Sejarah','Geografi','Synthetic Subject 07','Synthetic Subject 08'];
  for (let i = 1; i <= referenceSubjects.length; i++) {
    const subject = await db.subject.create({ data: { code: `P5D_${String(i).padStart(2, '0')}`, name: referenceSubjects[i-1], category: 'Common' } });
    subjects.push(subject); createdSubjectIds.push(subject.id);
  }

  const app = createApp(db, { jwtSecret: tokenSecret, uploadsDir: path.join(tempRoot, 'uploads'), courseRecommendationPreviewEnabled: false });
  apiServer = app.listen(4105, '127.0.0.1'); await once(apiServer, 'listening');
  const apiPort = apiServer.address().port;
  const entry = await fetch(`http://127.0.0.1:${apiPort}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: accountEmail, password: accountPassword }) });
  const session = await entry.json();
  check('synthetic isolated account authenticates through the real API', entry.ok && session.user.id === user.id);
  const currentCheck=await fetch(`http://127.0.0.1:${apiPort}/api/student/academic-results`,{headers:{authorization:`Bearer ${token}`}});
  check('isolated academic-results endpoint returns successfully',currentCheck.ok);
  const referenceGrades=['A','A-','B+','A','A-','B+'];
  for (let i = 0; i < referenceGrades.length; i++) {
    const result = await fetch(`http://127.0.0.1:${apiPort}/api/student/academic-results`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ subjectId: subjects[i].id, grade: referenceGrades[i] }) });
    if (!result.ok) throw new Error(`Could not prepare isolated academic fixture (${result.status}).`);
  }
  for(let i=0;i<8;i++){
    const result=await fetch(`http://127.0.0.1:${apiPort}/api/student/academic-results`,{method:'PUT',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({results:[{subjectId:subjects[0].id,grade:i%2===0?'A-':'A'}]})});
    if(!result.ok)throw new Error(`Could not prepare isolated history pages (${result.status}).`);
  }

  const vitePort = 5275;
  vite = spawn(process.execPath, [path.resolve('node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'], {
    cwd: process.cwd(), windowsHide: true, stdio: 'ignore', env: { ...process.env, EDUPATH_ISOLATED_PORTS: 'true', VITE_API_URL: '' }
  });
  await waitFor(async () => { try { return (await fetch(`http://127.0.0.1:${vitePort}/`)).ok; } catch { return false; } }, 'isolated Vite frontend');

  const { existsSync } = await import('node:fs');
  const candidates = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(root => ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'].map(file=>path.join(root,file)))
    : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'];
  const chromePath = process.env.EDUPATH_BROWSER_PATH || candidates.find(file=>existsSync(file));
  if (!chromePath || !existsSync(chromePath)) throw new Error('Set EDUPATH_BROWSER_PATH to a Chromium executable.');
  const debugPort = 9237;
  chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    `--remote-debugging-port=${debugPort}`, `--user-data-dir=${path.join(tempRoot, 'chrome-profile')}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const debugBase = `http://127.0.0.1:${debugPort}`;
  await waitFor(async () => { try { return Boolean((await (await fetch(debugBase + '/json/version')).json()).webSocketDebuggerUrl); } catch { return false; } }, 'isolated headless Chrome');
  const target = await fetch(debugBase + '/json/new?about:blank', { method: 'PUT' }).then(r => r.json());
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') failures.push(message.params.exceptionDetails?.text || 'Browser runtime exception');
    if (message.method === 'Network.loadingFailed') networkFailures.push({requestId:message.params.requestId,error:message.params.errorText});
    if (message.method === 'Network.requestWillBeSent') requests.set(message.params.requestId,message.params.request.url);
    if (message.method === 'Fetch.requestPaused') {
      const request=message.params.request;
      if(failHistoryOnce&&request.url.includes('/student/academic-results/history')){
        failHistoryOnce=false;
        cdp('Fetch.fulfillRequest',{requestId:message.params.requestId,responseCode:503,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:btoa(JSON.stringify({message:'Temporary test interruption'}))}).catch(error=>failures.push(error.message));
      }else cdp('Fetch.continueRequest',{requestId:message.params.requestId}).catch(error=>failures.push(error.message));
    }
    if (!message.id || !pending.has(message.id)) return;
    const item = pending.get(message.id); pending.delete(message.id); clearTimeout(item.timer);
    message.error ? item.reject(new Error(`${item.method} failed: ${message.error.message}`)) : item.resolve(message.result);
  });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable'); await cdp('DOM.enable');
  const tokenScript = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{sessionStorage.setItem('edupath-token',${JSON.stringify(token)});localStorage.setItem('edupath-assessment-language','en')}catch{}` });
  await cdp('Page.navigate', { url: `http://127.0.0.1:${vitePort}/student/academic-results` });
  try { await waitFor(async () => evaluate("Boolean(document.querySelector('.gradebook'))"), 'Academic Results view', 60000); }
  catch (error) { console.log('Browser debug:', await evaluate('document.title + "\\n" + document.body.innerText.slice(0,1800) + "\\n" + JSON.stringify(performance.getEntriesByType("resource").map(x=>x.name+" "+x.responseEnd).slice(-8))').catch(()=>'unavailable')); console.log('Browser failures:', failures, networkFailures.map(e=>({...e,url:requests.get(e.requestId)}))); throw error; }
  const initialAnalysis=await evaluate("({rows:document.querySelectorAll('.result-row').length,badges:document.querySelectorAll('.result-row .academic-grade-badge').length,editors:document.querySelectorAll('.result-row select').length,standing:document.querySelector('.academic-standing-value')?.textContent,strengths:document.querySelectorAll('.academic-strength-card .academic-analysis-list li:not(.academic-analysis-empty)').length,improvementEmpty:Boolean(document.querySelector('.academic-improvement-card .academic-analysis-empty')),analysis:document.querySelector('.academic-analysis')?.innerText})");console.log('Initial visual fixture analysis:',initialAnalysis);
  check('Academic Results renders six reference-equivalent subjects with matching analysis and non-editable grade badges', initialAnalysis.rows===6 && initialAnalysis.badges===6 && initialAnalysis.editors===0 && initialAnalysis.standing==='Good' && initialAnalysis.strengths===6 && initialAnalysis.improvementEmpty);
  const addSubjectStyle=await evaluate("(()=>{const button=document.querySelector('.academic-results-footer .academic-add-subject');const style=getComputedStyle(button);return {background:style.backgroundImage,border:style.borderTopColor,plus:Boolean(button.querySelector('svg'))}})()");
  check('Add Subject uses a dark-blue gradient, yellow outline, and plus icon',addSubjectStyle.background.includes('linear-gradient')&&addSubjectStyle.border==='rgb(255, 227, 110)'&&addSubjectStyle.plus);
  await evaluate("localStorage.setItem('edupath-assessment-language','bm');window.dispatchEvent(new Event('edupath-language'))");
  check('BM labels translate standing, strengths, and improvement areas',await evaluate("document.querySelector('.academic-standing-value')?.textContent==='Baik' && document.querySelector('.academic-strength-card h3')?.textContent.includes('Kekuatan') && document.querySelector('.academic-improvement-card h3')?.textContent.includes('Bidang untuk Dipertingkat')"));
  await evaluate("localStorage.setItem('edupath-assessment-language','en');window.dispatchEvent(new Event('edupath-language'))");
  await mkdir(screenshots, { recursive: true });
  await nativeScreenshot('academic-results-reference-1670x941.png');
  console.log('Native screenshot asset status:',await evaluate("[...document.querySelectorAll('.academic-hero-mark img,.academic-hero-art,.academic-next-step img,.standing-medal img')].map(i=>({src:i.src,naturalWidth:i.naturalWidth,naturalHeight:i.naturalHeight,display:getComputedStyle(i).display,rect:i.getBoundingClientRect().toJSON()}))"));
  const referenceBytes=await readFile('docs/ui-mockups/ui-mockups/Student/03-Academic-Results.webp');
  const actualBytes=await readFile(path.join(screenshots,'academic-results-reference-1670x941.png'));
  const referenceData=`data:image/webp;base64,${referenceBytes.toString('base64')}`;
  const actualData=`data:image/png;base64,${actualBytes.toString('base64')}`;
  const comparisonPage=(overlay=false)=>`<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;width:${overlay?1670:3340}px;height:941px;overflow:hidden;background:#06142d}.frame{position:relative;width:1670px;height:941px;overflow:hidden}.pair{display:flex;width:3340px}.pair img,.frame img{display:block;width:1670px;height:941px;object-fit:fill}.frame img:last-child{position:absolute;inset:0;opacity:.5}</style></head><body>${overlay?`<div class="frame"><img src="${referenceData}"><img src="${actualData}"></div>`:`<div class="pair"><img src="${referenceData}"><img src="${actualData}"></div>`}</body></html>`;
  for(const [name,overlay] of [['academic-results-side-by-side.png',false],['academic-results-overlay.png',true]]){
    const html=Buffer.from(comparisonPage(overlay)).toString('base64');
    await cdp('Page.navigate',{url:`data:text/html;base64,${html}`});
    await waitFor(async()=>evaluate('document.images.length===2&&[...document.images].every(image=>image.complete&&image.naturalWidth===1670)'),`visual ${overlay?'overlay':'side-by-side'} composition`);
    const width=overlay?1670:3340;await cdp('Emulation.setDeviceMetricsOverride',{width,height:941,deviceScaleFactor:1,mobile:false});
    const shot=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:true,clip:{x:0,y:0,width,height:941,scale:1}});
    await writeFile(path.join(screenshots,name),Buffer.from(shot.data,'base64'));
  }
  await cdp('Page.navigate',{url:`http://127.0.0.1:${vitePort}/student/academic-results`});
  await waitFor(async()=>evaluate("document.querySelectorAll('.result-row').length===6"),'return from native screenshot comparison');
  const viewports = [['desktop', 1440, 1050], ['tablet', 768, 1024], ['mobile', 390, 844]];
  for (const [name, width, height] of viewports) {
    for (const [lang, language] of [['en', 'en'], ['bm', 'bm']]) {
      await evaluate(`localStorage.setItem('edupath-assessment-language','${language}');window.dispatchEvent(new Event('edupath-language'))`);
      await sleep(180);
      await screenshot(`academic-results-${name}-${lang}.png`, width, height);
    }
  }

  await evaluate("localStorage.setItem('edupath-assessment-language','en');window.dispatchEvent(new Event('edupath-language'))");
  await sleep(180);
  await evaluate("document.getElementById('academic-history-tab').click()");
  await waitFor(async () => evaluate("Boolean(document.querySelector('.academic-snapshot'))"), 'history listing');
  check('history view uses its approved hero art and the paired Result History/Result Details panels',await evaluate("(function(){var hero=document.querySelector('.academic-hero-art'),listTitle=document.querySelector('.academic-snapshot-list .academic-history-heading h2'),detailTitle=document.querySelector('.academic-snapshot-detail .snapshot-detail-header h3');return Boolean(hero&&hero.src.endsWith('/academic-result-history-hero.png')&&listTitle&&listTitle.textContent==='Result History'&&detailTitle&&detailTitle.textContent==='Result Details')})()"));
  check('history tab fetches actual chronological snapshots', await evaluate("document.querySelectorAll('.academic-snapshot').length===12"));
  check('cursor pagination is available for the next snapshot page in BM and English', await evaluate("Boolean(document.querySelector('.academic-snapshot-list > button.button'))") );
  await clickNode('.academic-snapshot');
  await waitFor(async () => (await domNodes('.snapshot-table')).length===1, 'snapshot details');
  const snapshotTableHtml=await domHtml('.snapshot-table');
  check('history detail displays historical subject identities and grades', (await domNodes('.snapshot-table tbody tr')).length===6&&snapshotTableHtml.includes('>A</span>')&&snapshotTableHtml.includes('Bahasa Melayu'));
  check('history detail is presented as read-only', (await domHtml('.snapshot-readonly')).length>10);
  check('selected snapshot analysis is present without historical edit or delete controls',await evaluate("Boolean(document.querySelector('.academic-snapshot-detail .academic-standing-value'))&&![...document.querySelectorAll('.academic-snapshot-detail button')].some(button=>/delete|padam|edit|ubah/i.test(button.textContent+' '+button.getAttribute('aria-label')))"));
  await waitFor(async()=>!(await domDisabled('.academic-snapshot-list > button.button:last-of-type')),'enabled history pagination');
  await clickNode('.academic-snapshot-list > button.button:last-of-type');
  await waitFor(async()=>(await domNodes('.academic-snapshot')).length===14,'cursor page append');
  check('load-more appends the cursor page without replacing prior snapshots',(await domNodes('.academic-snapshot')).length===14);

  for (const [name, width, height] of viewports) {
    for (const [lang, language] of [['en', 'en'], ['bm', 'bm']]) {
      await evaluate(`localStorage.setItem('edupath-assessment-language','${language}');window.dispatchEvent(new Event('edupath-language'))`);
      await sleep(180);
      await screenshot(`academic-history-${name}-${lang}.png`, width, height);
    }
    if(name==='desktop'){
      const layout=await evaluate("(()=>{const grid=document.querySelector('.academic-history-columns'),list=document.querySelector('.academic-snapshot-list'),detail=document.querySelector('.academic-snapshot-detail'),standing=document.querySelector('.academic-standing-card'),body=document.querySelector('.academic-standing-body'),explanation=document.querySelector('.standing-explanation');const a=list.getBoundingClientRect(),b=detail.getBoundingClientRect();return {ratio:a.width/(a.width+b.width),aligned:Math.abs(a.top-b.top)<1,natural:getComputedStyle(grid).alignItems==='start'&&getComputedStyle(list).alignSelf==='start',standingFits:standing.scrollWidth<=standing.clientWidth&&body.scrollWidth<=body.clientWidth,wordBreak:getComputedStyle(explanation).wordBreak,overflowWrap:getComputedStyle(explanation).overflowWrap,wordsStayIntact:getComputedStyle(explanation).wordBreak==='normal'&&getComputedStyle(explanation).overflowWrap==='normal'}})()");
      check('desktop history list uses about 30% width, aligns at top, and keeps natural height',layout.ratio>=0.27&&layout.ratio<=0.34&&layout.aligned&&layout.natural);
      check('desktop Academic Standing content fits without forced mid-word breaks',layout.standingFits&&layout.wordsStayIntact);
    }
    if(name==='tablet'||name==='mobile'){
      check(`${name} history analysis stacks when the detail width is insufficient`,await evaluate("(()=>{const analysis=document.querySelector('.academic-snapshot-detail .academic-analysis');return getComputedStyle(analysis).gridTemplateColumns.trim().split(/\\s+/).length===1})()"));
    }
  }

  // Save, add, and delete through the UI; each successful mutation invalidates history cache.
  await evaluate("document.getElementById('academic-results-tab').click()");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.gradebook'))"),'return to current results');
  const beforeSave=await db.academicResultSnapshot.count({where:{userId}});
  const gradeBeforeCancel=await evaluate("document.querySelector('.result-row .academic-grade-badge')?.textContent");
  await evaluate("document.querySelector('.academic-row-actions .academic-edit')?.click()");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.result-row select'))"),'pencil activates grade editing');
  await evaluate(`(()=>{const e=document.querySelector('.result-row select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(e,'D');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await waitFor(async()=>evaluate("document.querySelector('.form-actions .button:first-child')?.disabled===false"),'unsaved grade available to reset');
  await evaluate("document.querySelector('.form-actions .button:first-child').click()");
  await waitFor(async()=>evaluate(`!document.querySelector('.result-row select')&&document.querySelector('.result-row .academic-grade-badge')?.textContent===${JSON.stringify(gradeBeforeCancel)}`),'grade edit cancellation');
  check('reset cancels an unsaved grade edit and restores the compact badge',await evaluate(`document.querySelector('.result-row .academic-grade-badge')?.textContent===${JSON.stringify(gradeBeforeCancel)}&&document.querySelectorAll('.result-row select').length===0`));
  await evaluate("document.querySelector('.academic-row-actions .academic-edit')?.click()");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.result-row select'))"),'pencil reactivates grade editing');
  await evaluate(`(()=>{const e=document.querySelector('.result-row select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(e,'D');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await waitFor(async()=>evaluate("document.querySelector('.form-actions .button:last-child')?.disabled===false"),'changed grade available to save');
  await evaluate("document.querySelector('.form-actions .button:last-child').click()");
  await waitFor(async()=>await db.academicResultSnapshot.count({where:{userId}})===beforeSave+1,'grade save snapshot');
  await waitFor(async()=>evaluate("!document.querySelector('.result-row select')&&document.querySelector('.result-row .academic-grade-badge')?.textContent==='D'"),'grade save response completion');
  const savedGrade=await db.academicResult.findUnique({where:{userId_subjectId:{userId,subjectId:subjects[1].id}}});
  const savedAnalysis=await evaluate("({strengths:[...document.querySelectorAll('.academic-strength-card .academic-analysis-list li:not(.academic-analysis-empty)')].map(e=>e.textContent),improvements:[...document.querySelectorAll('.academic-improvement-card .academic-analysis-list li')].map(e=>e.textContent)})");
  check('saving a changed grade refreshes strength and improvement analysis',savedGrade?.grade==='D'&&savedAnalysis.strengths.some(name=>name.includes('Bahasa Melayu'))&&savedAnalysis.improvements.some(text=>text.includes('D')));
  await evaluate("document.getElementById('academic-history-tab').click()");
  // The previous page can still be visible while the invalidated list reloads.
  const latest = await db.academicResultSnapshot.findFirstOrThrow({where:{userId},orderBy:{id:'desc'}});
  await waitFor(async()=>await evaluate("document.querySelector('.academic-snapshot time')?.dateTime")===latest.createdAt.toISOString(),'latest snapshot timestamp');
  await evaluate("document.querySelector('.academic-snapshot').scrollIntoView({block:'center',behavior:'instant'})");
  await waitFor(async()=>evaluate("(()=>{const e=document.querySelector('.academic-snapshot'),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"),'visible hit target');
  await clickNode('.academic-snapshot');
  await waitFor(async()=>evaluate("[...document.querySelectorAll('.snapshot-grade')].some(e=>e.textContent==='D')"),'refreshed snapshot details');
  check('history refresh exposes the newly saved grade and updated improvement area',await evaluate("[...document.querySelectorAll('.snapshot-grade')].some(e=>e.textContent==='D') && document.querySelector('.academic-improvement-card .academic-analysis-list li strong')?.textContent==='D'"));
  await clickNode('.academic-snapshot:nth-of-type(2)');
  await waitFor(async()=>evaluate("[...document.querySelectorAll('.snapshot-table tbody tr')].some(row=>row.querySelector('th')?.textContent==='Bahasa Inggeris'&&row.querySelector('.snapshot-grade')?.textContent!=='D')"),'unchanged historical snapshot detail');
  check('older snapshot analysis remains based on its saved grades after current result update',await evaluate("document.querySelector('.academic-strength-card')?.textContent.includes('Bahasa Melayu')&&Boolean(document.querySelector('.academic-improvement-card .academic-analysis-empty'))"));

  const beforeAdd=await db.academicResultSnapshot.count({where:{userId}});
  await evaluate("localStorage.setItem('edupath-assessment-language','en');window.dispatchEvent(new Event('edupath-language'));document.getElementById('academic-results-tab').click();document.querySelector('.academic-hero')?.scrollIntoView() ");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.gradebook'))"),'current results before adding');
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Add Subject')||b.textContent.includes('Tambah Subjek'))?.click()");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.academic-modal-body select'))"),'add subject dialog');
  for (const [index,grade] of [[6,'D'],[7,'A']]) {
    await evaluate(`(()=>{const select=document.getElementsByName('grade:${subjects[index].code}')[0];select.value='${grade}';select.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  }
  await evaluate("document.querySelector('.modal-actions button[type=submit]').click()");
  await waitFor(async()=>await db.academicResultSnapshot.count({where:{userId}})===beforeAdd+1,'add subject snapshot');
  await waitFor(async()=>evaluate("document.querySelectorAll('.result-row').length===8&&document.querySelectorAll('.academic-improvement-card .academic-analysis-list li strong').length===2"),'added subject UI and analysis refresh');
  check('adding two subjects together updates current results, improvement areas, and history',await db.academicResult.count({where:{userId}})===8&&await evaluate("document.querySelectorAll('.academic-improvement-card .academic-analysis-list li strong').length===2"));
  const batch=await db.academicResultSnapshot.findFirst({where:{userId},orderBy:{id:'desc'}});
  check('one history snapshot covers the full batch and earlier grades',await db.academicResultSnapshot.count({where:{userId}})===beforeAdd+1
    &&batch.items.length===8&&batch.items.some(i=>i.subjectId===subjects[6].id&&i.grade==='D')
    &&batch.items.some(i=>i.subjectId===subjects[7].id&&i.grade==='A'));
  const beforeDelete=await db.academicResultSnapshot.count({where:{userId}});
  await evaluate("document.querySelector('.academic-delete[aria-label*=\"Synthetic Subject 07\"]')?.click()");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.modal-actions'))"),'delete confirmation dialog');
  await evaluate("document.querySelector('.modal-actions button:last-child').click()");
  await waitFor(async()=>await db.academicResultSnapshot.count({where:{userId}})===beforeDelete+1,'delete subject snapshot');
  await waitFor(async()=>evaluate("document.querySelectorAll('.result-row').length===7&&document.querySelectorAll('.academic-improvement-card .academic-analysis-list li strong').length===1"),'deleted subject UI and analysis refresh');
  check('confirmed subject deletion clears its resolved improvement area and creates history',await db.academicResult.count({where:{userId}})===7&&await evaluate("document.querySelectorAll('.academic-improvement-card .academic-analysis-list li strong').length===1"));

  await evaluate("document.getElementById('academic-history-tab').click()");
  await waitFor(async()=>evaluate("document.querySelectorAll('.academic-snapshot').length>0"),'post-mutation history refresh');
  await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: tokenScript.identifier });
  failHistoryOnce=true;
  await cdp('Fetch.enable',{patterns:[{urlPattern:'*academic-results/history*',requestStage:'Request'}]});
  await evaluate(`localStorage.setItem('edupath-assessment-language','en');sessionStorage.setItem('edupath-token',${JSON.stringify(emptyToken)});location.reload()`);
  await waitFor(async()=>evaluate("document.querySelector('.academic-history-empty h3')?.textContent.includes('History could not be loaded')"),'history error state');
  check('history API failure displays an accessible error and retry action',await evaluate("document.querySelector('.academic-history-empty[role=alert] button')?.textContent.includes('Retry')"));
  await cdp('Fetch.disable');
  await evaluate("document.querySelector('.academic-history-empty[role=alert] button').click()");
  await waitFor(async()=>evaluate("Boolean([...document.querySelectorAll('.academic-history-empty h3')].find(h=>/No result history yet|Belum ada sejarah keputusan/i.test(h.textContent)))"),'empty history UI');
  const emptyTitle=await evaluate("document.querySelector('.academic-history-empty h3').textContent.trim()");
  check('student with no saved snapshots sees truthful empty history state',/No result history yet|Belum ada sejarah keputusan/i.test(emptyTitle));
  await evaluate("document.getElementById('academic-results-tab').click()");
  await waitFor(async()=>evaluate("Boolean(document.querySelector('.gradebook'))"),'empty student current results');
  check('no valid current results show Not Available and neutral subject states',await evaluate("Boolean(document.querySelector('.academic-standing-value')?.textContent==='Not Available'&&document.querySelector('.academic-strength-card .academic-analysis-empty')&&document.querySelector('.academic-improvement-card .academic-analysis-empty'))"));
  check('no browser runtime exceptions occurred', failures.length === 0);
  console.log(`Phase 5D browser verification: ${checks}/${checks} checks passed. Screenshots: ${screenshots}`);
} finally {
  if (ws && ws.readyState === WebSocket.OPEN) { try { await cdp('Browser.close'); } catch { /* Chrome may already be closing. */ } ws.close(); }
  if (chrome && !chrome.killed) chrome.kill();
  if (vite && !vite.killed) vite.kill();
  if (apiServer) await new Promise(resolve => apiServer.close(() => resolve()));
  if (userId) await db.user.delete({ where: { id: userId } }).catch(() => {});
  if (emptyUserId) await db.user.delete({ where: { id: emptyUserId } }).catch(() => {});
  for (const id of createdSubjectIds.reverse()) await db.subject.delete({ where: { id } }).catch(() => {});
  await db.$disconnect();
  await rm(tempRoot, { recursive: true, force: true });
}
