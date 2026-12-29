// All-status MySQL -> Prisma -> running API -> actual shared React renderer audit.
// Read-only, includes programmes with no offerings. No user fields/tokens exported.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {fixtureDatabase, fixtureSession} from '../tests/fixtures/isolatedSession.mjs';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { offeringInclude, hash } from '../server/catalogue.js';
import { publicCourse } from '../server/courseDetails.js';
import { isApproved, approvalState } from '../server/catalogueApproval.js';
const {db, fixtureKey} = await fixtureDatabase();
const  providers=['UiTM','UPSI','UTHM','UTM'];let vite;
const tag=process.argv.find(a=>a.startsWith('--tag='))?.slice(6)||'current';
if(!/^[a-z0-9-]+$/.test(tag))throw Error('Invalid report tag');
try {
  const programmes=await db.degreeProgramme.findMany({where:{OR:[{provider:{code:{in:providers}}},{university:{universityCode:{in:providers}}}]},include:{provider:true,university:true},orderBy:{id:'asc'}});
  const offerings=await db.programmeOffering.findMany({where:{programmeId:{in:programmes.map(p=>p.id)}},include:offeringInclude,orderBy:{id:'asc'}});
  const user=await db.user.findFirst({where:{role:'ADMIN',status:'ACTIVE'},select:{id:true}});if(!user)throw Error('Read-only live audit needs existing active admin');
  const token=await fixtureSession(db,user.id,fixtureKey);
  vite=await createServer({server:{middlewareMode:true},appType:'custom'});
  const View=(await vite.ssrLoadModule('/src/StudentProgrammeView.jsx')).default;
  const rows=[],counts={apiChecked:0,apiMismatches:0,relationshipErrors:0,rendered:0};
  for(const p of programmes) {
    const os=offerings.filter(o=>o.programmeId===p.id);
    if(!os.length)rows.push({university:p.provider?.code||p.university?.universityCode,programmeId:p.id,programmeName:p.name,officialCode:p.officialCode,offeringId:null,level:p.level,programmeStatus:p.status,campusStatus:'NO_OFFERING',durationStatus:'NO_OFFERING',requirementsStatus:'NO_OFFERING',approvalStatus:'NOT_APPLICABLE',verificationStatus:p.verificationStatus,missingFields:['campus','duration','requirements'],officialSource:null,reason:'Legacy programme requires reliable identity reconciliation before attaching offerings.'});
    for(const o of os) {
      const c=publicCourse(o), saved=p.catalogueMetadata?.offeringDetails?.[o.identityKey]||{};
      const response=await fetch(`http://127.0.0.1:4105/api/admin/course-details/${o.id}`,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw Error('Live admin API audit failed: '+response.status);
      const live=await response.json();counts.apiChecked++;
      const ordered=rs=>[...rs].sort((a,b)=>a.id-b.id);
      const apiMatches=hash(live.currentFacts)===hash(c.facts)&&hash(ordered(live.offering.requirements))===hash(JSON.parse(JSON.stringify(ordered(o.requirements))))&&live.offering.programmeId===p.id;
      if(!apiMatches)counts.apiMismatches++;
      const relationshipsValid=o.programmeId===p.id&&o.requirements.every(r=>r.offeringId===o.id)&&p.provider?.code===p.university?.universityCode;
      if(!relationshipsValid)counts.relationshipErrors++;
      const $=load(renderToStaticMarkup(React.createElement(View,{course:c,t:(bm,en)=>en})));counts.rendered++;
      const rendered={name:$('h3').text(),campus:$('[data-programme-field=campus] dd').text(),duration:$('[data-programme-field=duration] dd').text(),requirementGroups:$('.student-programme-condition').length};
      const campusStatus=c.facts.campus?'PRESENT_AND_RENDERED':(saved.campus?'FILTERED_UNVERIFIED':'MISSING_MYSQL');
      const durationStatus=rendered.duration!=='Not available'?'PRESENT_AND_RENDERED':c.facts.duration?(c.provenance.duration?.status==='VERIFIED'?'REACT_FORMAT_FILTER':'UNVERIFIED_VALUE'):saved.duration?'FILTERED_UNVERIFIED':'MISSING_MYSQL';
      const requirementsStatus=c.requirements.length?'PRESENT_AND_RENDERED':o.requirements.length?'FILTERED_UNVERIFIED':'MISSING_MYSQL';
      const missingFields=[];if(!c.facts.campus)missingFields.push('campus');if(rendered.duration==='Not available')missingFields.push('duration');if(!c.requirements.length)missingFields.push('requirements');
      const visible=p.status==='ACTIVE'&&p.verificationStatus==='VERIFIED'&&o.verificationStatus!=='INACTIVE'&&(isApproved(o)||c.requirements.length>0);
      rows.push({university:p.provider?.code,programmeId:p.id,programmeName:p.name,officialCode:p.officialCode,offeringId:o.id,level:p.level,programmeStatus:p.status,academicSession:o.academicSession,
        campusStatus,durationStatus,requirementsStatus,approvalStatus:approvalState(o),verificationStatus:o.verificationStatus,missingFields,
        officialSource:o.source.url,fieldSources:Object.fromEntries(Object.entries(c.provenance).map(([k,v])=>[k,{url:v.sourceUrl,verifiedAt:v.verifiedAt,sessionBasis:v.sessionBasis}])),
        raw:{campus:o.campus,duration:p.duration,metadataCampus:saved.campus??null,metadataDuration:saved.duration??null,requirementIds:o.requirements.map(r=>r.id)},
        api:{offeringId:c.id,programmeId:c.programmeId,campus:c.facts.campus,duration:c.facts.duration,verifiedRequirementIds:c.requirements.map(r=>r.id)},rendered,
        apiMatches,relationshipsValid,visiblePlanning:Boolean(visible),sourceReviewComplete:false,
        requirements:o.requirements.map(r=>({id:r.id,route:r.qualificationRoute,scope:r.scope,status:r.verificationStatus,sourceUrl:r.sourceUrl,verifiedAt:r.verifiedAt,completeness:r.conditions?.completeness}))});
    }
  }
  const byUniversity=Object.fromEntries(providers.map(code=>{const ps=programmes.filter(p=>(p.provider?.code||p.university?.universityCode)===code),rs=rows.filter(r=>r.university===code);return [code,{programmes:ps.length,offerings:rs.filter(r=>r.offeringId).length,missingCampus:rs.filter(r=>r.missingFields.includes('campus')).length,missingDuration:rs.filter(r=>r.missingFields.includes('duration')).length,missingRequirements:rs.filter(r=>r.missingFields.includes('requirements')).length,programmesWithUnresolvedFields:new Set(rs.filter(r=>r.missingFields.length).map(r=>r.programmeId)).size}];}));
  const target=new URL(process.env.DATABASE_URL), protectedRows={};for(const key of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report'])protectedRows[key]=await db[key].findMany({orderBy:{id:'asc'}});
  const report={auditedAt:new Date().toISOString(),tag,readOnly:true,allStatuses:true,databaseTarget:{provider:target.protocol,host:target.hostname,port:target.port||'3306',database:target.pathname.slice(1)},totals:{programmes:programmes.length,offerings:offerings.length,...counts},byUniversity,protectedFingerprint:hash(protectedRows),
    schemaNotes:['Campus is ProgrammeOffering.campus plus exact identityKey field provenance in programme JSON; there is no Campus table.','Requirements belong to offerings; qualificationRoute is a constrained string, not a missing relationship table.','CLI schema and server both load DATABASE_URL; every live admin course response is compared with the CLI Prisma read.'],rows};
  await fs.writeFile(`docs/programme-data-flow-${tag}.json`,JSON.stringify(report,null,2));
  console.log(JSON.stringify({totals:report.totals,byUniversity,example:rows.find(r=>r.officialCode==='PI005')},null,2));
  if(counts.apiMismatches||counts.relationshipErrors)process.exitCode=1;
} finally {await vite?.close();await db.$disconnect();}
