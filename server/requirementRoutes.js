import { z } from 'zod';
import { QUALIFICATION_ROUTES } from '../shared/qualificationRoutes.js';
import { idSchema } from './validation.js';
import { offeringInclude, PROVIDERS, LEVELS } from './catalogue.js';
import { requirementSchema } from './requirementSchema.js';
import { requirementVersion, saveRequirement, previewRequirements, importRequirements } from './requirements.js';
import { requirementPlanning } from '../shared/entryRequirements.js';
import { referenceProgrammeWhere, hiddenStates } from './catalogueVisibility.js';
import {programmeCompleteness,studentVisibleOffering,displayRequirements} from '../shared/catalogueCompleteness.js';
import {registerRequirementManagement} from './requirementManagement.js';
export function registerRequirementRoutes(app,db,authenticate,allow,asyncRoute) {
  const admin=[authenticate,allow('ADMIN')];
  registerRequirementManagement(app,db,admin,asyncRoute);
  async function list(req,res,isAdmin){
    const q=z.object({provider:z.enum(Object.keys(PROVIDERS)).optional(),level:z.enum(LEVELS).optional(),
      route:z.enum(QUALIFICATION_ROUTES).optional(),
      status:z.enum(['MISSING','VERIFIED','PENDING_VERIFICATION','UNVERIFIED','OUTDATED']).optional(),
      search:z.string().max(200).default(''),page:z.coerce.number().int().min(1).max(10000).default(1)}).parse(req.query);
    const requirementFilter={...(q.route?{qualificationRoute:q.route}:{}),...(q.status&&q.status!=='MISSING'?{verificationStatus:q.status}:{})};
    const where={...(!isAdmin?{verificationStatus:{notIn:hiddenStates}}:{}),programme:{...(!isAdmin?{status:'ACTIVE',verificationStatus:{notIn:hiddenStates},AND:[{OR:referenceProgrammeWhere.OR}]}:{}),...(q.provider?{provider:{code:q.provider}}:{}),...(q.level?{level:q.level}:{}),
      ...(q.search?{OR:[{name:{contains:q.search}},{officialCode:{contains:q.search}}]}:{})},
      ...(q.status==='MISSING'?{requirements:{none:q.route?{qualificationRoute:q.route}:{}}}:q.route||q.status?{requirements:{some:requirementFilter}}:{})};
    const [count,all,academics]=await Promise.all([db.programmeOffering.count({where}),
      db.programmeOffering.findMany({where,include:offeringInclude,orderBy:{id:'asc'},...(isAdmin?{skip:(q.page-1)*20,take:20}:{})}),
      isAdmin?[]:db.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}})]);
    const visible=isAdmin?all:all.filter(o=>studentVisibleOffering(o)&&(!q.route||displayRequirements(o).some(r=>r.qualificationRoute===q.route))),total=isAdmin?count:visible.length;
    const offerings=isAdmin?visible:visible.slice((q.page-1)*20,q.page*20);
    res.json({total,page:q.page,pages:Math.ceil(total/20),offerings:offerings.map(o=>({...o,
      completeness:programmeCompleteness(o),nextSteps:(o.nextSteps||[]).filter(r=>isAdmin||studentVisibleOffering(r.toOffering)),
      requirements:(isAdmin?o.requirements:displayRequirements(o)).filter(r=>!q.route||r.qualificationRoute===q.route).map(r=>({...r,version:requirementVersion(r)})),
      preparation:requirementPlanning(o.requirements.filter(r=>!q.route||r.qualificationRoute===q.route),academics)}))});
  }
  app.get('/api/student/entry-requirements',authenticate,allow('STUDENT'),asyncRoute((req,res)=>list(req,res,false)));
  app.get('/api/admin/entry-requirements',...admin,asyncRoute((req,res)=>list(req,res,true)));
  app.post('/api/admin/entry-requirements/preview',...admin,asyncRoute(async(req,res)=>res.json(await previewRequirements(db,req.body))));
  app.post('/api/admin/entry-requirements/import',...admin,asyncRoute(async(req,res)=>{
    const b=z.object({manifest:z.unknown().optional(),previewHash:z.string().length(64),confirmInsertOnly:z.literal(true)}).strict().parse(req.body);
    res.status(201).json(await importRequirements(db,b.manifest,b.previewHash,'admin:'+req.user.id));
  }));
  app.get('/api/admin/entry-requirements/:offeringId/history',...admin,asyncRoute(async(req,res)=>{
    const offeringId=idSchema.parse(req.params.offeringId);
    const logs=await db.programmeImportLog.findMany({where:{mode:{in:['REQUIREMENT_VERSION','REQUIREMENTS']},summary:{path:'$.offeringId',equals:offeringId}},orderBy:{id:'desc'},take:100});
    res.json({history:logs});
  }));
  app.put('/api/admin/catalogue/offerings/:id/requirements',...admin,asyncRoute(async(req,res)=>{
    const b=z.object({confirm:z.literal(true),expectedVersion:z.string().length(64).nullable().default(null),confirmReplace:z.boolean().default(false),requirement:requirementSchema}).strict().parse(req.body);
    const saved=await db.$transaction(tx=>saveRequirement(tx,idSchema.parse(req.params.id),b.requirement,'admin:'+req.user.id,b));
    res.json({message:'Requirement version saved. Historical recommendations are unchanged.',requirement:saved});
  }));
}
