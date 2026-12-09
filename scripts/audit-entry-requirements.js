// Read-only coverage and persistence audit. No credentials or student fields printed.
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
const db=new PrismaClient();
try {
  const programmes=await db.degreeProgramme.findMany({include:{provider:true,offerings:{include:{requirements:true}}}});
  const fingerprint=createHash('sha256');const protectedCounts={};
  for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report']){
    const rows=await db[model].findMany({orderBy:{id:'asc'}});protectedCounts[model]=rows.length;fingerprint.update(JSON.stringify(rows));
  }
  const catalogue=programmes.filter(p=>p.catalogueKey),requirements=programmes.flatMap(p=>p.offerings.flatMap(o=>o.requirements));
  const byProvider=Object.fromEntries(['UiTM','UPSI','UTHM','UTM','KPM'].map(code=>{
    const ps=catalogue.filter(p=>p.provider?.code===code),rs=ps.flatMap(p=>p.offerings.flatMap(o=>o.requirements));
    return [code,{programmes:ps.length,withRequirements:ps.filter(p=>p.offerings.some(o=>o.requirements.length)).length,
      requirements:rs.length,verified:rs.filter(r=>r.verificationStatus==='VERIFIED').length,pending:rs.filter(r=>r.verificationStatus!=='VERIFIED').length}];
  }));
  console.log(JSON.stringify({auditedAt:new Date().toISOString(),allProgrammes:programmes.length,catalogueProgrammes:catalogue.length,
    offerings:programmes.reduce((n,p)=>n+p.offerings.length,0),requirements:requirements.length,
    verified:requirements.filter(r=>r.verificationStatus==='VERIFIED').length,
    explicitSessionVerified:requirements.filter(r=>r.verificationStatus==='VERIFIED'&&r.conditions.sessionBasis==='EXPLICIT_SESSION').length,
    undatedPolicyVerified:requirements.filter(r=>r.verificationStatus==='VERIFIED'&&r.conditions.sessionBasis==='UNDATED_OFFICIAL_POLICY').length,
    byProvider,protectedCounts,protectedFingerprint:fingerprint.digest('hex'),
    missing:catalogue.filter(p=>!p.offerings.some(o=>o.requirements.length)).map(p=>({id:p.id,provider:p.provider?.code,name:p.name,level:p.level,status:'REQUIREMENTS_NOT_YET_VERIFIED'}))},null,2));
}finally{await db.$disconnect();}
