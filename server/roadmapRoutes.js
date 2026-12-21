import { z } from 'zod';
import { generateRoadmaps } from './roadmapEngine.js';
import { ROADMAP_FIELDS, ROADMAP_VERSION } from '../shared/roadmap.js';
import { orderedRecommendations } from './recommendationQueries.js';
import { academicFreshness } from './academicResults.js';
import { idSchema } from './validation.js';
import {isActiveStudentField,historyOutsideScope} from '../shared/studentScope.js';

export function registerRoadmapRoutes(app,db,authenticate,allow,asyncRoute,activity) {
 const guards=[authenticate,allow('STUDENT')];
 const field=z.enum(ROADMAP_FIELDS).nullable().default(null);
 const where=userId=>({userId,decisionTrace:{path:'$.roadmapVersion',equals:ROADMAP_VERSION}});
 app.get('/api/student/roadmaps',...guards,asyncRoute(async(req,res)=>{
  const rows=await orderedRecommendations(db,{where:where(req.user.id)});
  res.json({snapshots:rows.map(r=>({id:r.id,createdAt:r.createdAt,field:r.decisionTrace.roadmapSnapshot?.recommended?.field,
   interestField:r.decisionTrace.roadmapSnapshot?.interest?.field??null}))});
 }));
 app.get('/api/student/roadmaps/current',...guards,asyncRoute(async(req,res)=>{
  // Automatic preview is read-only; no history entry on every page refresh.
  const latest=(await orderedRecommendations(db,{where:where(req.user.id),take:1}))[0];
  const preferred=latest?.decisionTrace.roadmapSnapshot?.interest?.field??null;
  res.json({roadmaps:await generateRoadmaps(db,req.user.id,isActiveStudentField(preferred)?preferred:null)});
 }));
 app.post('/api/student/roadmaps/explore',...guards,asyncRoute(async(req,res)=>{
  const data=z.object({field,academicField:field}).strict().parse(req.body);
  res.json({roadmaps:await generateRoadmaps(db,req.user.id,data.field,data.academicField)});
 }));
 app.post('/api/student/roadmaps',...guards,asyncRoute(async(req,res)=>{
  const data=z.object({field,academicField:field,revision:z.string().regex(/^[a-f0-9]{64}$/)}).strict().parse(req.body);
  const saved=await db.$transaction(async tx=>{
   const snapshot=JSON.parse(JSON.stringify(await generateRoadmaps(tx,req.user.id,data.field,data.academicField)));
   if(snapshot.hybrid?.status!=='READY')throw Object.assign(new Error('Complete Career Assessment and save at least three valid Form 3 results before saving a personalised roadmap.'),{status:422});
   if(snapshot.revision!==data.revision)throw Object.assign(new Error('Your grades or catalogue changed. Refresh the roadmap before saving.'),{status:409});
   if(snapshot.prediction.status==='INSUFFICIENT_RESULTS')throw Object.assign(new Error('Save at least three valid Form 3 grades before saving a roadmap.'),{status:422});
   const plan=snapshot.recommended.field?snapshot.recommended:snapshot.interest;
   return tx.recommendation.create({data:{userId:req.user.id,subjectPackageId:plan.packages[0]?.id??null,
    programmeId:plan.degrees[0]?.programmeId??null,matchPercentage:0,academicPerformance:`${snapshot.prediction.features.overall??0}/100 grade index`,
    interestAreas:data.field?[data.field]:[],careers:plan.careers.map(c=>c.name),
    decisionTrace:{roadmapVersion:ROADMAP_VERSION,roadmapSnapshot:snapshot,modelType:'Predefined academic decision tree plus provisional explainable hybrid ranking (not trained)',
     branches:snapshot.prediction.path,scoreMeaning:'No match percentage is calculated for academic roadmaps.',
     inputSnapshot:{academicResults:snapshot.academics},catalogueSnapshot:{subjectPackage:plan.packages[0]??null},
     reason:'Primary field combines current interests, unchanged academic classification and recorded preparation evidence. Exploration never overrides the primary. Immutable historical snapshot.'}}});
  },{timeout:60000});
  await activity?.(req.user.id);
  res.status(201).json({id:saved.id,roadmaps:saved.decisionTrace.roadmapSnapshot});
 }));
 app.get('/api/student/roadmaps/:id',...guards,asyncRoute(async(req,res)=>{
  const row=await db.recommendation.findFirst({where:{id:idSchema.parse(req.params.id),userId:req.user.id}});
  if(!row||row.decisionTrace?.roadmapVersion!==ROADMAP_VERSION)return res.status(404).json({message:'Roadmap snapshot not found in your account.'});
  const academics=await db.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}});
  res.json({id:row.id,createdAt:row.createdAt,outsideCurrentScope:historyOutsideScope(row),roadmaps:row.decisionTrace.roadmapSnapshot,...academicFreshness(row,academics)});
 }));
}
