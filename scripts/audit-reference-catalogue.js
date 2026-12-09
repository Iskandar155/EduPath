import 'dotenv/config';
import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import jwt from 'jsonwebtoken';
import fs from 'node:fs/promises';
import {offeringInclude,hash} from '../server/catalogue.js';
import {isReferenceVisible,referenceProgrammeWhere,legacyReference} from '../server/catalogueVisibility.js';
const db=new PrismaClient();
try{
  const student=await db.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'},select:{id:true}});assert.ok(student);
  const token=jwt.sign({sub:student.id},process.env.JWT_SECRET,{expiresIn:'5m'});
  const get=async route=>{const response=await fetch('http://edupath.test:8080/api'+route,{headers:{Authorization:'Bearer '+token}});assert.equal(response.status,200);return response.json();};
  const all=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
  const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,offerings:{none:{}}},include:{provider:true,university:true},orderBy:{id:'asc'}});
  all.push(...legacy.map(legacyReference));const summary={},rows=[];
  for(const code of ['UiTM','UPSI','UTHM','UTM']){
    const expected=all.filter(o=>isReferenceVisible(o)&&o.programme.university?.universityCode===code);
    const first=await get('/courses?provider='+code),courses=[...first.courses];
    for(let page=2;page<=first.pages;page++)courses.push(...(await get(`/courses?provider=${code}&page=${page}`)).courses);
    assert.deepEqual(courses.map(c=>String(c.id)).sort(),expected.map(o=>String(o.id)).sort());
    for(const c of courses){const o=expected.find(o=>o.id===c.id);assert.deepEqual(c.requirements.map(r=>r.id).sort(),o.requirements.map(r=>r.id).sort());rows.push({university:code,programmeId:c.programmeId,referenceId:c.id,name:c.programme.name,code:c.programme.officialCode,campus:c.facts.campus,duration:c.facts.duration,requirementIds:c.requirements.map(r=>r.id),routes:[...new Set(c.requirements.map(r=>r.qualificationRoute))]});}
    summary[code]={programmes:new Set(courses.map(c=>c.programmeId)).size,references:courses.length,pendingOfferingsVisible:expected.filter(o=>o.verificationStatus==='PENDING_VERIFICATION').length};
  }
  const target=rows.find(r=>r.code==='UB6345004');assert.equal(target.requirementIds.length,4);
  const protectedCounts={};for(const key of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report'])protectedCounts[key]=await db[key].count();
  const requirements=await db.programmeEntryRequirement.findMany({orderBy:{id:'asc'}});
  const report={checkedAt:new Date().toISOString(),source:'Live Nginx -> Express -> Prisma -> MySQL; GET only',summary,target,protectedCounts,requirementCount:requirements.length,requirementsFingerprint:hash(requirements),databaseWrites:0,rows};
  await fs.writeFile('docs/educational-reference-audit.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,rows:undefined},null,2));
}finally{await db.$disconnect();}
