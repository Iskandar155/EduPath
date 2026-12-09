// Aggregate-only public audit; protected data is hashed, never exported.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {offeringInclude} from '../server/catalogue.js';
import {approvalState,approvalValidation} from '../server/catalogueApproval.js';
const db=new PrismaClient();
try {
 const all=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
 const providers=['UiTM','UPSI','UTHM','UTM'],rows=all.filter(o=>providers.includes(o.programme.provider?.code));
 const baseline={UiTM:217,UPSI:63,UTHM:64,UTM:72};
 const byProvider=Object.fromEntries(providers.map(provider=>{
  const os=rows.filter(o=>o.programme.provider.code===provider),ps=[...new Map(os.map(o=>[o.programmeId,o.programme])).values()];
  return [provider,{programmes:ps.length,newProgrammesThisTask:ps.length-baseline[provider],offerings:os.length,
   levels:Object.fromEntries(['FOUNDATION','DIPLOMA','BACHELOR_DEGREE'].map(l=>[l,ps.filter(p=>p.level===l).length])),
   verifiedIdentities:ps.filter(p=>p.verificationStatus==='VERIFIED').length,verifiedSessionOfferings:os.filter(o=>o.verificationStatus==='VERIFIED').length,
   approvedOfferings:os.filter(o=>approvalState(o)==='APPROVED').length,approvedProgrammes:new Set(os.filter(o=>approvalState(o)==='APPROVED').map(o=>o.programmeId)).size,
   pendingReviewOfferings:os.filter(o=>approvalState(o)!=='APPROVED').length,
   incompleteProgrammes:new Set(os.filter(o=>approvalValidation(o).missing.length).map(o=>o.programmeId)).size,
   verifiedRequirementRows:os.reduce((n,o)=>n+o.requirements.filter(r=>r.verificationStatus==='VERIFIED').length,0),
   withoutVerifiedRequirements:os.filter(o=>!o.requirements.some(r=>r.verificationStatus==='VERIFIED')).length,
   missingSource:os.filter(o=>!o.source?.url).length}];
 }));
 const duplicates=[];for(const provider of providers){const ps=[...new Map(rows.filter(o=>o.programme.provider.code===provider).map(o=>[o.programmeId,o.programme])).values()];
  const groups=Object.groupBy(ps.filter(p=>p.officialCode),p=>p.officialCode.toUpperCase()+'|'+p.level);for(const [code,ps] of Object.entries(groups))if(ps.length>1)duplicates.push({provider,code,ids:ps.map(p=>p.id)});}
 const digest=createHash('sha256'),protectedCounts={};for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','recommendation','favorite','report']){
  const records=await db[model].findMany({orderBy:{id:'asc'}});protectedCounts[model]=records.length;digest.update(JSON.stringify(records));}
 const protectedFingerprint=digest.digest('hex'),before=JSON.parse(await fs.readFile('docs/entry-requirements-coverage.json','utf8'));
 const report={auditedAt:new Date().toISOString(),completenessVerified:false,databaseWrites:0,byProvider,
  baselineNote:'newProgrammesThisTask/newProgrammes are cumulative additions since the original 416-university-programme catalogue, not just the latest continuation.',
  totals:{programmes:Object.values(byProvider).reduce((n,p)=>n+p.programmes,0),newProgrammes:Object.values(byProvider).reduce((n,p)=>n+p.newProgrammesThisTask,0),offerings:rows.length,
    approvedProgrammes:new Set(rows.filter(o=>approvalState(o)==='APPROVED').map(o=>o.programmeId)).size,
    approvedOfferings:rows.filter(o=>approvalState(o)==='APPROVED').length,
    pendingReviewOfferings:rows.filter(o=>approvalState(o)!=='APPROVED').length,
    unverifiedIdentities:Object.values(byProvider).reduce((n,p)=>n+p.programmes-p.verifiedIdentities,0),
    levels:Object.fromEntries(['FOUNDATION','DIPLOMA','BACHELOR_DEGREE'].map(l=>[l,Object.values(byProvider).reduce((n,p)=>n+p.levels[l],0)])),
    unverifiedSessionOfferings:rows.filter(o=>o.verificationStatus!=='VERIFIED').length},
  duplicateOfficialCodes:duplicates,protectedCounts,protectedFingerprint,protectedUnchanged:protectedFingerprint===before.protectedFingerprint,
  missing:rows.map(o=>({offeringId:o.id,programmeId:o.programmeId,provider:o.programme.provider.code,name:o.programme.name,approval:approvalState(o),...approvalValidation(o)})),
  remaining:['Approval counts above reflect actual persisted fingerprints; reviewed approvals have been applied for UiTM, UTM and the current UTHM batch. Pending records are not silently approved.',
    'UTHM: 61 official codes/faculties enriched with approval. Campus enrichment was not applied. BIK award-name conflict remains unresolved.',
    'UTMSPACE: two part-time award names differ from the stored current award and are withheld; see utm-offerings-expansion-preview.json.',
    'UPSI: 14 diploma requirements reviewed; bachelor prerequisites, explicit intake and campus verification remain incomplete.',
    'UiTM: all 254 e-Syarat document links were followed; every Google Drive destination returned HTTP 401 to the research client. See uitm-source-link-audit.json. No access restriction was bypassed; current prerequisites require accessible official copies.',
    'UTHM: current Semester II poster reconciled 22 rows, 21 session offerings imported/approved and one BIK identity held. 112 prerequisite pages indexed but not all visually checked/mapped.',
    'UTM: new part-time/IDP/diploma offerings lack independently verified academic sessions and route-specific prerequisites.',
    'All faculties/campus/modes coverage has not been established. No claim of 100% completeness.',
    'Laragon/laptop restart and new approval UI browser interaction not yet tested.']};
 await fs.writeFile('docs/catalogue-completeness-audit.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,missing:undefined},null,2));
}finally{await db.$disconnect();}
