import {campusReference} from '../shared/coverageEvidence.js';
import { z } from 'zod';
import { QUALIFICATION_ROUTES } from '../shared/qualificationRoutes.js';
import { hash, offeringInclude, PROVIDERS, LEVELS } from './catalogue.js';
import { requirementPlanning } from '../shared/entryRequirements.js';
import { idSchema } from './validation.js';
import { requirementSourceUrl } from './requirementSchema.js';
import { approvalState } from './catalogueApproval.js';
import { withRelatedCampuses } from './courseCampuses.js';
import {admissionReview} from './planningEvidence.js';
import {discoverable} from './recommendationEvidence.js';
import {programmeFields,ACTIVE_STUDENT_FIELDS,studentProgrammeAllowed,programmeSubfield} from '../shared/studentScope.js';
import { programmeCompleteness, studentVisibleOffering, displayRequirements } from '../shared/catalogueCompleteness.js';
import { referenceProgrammeWhere, referenceOfferingWhere, isReferenceVisible, legacyReference } from './catalogueVisibility.js';

const text = max => z.string().trim().min(1).max(max);
const optionalText = max => text(max).nullable().optional();
const failure = (message, status = 422) => Object.assign(new Error(message), { status });
export const courseFactsSchema = z.object({
  description: optionalText(5000), department: optionalText(200), campus: optionalText(200),
  campusLocation: optionalText(300), campusState: optionalText(100), campusUrl: requirementSourceUrl.nullable().optional(),
  studyMode: optionalText(50), duration: optionalText(100), creditUnits: z.number().int().positive().max(500).nullable().optional(),
  intake: optionalText(100), structure: optionalText(5000), applicationChannel: optionalText(150),
  applicationUrl: requirementSourceUrl.nullable().optional(), applicationMethod: optionalText(1000),
  applicationPeriod: optionalText(300), applicationInstructions: optionalText(3000)
}).strict().refine(v => Object.keys(v).length > 0, 'Supply at least one field.');
export const factsEvidenceSchema = z.object({
  sourceUrl: requirementSourceUrl, sourceTitle: text(300), sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
  verifiedAt: z.string().datetime().refine(v => new Date(v) <= new Date(), 'Future verification date.'),
  academicSession: text(80).nullable(), sessionBasis: z.enum(['EXPLICIT_SESSION','UNDATED_OFFICIAL_POLICY']),
  evidence: text(20000), status: z.enum(['VERIFIED','PENDING_VERIFICATION','OUTDATED'])
}).strict().refine(v => v.sessionBasis !== 'EXPLICIT_SESSION' || Boolean(v.academicSession), 'An explicit session is required.');
export const detailsManifestSchema = z.object({version:z.literal(1),records:z.array(z.object({
  offeringId:idSchema, provider:z.enum(Object.keys(PROVIDERS)), programmeName:text(300),
  facts:courseFactsSchema, provenance:factsEvidenceSchema
}).strict()).min(1).max(500)}).strict();
export const courseVersion = o => hash([o.updatedAt,o.programme.updatedAt,o.programme.catalogueMetadata]);
export const storedFacts = o => o.programme.catalogueMetadata?.offeringDetails?.[o.identityKey] || {};
const providerDomain = {UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',KPM:'moe.gov.my'};
function checkEvidence(o,row) {
  if(o.programme.provider?.code !== row.provider || o.programme.name !== row.programmeName) throw failure('Programme identity mismatch.',409);
  const e=row.provenance, host=new URL(e.sourceUrl).hostname;
  if(![providerDomain[row.provider],...(row.provider==='UTM'?['utmspace.edu.my']:[]),'mohe.gov.my','moe.gov.my'].some(d=>host===d||host.endsWith('.'+d)))throw failure('Source does not match the provider.');
  for(const key of ['campusUrl','applicationUrl'])if(row.facts[key]) {
    const linkedHost=new URL(row.facts[key]).hostname;
    if(![providerDomain[row.provider],'mohe.gov.my','moe.gov.my'].some(d=>linkedHost===d||linkedHost.endsWith('.'+d)))throw failure('Course link does not match the provider.');
  }
  if(e.academicSession !== o.academicSession)throw failure('Source session must match the selected offering. Use a new offering for a different session.');
  // Campus/mode/intake define offering identity. Unknown values can be enriched,
  // but a second location or mode must be imported as a separate offering.
  const existing=storedFacts(o);
  for(const key of ['campus','studyMode','intake']) {
    const prior=existing[key]?.value ?? o[key];
    if(prior && row.facts[key] && prior!==row.facts[key])throw failure(`Different ${key}: import a separate offering instead of changing its identity.`,409);
  }
}
export function publicCourse(o,academics=[]) {
  const p=o.programme, saved=storedFacts(o), facts={}, provenance={};
  const identityEvidence=p.catalogueMetadata?.officialIdentityEvidence;
  const base={description:null,department:o.managingUnit,campus:o.campus,campusLocation:null,campusState:null,campusUrl:null,
    studyMode:o.studyMode,duration:p.duration,creditUnits:null,intake:o.intake,structure:null,
    applicationChannel:o.applicationRoute,applicationUrl:null,applicationMethod:null,applicationPeriod:null,applicationInstructions:null};
  for(const [key,value] of Object.entries(base)) {
    const entry=saved[key];
    facts[key]=entry ? entry.value : value;
    if(entry?.provenance)provenance[key]=entry.provenance;
  }
  const campus=campusReference(o);
  if(campus){facts.campus=campus.value;provenance.campus=campus.provenance;}
  const routeOrder=QUALIFICATION_ROUTES;
  const requirements=displayRequirements(o).sort((a,b)=>
    routeOrder.indexOf(a.qualificationRoute)-routeOrder.indexOf(b.qualificationRoute)||
    a.scope.localeCompare(b.scope)||a.id-b.id);
  // Stored conditions are references, not an admission eligibility decision.
  return {id:o.id,programmeId:p.id,programme:{id:p.id,name:p.name,nameBm:p.nameBm,nameEn:p.nameEn,officialCode:p.officialCode,
    level:p.level,faculty:p.faculty,fieldOfStudy:p.fieldOfStudy,categories:p.categories,provider:p.provider,university:p.university},
    academicSession:o.academicSession,verificationStatus:o.verificationStatus,approvalStatus:approvalState(o),verifiedAt:o.verifiedAt,updatedAt:o.updatedAt,
    applicationStatus:o.applicationStatus,source:o.source,
    identityEvidence:identityEvidence?{sourceUrl:identityEvidence.url,sourcePages:identityEvidence.pages??identityEvidence.page??null,verifiedAt:identityEvidence.verifiedAt??null}:null,
    facts,provenance,requirements,admission:admissionReview(o,requirements),completeness:programmeCompleteness(o),
    unverifiedRequirements:o.requirements.filter(r=>r.verificationStatus!=='VERIFIED').length,preparation:requirementPlanning(requirements,academics),
    nextSteps:(o.nextSteps||[]).filter(r=>studentVisibleOffering(r.toOffering))};
}
export async function previewCourseDetails(db,input) {
  const manifest=detailsManifestSchema.parse(input),rows=[],seen=new Set();
  for(const row of manifest.records) {
    const o=await db.programmeOffering.findUnique({where:{id:row.offeringId},include:offeringInclude});
    if(!o)throw failure('Offering not found.',404);checkEvidence(o,row);
    const before=storedFacts(o),changes=Object.entries(row.facts).filter(([k,v])=>!before[k]||hash([before[k].value,factsEvidenceSchema.safeParse(before[k].provenance).data??before[k].provenance])!==hash([v,row.provenance]));
    rows.push({...row,version:courseVersion(o),offeringUpdatedAt:o.updatedAt.toISOString(),action:seen.has(o.id)?'DUPLICATE_IN_FILE':changes.length?'UPDATE_REQUIRES_APPROVAL':'MATCH',
      changes:changes.map(([field,after])=>({field,before:before[field]?.value??o[field]??o.programme[field]??null,after,previousStatus:before[field]?.provenance?.status??null}))});seen.add(o.id);
  }
  return {previewHash:hash(rows),counts:Object.fromEntries(['UPDATE_REQUIRES_APPROVAL','MATCH','DUPLICATE_IN_FILE'].map(k=>[k,rows.filter(r=>r.action===k).length])),rows};
}
export async function applyCourseDetails(db,input,previewHash,actor,confirmed=false) {
  if(!confirmed)throw failure('Explicit approval is required to update existing course records.',409);
  return db.$transaction(async tx=>{
    const preview=await previewCourseDetails(tx,input);
    if(preview.previewHash!==previewHash)throw failure('Preview is stale. Review again.',409);
    if(preview.counts.DUPLICATE_IN_FILE)throw failure('Duplicate offerings in manifest.');
    let updated=0;const revisions=new Map();
    for(const row of preview.rows.filter(r=>r.action==='UPDATE_REQUIRES_APPROVAL')) {
      const o=await tx.programmeOffering.findUnique({where:{id:row.offeringId},include:offeringInclude});
      if(!o||o.updatedAt.toISOString()!==row.offeringUpdatedAt)throw failure('Offering changed after preview.',409);
      if(!revisions.has(o.programmeId)&&courseVersion(o)!==row.version)throw failure('Course changed after preview.',409);
      if(revisions.has(o.programmeId)&&o.programme.updatedAt.toISOString()!==revisions.get(o.programmeId))throw failure('Concurrent programme edit.',409);
      const before=storedFacts(o),after={...before},current=publicCourse(o).facts;
      for(const [k,value] of Object.entries(row.facts)) {
        if(current[k]!=null&&(value===null || row.provenance.status!=='VERIFIED'))throw failure('Do not replace published facts with incomplete/unverified input.');
        after[k]={value,provenance:row.provenance};
      }
      const metadata={...o.programme.catalogueMetadata,offeringDetails:{...o.programme.catalogueMetadata?.offeringDetails,[o.identityKey]:after}};
      const lock=await tx.degreeProgramme.updateMany({where:{id:o.programmeId,updatedAt:o.programme.updatedAt},data:{catalogueMetadata:metadata,updatedAt:new Date(Math.max(Date.now(),o.programme.updatedAt.getTime()+1))}});
      if(lock.count!==1)throw failure('Concurrent course edit. Review again.',409);
      const savedProgramme=await tx.degreeProgramme.findUnique({where:{id:o.programmeId},select:{updatedAt:true}});revisions.set(o.programmeId,savedProgramme.updatedAt.toISOString());
      await tx.programmeOffering.update({where:{id:o.id},data:{updatedAt:new Date(Math.max(Date.now(),o.updatedAt.getTime()+1))}});
      await tx.programmeImportLog.create({data:{actor,mode:'COURSE_DETAILS',manifestHash:previewHash,summary:{offeringId:o.id,programmeId:o.programmeId,before,after}}});updated++;
    }
    return {updated,unchanged:preview.counts.MATCH};
  },{timeout:120000});
}
const visibleProgramme=referenceProgrammeWhere;
// Academic reference access and matching are independent of current-intake
// publication and student attainment. No approval metadata is rewritten.
export const hasPlanningRequirements = o => o.requirements.some(r => r.verificationStatus === 'VERIFIED');
const courseView = z.enum(['published', 'planning']).default('published');
export function registerCourseRoutes(app,db,authenticate,allow,asyncRoute) {
  const admin=[authenticate,allow('ADMIN')];
  async function academics(req){return req.user.role==='STUDENT'?db.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}}):[];}
  app.get('/api/courses',authenticate,asyncRoute(async(req,res)=>{
    const q=z.object({view:courseView,provider:z.enum(Object.keys(PROVIDERS)).optional(),search:z.string().max(200).default(''),level:z.enum(LEVELS).optional(),
      campus:z.string().max(200).optional(),studyMode:z.string().max(50).optional(),faculty:z.string().max(200).optional(),field:z.string().max(100).optional(),
      page:z.coerce.number().int().min(1).max(10000).default(1)}).parse(req.query);
    const all=await db.programmeOffering.findMany({where:{...referenceOfferingWhere,programme:{...visibleProgramme,...(q.provider?{provider:{code:q.provider}}:{})}},include:offeringInclude,orderBy:{id:'asc'}});
    const legacy=await db.degreeProgramme.findMany({where:{...visibleProgramme,offerings:{none:{}},...(q.provider?{university:{status:'ACTIVE',universityCode:q.provider}}:{})},include:{provider:true,university:true},orderBy:{id:'asc'}});
    all.push(...legacy.map(legacyReference));
    const current=await academics(req),mapped=withRelatedCampuses(all.filter(o=>discoverable(o)&&(req.user.role!=='STUDENT'||studentProgrammeAllowed(o.programme))).map(o=>{const c=publicCourse(o,current);return {...c,scopeFields:programmeFields(o.programme),scopeField:programmeSubfield(o.programme),nextSteps:c.nextSteps.filter(e=>req.user.role!=='STUDENT'||studentProgrammeAllowed(e.toOffering?.programme))};}));
    const unique=fn=>[...new Set(mapped.map(fn).filter(Boolean))].sort();
    const facets={campuses:unique(o=>o.facts.campus),studyModes:unique(o=>o.facts.studyMode),faculties:unique(o=>o.programme.faculty),fields:req.user.role==='STUDENT'?ACTIVE_STUDENT_FIELDS:unique(o=>o.programme.fieldOfStudy),levels:unique(o=>o.programme.level)};
    const rows=mapped.filter(o=>(!q.level||o.programme.level===q.level)&&(!q.campus||o.facts.campus===q.campus||!o.facts.campus&&o.campuses.some(c=>c.name===q.campus))&&(!q.studyMode||o.facts.studyMode===q.studyMode)&&(!q.faculty||o.programme.faculty===q.faculty)&&(!q.field||(req.user.role==='STUDENT'?o.scopeFields.includes(q.field):o.programme.fieldOfStudy===q.field))&&
      (!q.search||[o.programme.name,o.programme.nameBm,o.programme.nameEn,o.programme.officialCode,o.programme.fieldOfStudy].filter(Boolean).join(' ').toLowerCase().includes(q.search.toLowerCase())));
    res.json({courses:rows.slice((q.page-1)*12,q.page*12),total:rows.length,programmeTotal:new Set(rows.map(r=>r.programmeId)).size,pendingReview:all.length-mapped.length,page:q.page,pages:Math.ceil(rows.length/12),facets});
  }));
  app.get('/api/courses/:id',authenticate,asyncRoute(async(req,res)=>{
    const view=courseView.parse(req.query.view);
    const legacyMatch=/^programme-([1-9]\d*)$/.exec(req.params.id);
    const p=legacyMatch?await db.degreeProgramme.findFirst({where:{id:idSchema.parse(legacyMatch[1]),...visibleProgramme,offerings:{none:{}}},include:{provider:true,university:true}}):null;
    const o=legacyMatch?(p?legacyReference(p):null):await db.programmeOffering.findFirst({where:{id:idSchema.parse(req.params.id),...referenceOfferingWhere},include:offeringInclude});
    if(!o||!discoverable(o)||(req.user.role==='STUDENT'&&!studentProgrammeAllowed(o.programme)))throw failure('This programme is outside the current student catalogue. Saved recommendation history is unchanged.',404);
    const current=await academics(req);
    const siblings=legacyMatch?[]:await db.programmeOffering.findMany({where:{...referenceOfferingWhere,programmeId:o.programmeId},include:offeringInclude,orderBy:{id:'asc'}});
    const safeCourse=row=>{const c=publicCourse(row,current);return {...c,scopeField:programmeSubfield(row.programme),nextSteps:c.nextSteps.filter(e=>req.user.role!=='STUDENT'||studentProgrammeAllowed(e.toOffering?.programme))};};
    const courses=withRelatedCampuses([safeCourse(o),...siblings.filter(s=>s.id!==o.id&&discoverable(s)).map(safeCourse)]);
    res.json({course:courses[0]});
  }));
  app.get('/api/admin/course-details/:id',...admin,asyncRoute(async(req,res)=>{
    const o=await db.programmeOffering.findUnique({where:{id:idSchema.parse(req.params.id)},include:offeringInclude});
    if(!o)throw failure('Offering not found.',404);
    const {facts:currentFacts,admission,requirements}=publicCourse(o);
    res.json({offering:o,version:courseVersion(o),facts:storedFacts(o),currentFacts,admission,
      displayRequirements:requirements,completeness:programmeCompleteness(o)});
  }));
  app.post('/api/admin/course-details/preview',...admin,asyncRoute(async(req,res)=>res.json(await previewCourseDetails(db,req.body))));
  app.post('/api/admin/course-details/apply',...admin,asyncRoute(async(req,res)=>{
    const b=z.object({manifest:detailsManifestSchema,previewHash:z.string().length(64),confirmUpdates:z.literal(true)}).strict().parse(req.body);
    res.json(await applyCourseDetails(db,b.manifest,b.previewHash,'admin:'+req.user.id,b.confirmUpdates));
  }));
}
