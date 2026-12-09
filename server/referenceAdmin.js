import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {hash, LEVELS, offeringInclude} from './catalogue.js';
import {idSchema} from './validation.js';
import {courseVersion, publicCourse} from './courseDetails.js';
const fail=(message,status=422)=>Object.assign(new Error(message),{status});
const optional=max=>z.string().trim().max(max).nullable().transform(v=>v||null);
const bodySchema=z.object({confirm:z.literal(true),version:z.string().optional(),
  universityCode:z.enum(['UiTM','UPSI','UTHM','UTM']),name:z.string().trim().min(1).max(300),
  officialCode:optional(80),level:z.enum(LEVELS),fieldOfStudy:z.string().trim().min(1).max(100),
  campus:optional(200),duration:optional(100),hidden:z.boolean()}).strict();
export function registerReferenceAdmin(app,db,authenticate,allow,asyncRoute){
  const guards=[authenticate,allow('ADMIN')];
  app.post('/api/admin/reference-programmes',...guards,asyncRoute(async(req,res)=>{
    const b=bodySchema.parse(req.body);
    const result=await db.$transaction(async tx=>{
      const university=await tx.university.findUnique({where:{universityCode:b.universityCode}});
      if(!university)throw fail('University not found.',404);
      if(await tx.degreeProgramme.findFirst({where:{universityId:university.id,OR:[{name:b.name},...(b.officialCode?[{officialCode:b.officialCode}]:[])]}}))throw fail('This programme already exists. Edit its existing record.',409);
      const provider=await tx.educationProvider.findUnique({where:{code:b.universityCode}});
      if(!provider)throw fail('University provider is not configured.');
      const programme=await tx.degreeProgramme.create({data:{programmeCode:'REF-'+randomUUID().replaceAll('-','').slice(0,24),
        name:b.name,nameBm:b.name,officialCode:b.officialCode,level:b.level,fieldOfStudy:b.fieldOfStudy,
        duration:b.duration,careers:[],status:b.hidden?'INACTIVE':'ACTIVE',universityId:university.id,providerId:provider.id}});
      // This source is a reference homepage, not evidence of verified conditions.
      const source=await tx.programmeSource.upsert({where:{identityKey:hash(['ADMIN_REFERENCE',university.id,university.website])},update:{},create:{identityKey:hash(['ADMIN_REFERENCE',university.id,university.website]),url:university.website,title:university.name,retrievedAt:new Date(),scope:'ADMIN_REFERENCE'}});
      const o=await tx.programmeOffering.create({data:{identityKey:hash(['ADMIN_REFERENCE',programme.id]),programmeId:programme.id,sourceId:source.id,campus:b.campus,contentHash:hash(b)}});
      await tx.programmeImportLog.create({data:{actor:'admin:'+req.user.id,mode:'REFERENCE_CREATE',manifestHash:hash(b),summary:{programmeId:programme.id,offeringId:o.id,after:b}}});
      return {id:o.id,programmeId:programme.id};
    });res.status(201).json(result);
  }));
  app.put('/api/admin/reference-programmes/:id',...guards,asyncRoute(async(req,res)=>{
    const b=bodySchema.parse(req.body),id=idSchema.parse(req.params.id);
    await db.$transaction(async tx=>{
      const o=await tx.programmeOffering.findUnique({where:{id},include:offeringInclude});
      if(!o)throw fail('Programme not found.',404);
      if(courseVersion(o)!==b.version)throw fail('This record changed. Reload before saving.',409);
      if(o.programme.university?.universityCode!==b.universityCode)throw fail('University association cannot be changed here.');
      const duplicate=await tx.degreeProgramme.findFirst({where:{id:{not:o.programmeId},universityId:o.programme.universityId,OR:[{name:b.name},...(b.officialCode?[{officialCode:b.officialCode}]:[])]}});
      if(duplicate)throw fail('Another programme already uses this name or code.',409);
      const before=publicCourse(o),details={...o.programme.catalogueMetadata?.offeringDetails?.[o.identityKey]};
      // Preserve previous facts in the audit log and preserve all other evidence.
      for(const key of ['campus','duration'])if(before.facts[key]!==b[key])details[key]={value:b[key],provenance:{status:'UNVERIFIED',origin:'ADMIN_REFERENCE',updatedAt:new Date().toISOString()}};
      const changed=await tx.degreeProgramme.updateMany({where:{id:o.programmeId,updatedAt:o.programme.updatedAt},data:{name:b.name,nameBm:b.name,officialCode:b.officialCode,level:b.level,fieldOfStudy:b.fieldOfStudy,status:b.hidden?'INACTIVE':'ACTIVE',catalogueMetadata:{...o.programme.catalogueMetadata,offeringDetails:{...o.programme.catalogueMetadata?.offeringDetails,[o.identityKey]:details}}}});
      if(changed.count!==1)throw fail('Concurrent change. Reload before saving.',409);
      await tx.programmeOffering.update({where:{id},data:{updatedAt:new Date()}});
      await tx.programmeImportLog.create({data:{actor:'admin:'+req.user.id,mode:'REFERENCE_EDIT',manifestHash:hash(b),summary:{programmeId:o.programmeId,offeringId:id,before:JSON.parse(JSON.stringify(o)),after:b}}});
    });res.json({message:'Programme saved. Student history is unchanged.'});
  }));
}
