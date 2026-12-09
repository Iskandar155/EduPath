import { z } from 'zod';
import { hash } from './catalogue.js';
import { requirementSchema } from './requirementSchema.js';
export const fail=(message,status=422)=>Object.assign(new Error(message),{status});
export const requirementVersion = r => r ? hash(JSON.parse(JSON.stringify(r))) : null;
export const requirementManifest=z.object({version:z.literal(1),records:z.array(z.object({
  offeringId:z.number().int().positive(),provider:z.enum(['UiTM','UPSI','UTHM','UTM','KPM']),
  programmeName:z.string().min(1),requirement:requirementSchema
}).strict()).min(1).max(1500)}).strict();
export async function validateRequirementTarget(db,row) {
  const offering=await db.programmeOffering.findUnique({where:{id:row.offeringId},include:{programme:{include:{provider:true}}}});
  if(!offering)throw fail('Offering not found.',404);
  const r=row.requirement,p=offering.programme;
  if(row.provider&&row.provider!==p.provider?.code || row.programmeName&&row.programmeName!==p.name)throw fail('Programme identity changed. Match the exact programme and provider again.',409);
  if(r.academicSession!==offering.academicSession)throw fail('Requirement and offering sessions must match. Create a separate offering for a new session.');
  if(r.conditions.programmeCode&&r.conditions.programmeCode!==p.officialCode)throw fail('Official programme code does not match.');
  const host=new URL(r.sourceUrl).hostname;
  const domain={UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',KPM:'moe.gov.my'}[p.provider?.code];
  if(![domain,'mohe.gov.my','mpm.edu.my','malaysia.gov.my'].filter(Boolean).some(d=>host===d||host.endsWith('.'+d)))throw fail('Requirement source belongs to a different provider.');
  return offering;
}
export async function saveRequirement(tx,offeringId,input,actor,{expectedVersion=null,confirmReplace=false}={}) {
  const r=requirementSchema.parse(input);
  const offering=await validateRequirementTarget(tx,{offeringId,requirement:r});
  const key={offeringId_qualificationRoute_scope:{offeringId,qualificationRoute:r.qualificationRoute,scope:r.scope}};
  const before=await tx.programmeEntryRequirement.findUnique({where:key});
  if(requirementVersion(before)!==expectedVersion)throw fail('Requirement changed. Reload and review its latest version.',409);
  if(before?.verificationStatus==='VERIFIED'&&!confirmReplace)throw fail('Explicit confirmation is required before replacing a verified requirement.',409);
  // Lock the offering via an optimistic revision update, so two editors cannot
  // silently overwrite one another even though the legacy model has no revision.
  const lock=await tx.programmeOffering.updateMany({where:{id:offeringId,updatedAt:offering.updatedAt},data:{updatedAt:new Date(Math.max(Date.now(),offering.updatedAt.getTime()+1))}});
  if(lock.count!==1)throw fail('Concurrent edit. Reload before saving.',409);
  const data={...r,verifiedAt:r.verifiedAt?new Date(r.verifiedAt):null};
  const after=before?await tx.programmeEntryRequirement.update({where:{id:before.id},data}):await tx.programmeEntryRequirement.create({data:{offeringId,...data}});
  await tx.programmeImportLog.create({data:{actor,mode:'REQUIREMENT_VERSION',manifestHash:hash(r),summary:{offeringId,requirementId:after.id,before:JSON.parse(JSON.stringify(before)),after:JSON.parse(JSON.stringify(after))}}});
  return {...after,version:requirementVersion(after)};
}
export async function previewRequirements(db,input) {
  const manifest=requirementManifest.parse(input),rows=[],seen=new Set();
  for(const row of manifest.records){
    await validateRequirementTarget(db,row);
    const r=row.requirement,key={offeringId:row.offeringId,qualificationRoute:r.qualificationRoute,scope:r.scope};
    const before=await db.programmeEntryRequirement.findUnique({where:{offeringId_qualificationRoute_scope:key}});
    const signature=JSON.stringify(key);
    const same=before&&hash(requirementSchema.parse({...Object.fromEntries(Object.keys(r).map(k=>[k,before[k]])),verifiedAt:before.verifiedAt?.toISOString()??null}))===hash(r);
    const action=seen.has(signature)?'DUPLICATE_IN_FILE':!before?'NEW':same?'MATCH':'REQUIRES_APPROVAL';seen.add(signature);
    rows.push({...row,action,expectedVersion:requirementVersion(before)});
  }
  const counts=Object.fromEntries(['NEW','MATCH','REQUIRES_APPROVAL','DUPLICATE_IN_FILE'].map(a=>[a,rows.filter(r=>r.action===a).length]));
  return {previewHash:hash(rows),counts,rows};
}
export async function importRequirements(db,input,previewHash,actor) {
  return db.$transaction(async tx=>{
    const preview=await previewRequirements(tx,input);
    if(preview.previewHash!==previewHash)throw fail('Preview is stale. Review the new dry-run before importing.',409);
    let inserted=0;
    for(const row of preview.rows.filter(r=>r.action==='NEW')) {await saveRequirement(tx,row.offeringId,row.requirement,actor);inserted++;}
    await tx.programmeImportLog.create({data:{actor,mode:'REQUIREMENT_IMPORT',manifestHash:previewHash,summary:{...preview.counts,inserted}}});
    return {inserted,skipped:preview.rows.length-inserted,counts:preview.counts};
  },{timeout:120000});
}
