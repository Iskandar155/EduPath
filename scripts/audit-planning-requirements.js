// Read-only, exhaustive local requirement coverage. No student data in output.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { offeringInclude, hash } from '../server/catalogue.js';
import { isApproved, approvalState } from '../server/catalogueApproval.js';
const db=new PrismaClient(), providers=['UiTM','UPSI','UTHM','UTM'];
try {
  const ps=await db.degreeProgramme.findMany({where:{OR:[{provider:{code:{in:providers}}},{university:{universityCode:{in:providers}}}]},include:{provider:true,university:true},orderBy:{id:'asc'}});
  const os=await db.programmeOffering.findMany({where:{programmeId:{in:ps.map(p=>p.id)}},include:offeringInclude,orderBy:{id:'asc'}});
  const programmes=ps.map(p=>{
    const offerings=os.filter(o=>o.programmeId===p.id).map(o=>{
      const verified=o.requirements.filter(r=>r.verificationStatus==='VERIFIED');
      const visible=p.status==='ACTIVE'&&p.verificationStatus==='VERIFIED'&&p.catalogueKey&&o.verificationStatus!=='INACTIVE'&&p.university?.status==='ACTIVE';
      const issues=[];
      if(!verified.length)issues.push(o.requirements.length?'Only unverified/pending/outdated requirement rows exist.':'No requirement rows exist in MySQL.');
      if(verified.some(r=>r.conditions?.completeness!=='COMPLETE'))issues.push('Verified evidence is partial; do not infer complete admission coverage or unrecorded accepted routes.');
      for(const route of new Set(verified.map(r=>r.qualificationRoute))) {
        for(const scope of ['GENERAL','PROGRAMME_SPECIFIC'])if(!verified.some(r=>r.qualificationRoute===route&&r.scope===scope))issues.push(`${route}: no separately verified ${scope} record; consult the programme-specific source.`);
      }
      return {offeringId:o.id,academicSession:o.academicSession,approval:approvalState(o),visiblePublished:Boolean(visible&&isApproved(o)),visiblePlanning:Boolean(visible&&(isApproved(o)||verified.length)),
        verifiedRows:verified.map(r=>({id:r.id,route:r.qualificationRoute,scope:r.scope,source:r.sourceUrl,verifiedAt:r.verifiedAt,sessionBasis:r.conditions?.sessionBasis,completeness:r.conditions?.completeness})),
        otherRows:o.requirements.filter(r=>r.verificationStatus!=='VERIFIED').map(r=>({id:r.id,status:r.verificationStatus,route:r.qualificationRoute})),
        sourceForFurtherReview:o.source?.url,issues};
    });
    return {programmeId:p.id,provider:p.provider?.code||p.university?.universityCode,officialCode:p.officialCode,name:p.name,level:p.level,status:p.status,
      issue:offerings.length?null:'Legacy programme has no source-linked offering; reconcile identity before attaching requirements.',
      officialReviewComplete:false,offerings};
  });
  const byUniversity=Object.fromEntries(providers.map(provider=>{
    const rows=programmes.filter(p=>p.provider===provider), offerings=rows.flatMap(p=>p.offerings), verified=offerings.flatMap(o=>o.verifiedRows);
    return [provider,{programmes:rows.length,offerings:offerings.length,programmesWithVerifiedRequirements:rows.filter(p=>p.offerings.some(o=>o.verifiedRows.length)).length,
      programmesWithoutVerifiedRequirements:rows.filter(p=>!p.offerings.some(o=>o.verifiedRows.length)).length,
      verifiedRequirementRows:verified.length,publishedOfferings:offerings.filter(o=>o.visiblePublished).length,
      planningOfferings:offerings.filter(o=>o.visiblePlanning).length,previouslyHiddenWithVerifiedRequirements:offerings.filter(o=>o.visiblePlanning&&!o.visiblePublished&&o.verifiedRows.length).length,
      allAdmissionRoutesProvenComplete:false}];
  }));
  const protectedRows={};for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report'])protectedRows[model]=await db[model].findMany({orderBy:{id:'asc'}});
  const before=JSON.parse(await fs.readFile('docs/all-university-records-audit.json','utf8'));
  const report={auditedAt:new Date().toISOString(),readOnly:true,byUniversity,protectedFingerprintUnchangedSincePriorAudit:before.protectedFingerprint===hash(protectedRows),
    notes:['No Form 3 or assessment gate exists in the read endpoints.','Planning access displays independently verified requirements without granting current-session approval.','OfficialReviewComplete=false means not all sources/routes have been manually verified, not that evidence does not exist.','No inference that a missing route is rejected by the university. Pending/outdated thresholds are not displayed as verified.'],programmes};
  await fs.writeFile('docs/planning-requirements-audit.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({byUniversity,protectedFingerprintUnchangedSincePriorAudit:report.protectedFingerprintUnchangedSincePriorAudit},null,2));
} finally {await db.$disconnect();}
