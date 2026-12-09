// Read-only preparation across ALL four universities. Writes an immutable preview.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {previewRequirements} from '../server/requirements.js';
import {auditCatalogue} from './catalogue-audit-lib.js';
import {utmGroups,utmRules,upsiFpm,upsiFpmRoutes,ac110} from './coordinated-requirements-reviewed.js';
import {uitmCampusFields} from './uitm-campus-fields.js';
const db=new PrismaClient(),at=new Date().toISOString(),dir='docs/coordinated-catalogue';
const json=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const norm=n=>String(n||'').toLowerCase().replace(/^ijazah\s+/,'').replace(/&/g,'dan').replace(/[^a-z0-9]/g,'');
const facts=[],identities=[],requirements=[],campusOfferings=[],held=[],sources=[];
async function source(file,url,title,sha256){assert.equal(digest(await fs.readFile(file)),sha256,'Source changed: '+file);const s={file,url,title,sha256,checkedAt:at};if(!sources.some(v=>v.file===file))sources.push(s);return s;}
function evidence(o,s,pages,text){return {sourceUrl:s.url,sourceTitle:s.title,sourceHash:s.sha256,verifiedAt:at,academicSession:o.academicSession,sessionBasis:s.explicit?'EXPLICIT_SESSION':'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence:`Pages/section: ${pages}. ${text} ${s.explicit?'Source explicitly identifies 2026/2027.':'Undated educational reference; not a current intake claim.'}`};}
function fact(o,values,s,pages,text){const c=publicCourse(o).facts,missing=Object.fromEntries(Object.entries(values).filter(([k])=>!c[k]));if(!Object.keys(missing).length)return;const r={offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,facts:missing,provenance:evidence(o,s,pages,text)};detailsManifestSchema.parse({version:1,records:[r]});facts.push({...r,expectedOfferingVersion:hash(o)});}
function req(o,route,scope,rules,s,pages,code){requirements.push({offeringId:o.id,provider:o.programme.provider.code,programmeName:o.programme.name,requirement:{qualificationRoute:route,scope,verificationStatus:'VERIFIED',sourceUrl:s.url,academicSession:o.academicSession,verifiedAt:at,conditions:{officialText:`${o.programme.name} — ${route}: reviewed source conditions are represented below. Refer to the linked official document for complete admissions guidance.`,sourceTitle:s.title,sourceHash:s.sha256,sourcePages:String(pages),programmeCode:code||null,sessionBasis:s.explicit?'EXPLICIT_SESSION':'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL',rules,additional:['Educational reference. General requirements, all accepted routes and current intake availability must be checked with the university.']}}});}
try{
 await fs.mkdir(dir,{recursive:true});
 const audit=await auditCatalogue(db);
 try{await fs.writeFile(dir+'/before.json',JSON.stringify(audit,null,2),{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;const saved=await json(dir+'/before.json');assert.deepEqual(audit.totals,saved.totals);assert.deepEqual(audit.protectedState,saved.protectedState);assert.deepEqual(audit.programmes.map(p=>[p.id,p.version]),saved.programmes.map(p=>[p.id,p.version]),'Existing baseline changed');}
 const ps=await db.degreeProgramme.findMany({include:{provider:true,university:true},orderBy:{id:'asc'}}),os=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
 const utm=await source('tmp/pdfs/utm-requirements.pdf','https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf','UTM local undergraduate requirements 2026/2027','ceb56062f2fefa4200153e107e656cacf6af5601f86b8d2e701f1e527d086fc4');utm.explicit=true;
 const ui=await json('tmp/coordinated-catalogue/utm-duration-index.json');
 for(const code of new Set(ui.map(r=>r.code))){const rows=ui.filter(r=>r.code===code),values=[...new Set(rows.map(r=>r.semesters))];
  if(values.length!==1||code==='UT6214001'){held.push({provider:'UTM',officialCode:code,field:'duration',reason:'Printed code conflict: industrial design pages 139/140 (8 semesters) and AI pages 141–143 (6). No code-only import.',programmeIds:ps.filter(p=>['UT6214001','UT6481007'].includes(p.officialCode)).map(p=>p.id)});continue;}
  for(const o of os.filter(o=>o.programme.provider?.code==='UTM'&&o.programme.officialCode===code&&o.academicSession==='2026/2027'&&o.studyMode==='Full-time'))fact(o,{duration:values[0]+' semesters'},utm,rows.map(r=>r.page).join(', '),'Reviewed official code and identity column; full-time Perdana offering only. No conversion to years.');
 }
 for(const group of utmGroups)for(const code of group.codes){const matches=os.filter(o=>o.programme.provider?.code==='UTM'&&o.programme.officialCode===code&&o.academicSession==='2026/2027'&&o.studyMode==='Full-time');assert.equal(matches.length,1,code);for(const route of ['STPM','MATRICULATION','FOUNDATION'])req(matches[0],route,'PROGRAMME_SPECIFIC',utmRules(group.kind,route),utm,group.page,code);}
 const si=(await json('docs/course-completion/sources.json')).sources,upi=await json('tmp/coordinated-catalogue/upsi-duration-index.json');
 // Punctuation/case/initial 'Ijazah' only; never strip award, education or specialisation words.
 for(const code of new Set(upi.map(r=>r.code))){const rows=upi.filter(r=>r.code===code),r=rows[0];assert.equal(new Set(rows.map(r=>r.semesters)).size,1);const candidates=ps.filter(p=>p.provider?.code==='UPSI'&&[p.name,p.nameBm,p.nameEn].some(n=>n&&norm(n)===norm(r.name)));
  if(candidates.length!==1){held.push({provider:'UPSI',officialCode:code,officialName:r.name,field:'identity/duration',reason:'No unique exact award-name match; do not merge renamed/similar awards.',candidateProgrammeIds:candidates.map(p=>p.id),sourceUrl:si.find(s=>s.key==='upsi-'+r.faculty)?.url});continue;}
  const p=candidates[0],ss=si.find(s=>s.key==='upsi-'+r.faculty),s=await source(r.file,ss.url,'UPSI '+r.faculty+' official programme admission table',r.sha256);
  if(p.officialCode&&p.officialCode!==code){held.push({programmeId:p.id,field:'officialCode',reason:'Existing code differs; retained.'});continue;}
  if(!p.officialCode){assert.equal(ps.filter(v=>v.providerId===p.providerId&&v.officialCode===code).length,0);identities.push({programmeId:p.id,provider:'UPSI',programmeName:p.name,officialCode:code,expectedVersion:hash(p),evidence:{url:s.url,sourceHash:s.sha256,page:r.page,localCode:r.localCode,officialName:r.name,verifiedAt:at,method:'Exact normalised award name; no semantic fuzzy match'}});}
  for(const o of os.filter(o=>o.programmeId===p.id&&o.academicSession===null))fact(o,{duration:r.semesters+' semesters'},s,r.page,'Exact official award identity; semesters retained without conversion.');
 }
 const fpmIndex=si.find(s=>s.key==='upsi-FPM'),fpm=await source(fpmIndex.file,fpmIndex.url,'UPSI FPM official entry requirements',fpmIndex.sha256);
 for(const r of upsiFpm){const p=ps.find(p=>p.id===r.id);assert.equal(p.provider.code,'UPSI');const matched=identities.find(v=>v.programmeId===p.id)?.officialCode||p.officialCode;
  // Early Childhood wording adds 'Pendidikan' in the faculty table; no guessed code update.
  if(matched!==r.code&&r.id!==271)throw new Error('FPM identity mismatch '+r.id);
  const matches=os.filter(o=>o.programmeId===r.id&&o.academicSession===null);assert.equal(matches.length,1);
  if(r.id===271){assert.match(p.catalogueMetadata.sourceIdentity,/fpm\.upsi\.edu\.my/);fact(matches[0],{duration:'8 semesters'},fpm,3,'Reviewed early childhood education award and existing FPM programme URL. No automatic code assignment across name variation.');}
  for(const [route,rules] of Object.entries(upsiFpmRoutes(r)))req(matches[0],route,'PROGRAMME_SPECIFIC',rules,fpm,r.page,matched||null);
 }
 const uthm=await source('tmp/coordinated-catalogue/uthm-campus-directory.html','https://ppa.uthm.edu.my/index.php/kemasukan/warganegara/senarai-dan-syarat-program','UTHM official programme directory by campus','7e82d1cc0e9b0493d7c25b228da63883878bdc5aec2f143e6b86aabe9ee198ff');
 const $=load(await fs.readFile(uthm.file,'utf8')),directory=[];let campus=null;
 for(const el of $('p,li').toArray()){const t=$(el).text().replace(/\s+/g,' ').trim();if(t==='KAMPUS INDUK PARIT RAJA')campus='UTHM Main Campus Parit Raja';if(t==='KAMPUS CAWANGAN PAGOH')campus='UTHM Pagoh Campus';if(campus&&(el.tagName==='li'&&!$(el).find('li').length||el.tagName==='p'&&t.startsWith('Sarjana Muda Kejuruteraan Mekanikal dengan KepujianBachelor'))){const names=t.replace(/Sarjana MudaBachelor Degree.*$/,'').split(/(?=Bachelor\s|Diploma Of\s)/i).map(t=>t.trim());if(names.length===2)directory.push({campus,names});}}
 assert.ok(directory.length>=50,'Unexpected directory structure');
 for(const o of os.filter(o=>o.programme.provider?.code==='UTHM'&&!publicCourse(o).facts.campus&&o.programme.status==='ACTIVE')){const matches=directory.filter(r=>r.names.some(n=>[o.programme.name,o.programme.nameBm,o.programme.nameEn].some(v=>v&&norm(v)===norm(n))));if(matches.length===1)fact(o,{campus:matches[0].campus},uthm,matches[0].campus,'Exact bilingual award name within an explicit campus section: '+matches[0].names.join(' / '));else held.push({programmeId:o.programmeId,offeringId:o.id,field:'campus',reason:'Campus directory has no unique exact award identity; no main-campus default.'});}
 const regional=(await json('docs/course-completion/uitm-campus-sources.json')).sources;
 function addCampus(p,campus,s,duration,studyMode){assert.ok(typeof campus==='string'&&campus.trim(),'A new campus reference requires an explicit campus');if(os.some(o=>o.programmeId===p.id&&publicCourse(o).facts.campus===campus)||campusOfferings.some(o=>o.programmeId===p.id&&o.campus===campus))return;
  assert.ok(p.catalogueKey);campusOfferings.push({programmeId:p.id,provider:'UiTM',programmeName:p.name,expectedProgrammeVersion:hash(p),identityKey:hash([p.catalogueKey,campus,studyMode,null,null,null]),campus,studyMode,academicSession:null,intake:null,managingUnit:null,source:s,duration,evidence:'Explicit programme-specific campus reference. Unknown intake remains unknown; same programme ID, no duplicate award. Requirements are not automatically copied from another campus or session.'});}
 const allowed=['AC110','AS124','BA114','BA132','CS110','CS264','CS267','CS270','EE111','EE112','HM110','HM111','HM112','HM115'];
 for(const code of allowed){const r=regional.find(r=>r.code===code),p=ps.find(p=>p.provider?.code==='UiTM'&&p.officialCode===code);assert.ok(r&&p);const s=await source(r.file,r.url,'UiTM Terengganu '+r.label,r.sha256),bm=uitmCampusFields(await fs.readFile(r.file,'utf8'));addCampus(p,r.fields.campus||bm.campus,s,r.fields.duration||bm.duration,'Full-time');}
 const ac=await source('tmp/coordinated-catalogue/uitm-ac110.html','https://accountancy.uitm.edu.my/index.php/en/programme/diploma/33-ac110-diploma-in-accountancy','UiTM AC110 Diploma in Accountancy','3b96cea6ba815958ab3a2d240c7384f490a6fdf55dae60d2e157c7f147b26032');
 const ap=ps.find(p=>p.provider?.code==='UiTM'&&p.officialCode==='AC110');
 for(const c of ['Sg. Petani, Kedah','Machang, Kelantan','Segamat, Johor','Tapah, Perak','Kota Samarahan, Sarawak','Jengka, Pahang','Alor Gajah, Melaka','Kota Kinabalu, Sabah'])addCampus(ap,'UiTM '+c,ac,null,null);
 for(const o of os.filter(o=>o.programmeId===ap.id)){req(o,'SPM','GENERAL',ac110.general,ac,'Entry Requirements','AC110');req(o,'SPM','PROGRAMME_SPECIFIC',ac110.specific,ac,'Entry Requirements','AC110');req(o,'OTHER','PROGRAMME_SPECIFIC',ac110.other,ac,'Entry Requirements','AC110');}
 // Read-only simulation of the code additions that occur before requirements
 // within the apply transaction. The actual database is not changed by preview.
 const simulated={programmeEntryRequirement:db.programmeEntryRequirement,programmeOffering:{findUnique:async args=>{const o=await db.programmeOffering.findUnique(args);const planned=identities.find(r=>r.programmeId===o?.programmeId);return planned?{...o,programme:{...o.programme,officialCode:planned.officialCode}}:o;}}};
 const rp=await previewRequirements(simulated,{version:1,records:requirements});
 const preview={generatedAt:at,scope:'Coordinated four-university fill-only import; all programmes audited, official source identity required. No old data deleted/overwritten, no schema or approval updates.',baseline:audit.totals,protectedState:audit.protectedState,facts,identities,campusOfferings,requirements:rp.rows.filter(r=>r.action==='NEW').map(({offeringId,provider,programmeName,requirement})=>({offeringId,provider,programmeName,requirement})),held:[...held,...rp.rows.filter(r=>r.action!=='NEW').map(r=>({offeringId:r.offeringId,route:r.requirement.qualificationRoute,scope:r.requirement.scope,reason:'Existing requirement retained: '+r.action}))],sources,deletions:[],newProgrammes:[]};
 preview.manifestHash=hash(preview);await fs.writeFile(dir+'/dry-run-final.json',JSON.stringify(preview,null,2),{flag:'wx'});
 console.log(JSON.stringify({manifestHash:preview.manifestHash,baseline:audit.totals,facts:facts.length,identities:identities.length,newCampusOfferings:campusOfferings.length,requirements:preview.requirements.length,held:held.length,byUniversity:Object.fromEntries(['UiTM','UPSI','UTHM','UTM'].map(u=>[u,{facts:facts.filter(r=>r.provider===u).length,codes:identities.filter(r=>r.provider===u).length,campuses:campusOfferings.filter(r=>r.provider===u).length,requirements:preview.requirements.filter(r=>r.provider===u).length}]))},null,2));
}finally{await db.$disconnect();}
