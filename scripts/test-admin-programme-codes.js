// Read-only database/API/browser verification. No save or delete requests.
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Prisma} from '@prisma/client';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import {pathToFileURL} from 'node:url';
import {adminProgrammeCode} from '../server/adminProgrammeCodes.js';
const {db, fixtureKey} = await fixtureDatabase();
const dir='docs/admin-programme-codes-2026-11-22',base='http://127.0.0.1:5275';let browser;
async function fingerprint(){const h=createHash('sha256');for(const m of Prisma.dmmf.datamodel.models)h.update(JSON.stringify(await db[m.name[0].toLowerCase()+m.name.slice(1)].findMany({orderBy:{[m.fields.find(field => field.isId).name]:'asc'}})));return h.digest('hex');}
try{
 await fs.mkdir(dir,{recursive:true});const before=await fingerprint();const programmes=await db.degreeProgramme.findMany({include:{university:true},orderBy:{id:'asc'}});
 const admin=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}}),token=await fixtureSession(db,admin.id,fixtureKey);
 let apiChecks=0;async function get(search='',page=1){const r=await fetch(base+'/api/admin/programmes?limit=100&page='+page+'&search='+encodeURIComponent(search),{headers:{Authorization:'Bearer '+token}});assert.equal(r.status,200);apiChecks++;return r.json();}
 const all=[];let pages=1;for(let i=1;i<=pages;i++){const result=await get('',i);pages=result.pagination.pages;all.push(...result.data);}assert.equal(all.length,programmes.length);
 for(const r of all){const original=programmes.find(p=>p.id===r.id);assert.equal(r.programmeCode,original.programmeCode);assert.equal(r.officialCode,original.officialCode);assert.equal(r.displayOfficialCode,adminProgrammeCode(original,programmes).displayOfficialCode);assert.doesNotMatch(r.displayOfficialCode||'',/^CAT-/);}
 for(const code of ['PI005','AC110','UB6521001'])assert.ok((await get(code)).data.some(p=>p.displayOfficialCode===code),code);
 const missing=all.find(p=>!p.displayOfficialCode&&p.programmeCode.startsWith('CAT-')),mapped=all.find(p=>p.officialCodeOrigin==='REVIEWED_DUPLICATE_MAPPING');assert.ok(missing);
 assert.ok((await get(missing.programmeCode)).data.some(p=>p.id===missing.id));assert.ok((await get(missing.name)).data.some(p=>p.id===missing.id));
 if(mapped)assert.ok((await get(mapped.displayOfficialCode)).data.some(p=>p.id===mapped.id));
 const {chromium}=await import(pathToFileURL(process.env.EDUPATH_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(token=>sessionStorage.setItem('edupath-token',token),token);await page.route('**/api/**',route=>{assert.equal(route.request().method(),'GET');return route.continue();});
 await page.goto(base+'/admin/programmes');const search=page.getByPlaceholder('Search by programme name or code...');await search.waitFor();
 for(const [query,code] of [['PI005','PI005'],['AC110','AC110'],['UB6521001','UB6521001'],[missing.programmeCode,'—'],...(mapped?[[mapped.programmeCode,mapped.displayOfficialCode]]:[])]){
  await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/programmes'&&new URL(r.url()).searchParams.get('search')===query),search.fill(query)]);
  await page.waitForFunction(code=>document.querySelector('tbody tr td:nth-child(2)')?.textContent===code,code);
  assert.doesNotMatch(await page.locator('tbody').innerText(),/CAT-[a-f0-9]{10}/);
  for(const action of ['View','Edit']){await page.getByTitle(action,{exact:true}).first().click();const field=page.getByRole('dialog').getByLabel('Official Programme Code',{exact:true});assert.equal(await field.inputValue(),code==='—'?'':code);assert.equal(await field.getAttribute('readonly'),'');
   const technical=page.locator('.programme-technical-details');assert.equal(await technical.getAttribute('open'),null);await technical.locator('summary').click();const internal=page.getByLabel('Internal Catalogue Identifier',{exact:true});assert.equal(await internal.getAttribute('readonly'),'');assert.ok(await internal.inputValue());await page.getByTitle('Close',{exact:true}).click();}
 }
 for(const width of [1440,360]){await page.setViewportSize({width,height:1000});await search.fill('AC110');await page.waitForFunction(()=>document.querySelector('tbody tr td:nth-child(2)')?.textContent==='AC110');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:`${dir}/table-${width}.png`});}
 assert.deepEqual(errors,[]);await db.$disconnect();await db.$connect();const after=await fingerprint();assert.equal(after,before);
 const report={passed:true,programmesChecked:all.length,storedCodes:all.filter(p=>p.officialCodeOrigin==='STORED').length,mappedCodes:all.filter(p=>p.officialCodeOrigin==='REVIEWED_DUPLICATE_MAPPING').map(p=>({id:p.id,retainedId:p.officialCodeReferenceId,code:p.displayOfficialCode})),unassigned:all.filter(p=>!p.displayOfficialCode).length,apiChecks,browserSearches:5,viewAndEditChecked:true,errors,databaseUnchanged:true,before,after};await fs.writeFile(dir+'/tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();await db.$disconnect();}
