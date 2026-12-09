// Read-only coverage audit; no student fields or credentials are printed.
import 'dotenv/config';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {offeringInclude} from '../server/catalogue.js';
import {publicCourse,storedFacts,previewCourseDetails} from '../server/courseDetails.js';
import fs from 'node:fs/promises';
const db=new PrismaClient();
try {
  const offerings=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
  const rows=offerings.map(o=>{
    const c=publicCourse(o),p=c.programme;
    const missing=[...['officialCode','faculty'].filter(k=>!p[k]),...['description','campus','studyMode','duration','creditUnits','applicationChannel','applicationUrl'].filter(k=>!c.facts[k])];
    if(!c.requirements.length)missing.push('verifiedRequirements');
    if(!c.requirements.length||c.requirements.some(r=>r.conditions?.completeness!=='COMPLETE'))missing.push('completeAdmissionCoverage');
    return {offeringId:o.id,programmeId:p.id,provider:p.provider?.code,name:p.name,missing,
      enriched:Object.keys(storedFacts(o)).length>0,verifiedRequirements:c.requirements.length};
  });
  const byProvider=Object.fromEntries(['UiTM','UPSI','UTHM','UTM','KPM'].map(code=>{
    const rs=rows.filter(r=>r.provider===code);
    return [code,{programmes:new Set(rs.map(r=>r.programmeId)).size,offerings:rs.length,enrichedOfferings:rs.filter(r=>r.enriched).length,
      verifiedRequirementRecords:rs.reduce((n,r)=>n+r.verifiedRequirements,0),programmesWithVerifiedRequirements:new Set(rs.filter(r=>r.verifiedRequirements).map(r=>r.programmeId)).size,
      incompleteProgrammes:new Set(rs.filter(r=>r.missing.length).map(r=>r.programmeId)).size}];
  }));
  const fingerprint=createHash('sha256'),protectedCounts={};
  for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report']){
    const records=await db[model].findMany({orderBy:{id:'asc'}});protectedCounts[model]=records.length;fingerprint.update(JSON.stringify(records));
  }
  const protectedFingerprint=fingerprint.digest('hex'),baseline=JSON.parse(await fs.readFile('docs/entry-requirements-coverage.json','utf8'));
  const repeat=await previewCourseDetails(db,JSON.parse(await fs.readFile('prisma/data/course-details-reviewed.json','utf8')));
  const uitmRepeat=await previewCourseDetails(db,JSON.parse(await fs.readFile('prisma/data/uitm-course-details-pending.json','utf8')));
  console.log(JSON.stringify({auditedAt:new Date().toISOString(),databaseWrites:0,byProvider,repeatImport:repeat.counts,
    uitmRepeatImport:uitmRepeat.counts,protectedCounts,protectedFingerprint,protectedUnchanged:protectedFingerprint===baseline.protectedFingerprint,
    missing:process.argv.includes('--summary')?undefined:rows},null,2));
} finally {await db.$disconnect();}
