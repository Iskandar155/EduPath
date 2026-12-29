import {z} from 'zod';
import {idSchema} from './validation.js';
import {requirementSourceUrl,ruleSchema} from './requirementSchema.js';
import {QUALIFICATION_ROUTES} from '../shared/qualificationRoutes.js';
import {requirementVersion,validateRequirementTarget,fail} from './requirements.js';
import {hash} from './catalogue.js';
import {catalogueFacts} from '../shared/catalogueCompleteness.js';

// Routine educational-reference CRUD, separate from reviewed bulk-import workflow.
export const requirementFormSchema=z.object({
 offeringId:idSchema,qualificationRoute:z.enum(QUALIFICATION_ROUTES),scope:z.enum(['GENERAL','PROGRAMME_SPECIFIC','SUBJECT_SELECTION']),
 sourceUrl:requirementSourceUrl,officialText:z.string().trim().min(1).max(20000),
 rules:ruleSchema.nullable(),minimumCGPA:z.number().min(0).max(4).nullable(),
 muet:z.string().trim().max(100),interview:z.string().trim().max(1000),additional:z.array(z.string().trim().min(1).max(2000)).max(100),
 subjectGroups:z.array(z.object({operator:z.enum(['ALL','ANY']),minimumCount:z.number().int().positive().optional(),subjects:z.array(z.object({name:z.string().trim().min(1).max(100),minimumGrade:z.string().trim().min(1).max(20)}).strict()).min(1).max(100)}).strict()).max(100),
 expectedVersion:z.string().length(64).nullable()
}).strict();
export function requirementContentKey(c={}){
 const parsed=c.rules?ruleSchema.safeParse(c.rules):null;
 const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
 return hash(sort({officialText:String(c.officialText||'').trim(),rules:parsed?.success?parsed.data:c.rules??null,subjectGroups:c.subjectGroups||[],minimumCGPA:c.minimumCGPA??null,muet:c.muet||'',interview:c.interview||'',additional:c.additional||[]}));
}
export async function changeRequirement(tx,input,actor,id=null){
 const b=requirementFormSchema.parse(input);
 const before=id?await tx.programmeEntryRequirement.findUnique({where:{id}}):null;
 if(id&&!before)throw fail('Requirement not found.',404);
 if(requirementVersion(before)!==b.expectedVersion)throw fail('This requirement changed. Reload before saving.',409);
 if(before&&(before.offeringId!==b.offeringId||before.qualificationRoute!==b.qualificationRoute||before.scope!==b.scope))throw fail('Edit keeps the original offering, route and condition type. Add a separate record for another target.');
 const offering=await tx.programmeOffering.findUnique({where:{id:b.offeringId},include:{programme:{include:{provider:true}}}});
 if(!offering)throw fail('Offering not found.',404);
 await validateRequirementTarget(tx,{offeringId:b.offeringId,requirement:{sourceUrl:b.sourceUrl,academicSession:offering.academicSession,conditions:{programmeCode:offering.programme.officialCode}}});
 const duplicate=await tx.programmeEntryRequirement.findUnique({where:{offeringId_qualificationRoute_scope:{offeringId:b.offeringId,qualificationRoute:b.qualificationRoute,scope:b.scope}}});
 if(duplicate&&duplicate.id!==id)throw fail('This offering, route and condition type already exists. Edit it to add distinct AND/OR conditions, or choose another condition type.',409);
 const siblings=await tx.programmeEntryRequirement.findMany({where:{offeringId:b.offeringId,qualificationRoute:b.qualificationRoute,...(id?{id:{not:id}}:{})}});
 if(siblings.some(r=>requirementContentKey(r.conditions)===requirementContentKey(b)))throw fail('Identical conditions already exist for this offering and route. Edit the existing record instead of duplicating it.',409);
 const lock=await tx.programmeOffering.updateMany({where:{id:offering.id,updatedAt:offering.updatedAt},data:{updatedAt:new Date(Math.max(Date.now(),offering.updatedAt.getTime()+1))}});
 if(lock.count!==1)throw fail('Another editor changed this offering. Reload and try again.',409);
 const changed=!before||before.sourceUrl!==b.sourceUrl||before.conditions.officialText!==b.officialText||JSON.stringify(before.conditions.rules??null)!==JSON.stringify(input.rules)||JSON.stringify(before.conditions.subjectGroups||[])!==JSON.stringify(b.subjectGroups)||(before.conditions.minimumCGPA??null)!==b.minimumCGPA||(before.conditions.muet||'')!==b.muet||(before.conditions.interview||'')!==b.interview||JSON.stringify(before.conditions.additional||[])!==JSON.stringify(b.additional);
 const conditions={...(before?.conditions||{}),officialText:b.officialText,rules:input.rules,subjectGroups:b.subjectGroups,minimumCGPA:b.minimumCGPA,muet:b.muet||null,interview:b.interview||null,additional:b.additional,
  ...(!before?{programmeCode:offering.programme.officialCode,sessionBasis:offering.academicSession?'EXPLICIT_SESSION':'UNDATED_OFFICIAL_POLICY',completeness:'PARTIAL'}:{})};
 // Retain imported legacy subject groups and all provenance fields; a routine
 // edit never claims a new official verification or a new source checksum.
 if(changed)conditions.completeness='PARTIAL';
 if(before&&before.sourceUrl!==b.sourceUrl){conditions.sourceHash=null;conditions.sourceTitle=null;conditions.sourcePages=null;}
 const data={offeringId:b.offeringId,qualificationRoute:b.qualificationRoute,scope:b.scope,sourceUrl:b.sourceUrl,academicSession:offering.academicSession,conditions,
  verificationStatus:changed?'PENDING_VERIFICATION':before.verificationStatus,verifiedAt:changed?null:before.verifiedAt};
 const after=before?await tx.programmeEntryRequirement.update({where:{id},data}):await tx.programmeEntryRequirement.create({data});
 await tx.programmeImportLog.create({data:{actor,mode:'REQUIREMENT_VERSION',manifestHash:hash(data),summary:{offeringId:b.offeringId,requirementId:after.id,action:before?'EDIT_REFERENCE':'ADD_REFERENCE',before:JSON.parse(JSON.stringify(before)),after:JSON.parse(JSON.stringify(after))}}});
 return {...after,version:requirementVersion(after)};
}
export async function deleteRequirement(tx,id,expectedVersion,actor){
 const before=await tx.programmeEntryRequirement.findUnique({where:{id}});if(!before)throw fail('Requirement not found.',404);
 if(requirementVersion(before)!==expectedVersion)throw fail('This requirement changed. Reload before deleting.',409);
 const offering=await tx.programmeOffering.findUniqueOrThrow({where:{id:before.offeringId}});
 const lock=await tx.programmeOffering.updateMany({where:{id:offering.id,updatedAt:offering.updatedAt},data:{updatedAt:new Date(Math.max(Date.now(),offering.updatedAt.getTime()+1))}});
 if(lock.count!==1)throw fail('Another editor changed this offering. Reload before deleting.',409);
 await tx.programmeImportLog.create({data:{actor,mode:'REQUIREMENT_VERSION',manifestHash:hash(before),summary:{offeringId:before.offeringId,requirementId:id,action:'DELETE_REFERENCE',before:JSON.parse(JSON.stringify(before)),after:null}}});
 await tx.programmeEntryRequirement.delete({where:{id}});
}
export function registerRequirementManagement(app,db,admin,asyncRoute){
 app.get('/api/admin/requirement-options',...admin,asyncRoute(async(req,res)=>{
  const q=z.object({provider:z.string().max(20).optional(),programmeId:idSchema.optional()}).strict().parse(req.query);
  const providers=await db.educationProvider.findMany({select:{code:true,name:true},orderBy:{name:'asc'}});
  const programmes=q.provider?await db.degreeProgramme.findMany({where:{provider:{code:q.provider}},select:{id:true,name:true,officialCode:true,level:true},orderBy:{name:'asc'}}):[];
  if(q.programmeId&&!programmes.some(p=>p.id===q.programmeId))throw fail('Choose a programme belonging to the selected university.');
  const offerings=q.programmeId?await db.programmeOffering.findMany({where:{programmeId:q.programmeId},select:{id:true,identityKey:true,campus:true,studyMode:true,academicSession:true,programme:{select:{catalogueMetadata:true,duration:true}},source:{select:{url:true}}},orderBy:{id:'asc'}}):[];
  res.json({providers,programmes,offerings:offerings.map(o=>{const facts=catalogueFacts(o),{programme,identityKey,...rest}=o;return {...rest,campus:facts.campus,studyMode:facts.studyMode};})});
 }));
 app.get('/api/admin/requirement-programmes',...admin,asyncRoute(async(req,res)=>{
  const q=z.object({programmeId:idSchema.optional(),sort:z.enum(['asc','desc']).default('asc'),route:z.enum(QUALIFICATION_ROUTES).optional(),search:z.string().max(200).default(''),provider:z.string().max(20).optional(),page:z.coerce.number().int().min(1).max(10000).default(1)}).strict().parse(req.query);
  const where={
    ...(q.programmeId?{id:q.programmeId}:{}),
    ...(q.route?{offerings:{some:{requirements:{some:{qualificationRoute:q.route}}}}}:{}),
    ...(q.provider?{provider:{code:q.provider}}:{}),...(q.search?{OR:[{name:{contains:q.search}},{programmeCode:{contains:q.search}},{officialCode:{contains:q.search}}]}:{})};
  const total=await db.degreeProgramme.count({where});
  const programmes=await db.degreeProgramme.findMany({where,orderBy:[{name:q.sort},{id:'asc'}],skip:(q.page-1)*10,take:10,select:{id:true,name:true,officialCode:true,level:true,catalogueMetadata:true,duration:true,provider:{select:{code:true,name:true}},offerings:{orderBy:{id:'asc'},select:{id:true,identityKey:true,campus:true,studyMode:true,academicSession:true,requirements:{orderBy:[{qualificationRoute:'asc'},{scope:'asc'}]}}}}});
  res.json({total,page:q.page,pages:Math.ceil(total/10),programmes:programmes.map(p=>{const {catalogueMetadata,duration,...rest}=p;return {...rest,offerings:p.offerings.map(o=>{const facts=catalogueFacts({...o,programme:p});return {...o,campus:facts.campus,studyMode:facts.studyMode,requirements:o.requirements.map(r=>({...r,version:requirementVersion(r)}))};})};})});
 }));
 app.get('/api/admin/requirement-records/:id',...admin,asyncRoute(async(req,res)=>{const r=await db.programmeEntryRequirement.findUnique({where:{id:idSchema.parse(req.params.id)}});if(!r)throw fail('Requirement not found.',404);res.json({requirement:{...r,version:requirementVersion(r)}});}));
 app.post('/api/admin/requirement-records',...admin,asyncRoute(async(req,res)=>res.status(201).json({requirement:await db.$transaction(tx=>changeRequirement(tx,req.body,'admin:'+req.user.id))})));
 app.put('/api/admin/requirement-records/:id',...admin,asyncRoute(async(req,res)=>res.json({requirement:await db.$transaction(tx=>changeRequirement(tx,req.body,'admin:'+req.user.id,idSchema.parse(req.params.id)))})));
 app.delete('/api/admin/requirement-records/:id',...admin,asyncRoute(async(req,res)=>{const b=z.object({confirm:z.literal(true),expectedVersion:z.string().length(64)}).strict().parse(req.body);await db.$transaction(tx=>deleteRequirement(tx,idSchema.parse(req.params.id),b.expectedVersion,'admin:'+req.user.id));res.json({message:'Requirement deleted. Previous content is retained in the audit history; student history is unchanged.'});}));
}
