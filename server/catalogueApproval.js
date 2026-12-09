// Display approval is independent of programme identity and admission eligibility.
// Reuse existing JSON metadata: no schema migration and no historical rows changed.
import { z } from 'zod';
import { hash, officialUrl, offeringInclude } from './catalogue.js';
const fail = (message, status = 422) => Object.assign(new Error(message), { status });
export const approvalSelection = z.object({ ids: z.array(z.number().int().positive()).min(1).max(500) }).strict();
export function approvalFingerprint(o) {
  const p = o.programme;
  // Exclude approval itself and timestamps changed merely by approving a sibling.
  return hash({ programme: [p.id,p.name,p.nameBm,p.nameEn,p.officialCode,p.level,p.faculty,p.duration,p.fieldOfStudy,p.categories,p.status,p.verificationStatus,p.providerId,p.universityId],
    offering: [o.id,o.identityKey,o.contentHash,o.academicSession,o.campus,o.studyMode,o.intake,o.managingUnit,o.applicationRoute,o.applicationStatus,o.verificationStatus],
    details:p.catalogueMetadata?.offeringDetails?.[o.identityKey] || {},source:o.source,
    requirements:[...(o.requirements || [])].sort((a,b)=>a.id-b.id) });
}
export function approvalValidation(o) {
  const p=o.programme, reasons=[],missing=[];
  if(p.status!=='ACTIVE'||p.verificationStatus!=='VERIFIED')reasons.push('Programme identity is not active and verified.');
  if(o.verificationStatus!=='VERIFIED'||!o.academicSession||!o.verifiedAt)reasons.push('Current offering/session has not been verified.');
  const sessionYears=String(o.academicSession||'').match(/\b20\d{2}\b/g)?.map(Number)||[];
  if(!sessionYears.length||Math.max(...sessionYears)<new Date().getUTCFullYear())reasons.push('Historical or unrecognised session; current availability must be reviewed as a new offering.');
  if(!o.source||!officialUrl(o.source.url)||!o.source.contentHash||o.source.scope!=='SESSION_PROGRAMME_LIST')reasons.push('An official session-specific programme list is required.');
  const domain={UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',KPM:'moe.gov.my'}[p.provider?.code];
  let host='';try{host=new URL(o.source?.url).hostname;}catch{/* Invalid legacy sources remain blocked. */}
  if(!domain||![domain,'mohe.gov.my'].some(d=>host===d||host.endsWith('.'+d)))reasons.push('Source/provider mismatch.');
  if(p.university&&p.university.status!=='ACTIVE')reasons.push('University is inactive.');
  for(const field of ['officialCode','faculty','duration'])if(!p[field])missing.push(field);
  const facts=p.catalogueMetadata?.offeringDetails?.[o.identityKey]||{};
  for(const field of ['campus','studyMode','description','creditUnits','applicationUrl'])if(!o[field]&&!(facts[field]?.provenance?.status==='VERIFIED'&&facts[field].value!=null))missing.push(field);
  const verified=(o.requirements||[]).filter(r=>r.verificationStatus==='VERIFIED');
  if(!verified.length)missing.push('verifiedEntryRequirements');
  if(!verified.length||verified.some(r=>r.conditions?.completeness!=='COMPLETE'))missing.push('completeAdmissionCoverage');
  return {eligible:reasons.length===0,reasons,missing};
}
export function approvalState(o) {
  const saved=o.programme.catalogueMetadata?.offeringApprovals?.[o.identityKey];
  if(saved?.status!=='APPROVED')return 'PENDING_REVIEW';
  return approvalValidation(o).eligible&&saved.fingerprint===approvalFingerprint(o)?'APPROVED':'PENDING_REVIEW';
}
export const isApproved = o => approvalState(o)==='APPROVED';
export async function previewApproval(db,input) {
  const {ids}=approvalSelection.parse(input);
  if(new Set(ids).size!==ids.length)throw fail('Duplicate offering IDs.');
  const offerings=await db.programmeOffering.findMany({where:{id:{in:ids}},include:offeringInclude,orderBy:{id:'asc'}});
  if(offerings.length!==ids.length)throw fail('An offering no longer exists.',409);
  const rows=offerings.map(o=>({id:o.id,programmeId:o.programmeId,provider:o.programme.provider?.code,name:o.programme.name,code:o.programme.officialCode,
    level:o.programme.level,academicSession:o.academicSession,campus:o.campus,studyMode:o.studyMode,sourceUrl:o.source?.url,
    fingerprint:approvalFingerprint(o),status:approvalState(o),...approvalValidation(o)}));
  return {previewHash:hash(rows),rows,eligible:rows.filter(r=>r.eligible&&r.status!=='APPROVED').length,
    blocked:rows.filter(r=>!r.eligible).length,alreadyApproved:rows.filter(r=>r.status==='APPROVED').length,
    notice:'Structural validation is not a substitute for reviewing each official source. Missing prerequisites remain unavailable, never assumed. Approval permits EduPath display, not admission.'};
}
export async function applyApproval(db,input,expectedHash,actor,confirmed=false) {
  if(!confirmed)throw fail('Confirm the official-source review and approval summary.',409);
  return db.$transaction(async tx=>{
    const preview=await previewApproval(tx,input);
    if(preview.previewHash!==expectedHash)throw fail('Approval preview changed. Review again.',409);
    if(preview.blocked)throw fail('Unverified offerings cannot be included in bulk approval.');
    let approved=0;
    for(const row of preview.rows.filter(r=>r.status!=='APPROVED')) {
      const o=await tx.programmeOffering.findUnique({where:{id:row.id},include:offeringInclude});
      if(approvalFingerprint(o)!==row.fingerprint)throw fail('Concurrent catalogue edit. Preview again.',409);
      const approval={status:'APPROVED',fingerprint:row.fingerprint,actor,approvedAt:new Date().toISOString(),sourceUrl:row.sourceUrl,academicSession:row.academicSession,missingAtReview:row.missing};
      const lock=await tx.degreeProgramme.updateMany({where:{id:o.programmeId,updatedAt:o.programme.updatedAt},data:{
        catalogueMetadata:{...o.programme.catalogueMetadata,offeringApprovals:{...o.programme.catalogueMetadata?.offeringApprovals,[o.identityKey]:approval}},
        updatedAt:new Date(Math.max(Date.now(),o.programme.updatedAt.getTime()+1))}});
      if(lock.count!==1)throw fail('Concurrent approval. Reload.',409);
      approved++;
    }
    await tx.programmeImportLog.create({data:{actor,mode:'DISPLAY_APPROVAL',manifestHash:expectedHash,summary:{approved,rows:preview.rows}}});
    return {approved,unchanged:preview.alreadyApproved};
  },{timeout:120000});
}
export function registerApprovalRoutes(app,db,authenticate,allow,asyncRoute) {
  const admin=[authenticate,allow('ADMIN')];
  app.post('/api/admin/catalogue/approval/preview',...admin,asyncRoute(async(req,res)=>res.json(await previewApproval(db,req.body))));
  app.post('/api/admin/catalogue/approval/apply',...admin,asyncRoute(async(req,res)=>{
    const b=z.object({selection:approvalSelection,previewHash:z.string().regex(/^[a-f0-9]{64}$/),confirmReviewedOfficialSources:z.literal(true)}).strict().parse(req.body);
    res.json(await applyApproval(db,b.selection,b.previewHash,'admin:'+req.user.id,b.confirmReviewedOfficialSources));
  }));
}
