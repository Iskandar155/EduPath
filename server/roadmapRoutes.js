import { z } from 'zod';
import {registerBookmarks} from './studentBookmarks.js';
import { generateRoadmaps } from './roadmapEngine.js';
import { POST_SPM_LEVELS, ROADMAP_FIELDS, ROADMAP_VERSION } from '../shared/roadmap.js';
import { orderedRecommendations } from './recommendationQueries.js';
import { academicFreshness } from './academicResults.js';
import { idSchema } from './validation.js';
import {isActiveStudentField,historyOutsideScope,programmeFields} from '../shared/studentScope.js';
import { roadmapAssessment } from './roadmapAssessment.js';
import { referenceOfferingWhere, referenceProgrammeWhere } from './catalogueVisibility.js';
import { offeringInclude } from './catalogue.js';

function pathwayLevelKey(pathway={}) {
  const raw=`${pathway.name||''} ${pathway.pathwayId||''}`.toUpperCase();
  if(raw.includes('MATRIC')||raw.includes('MATRIK'))return 'MATRICULATION';
  if(raw.includes('FOUNDATION')||raw.includes('ASASI'))return 'FOUNDATION';
  if(raw.includes('PRE-DIPLOMA')||raw.includes('PRE DIPLOMA')||raw.includes('PRA-DIPLOMA'))return 'PRE_DIPLOMA';
  if(raw.includes('DIPLOMA'))return 'DIPLOMA';
  if(raw.includes('STPM'))return 'STPM';
  if(raw.includes('A-LEVEL')||raw.includes('A LEVEL'))return 'A_LEVEL';
  if(raw.includes('CERTIFICATE')||raw.includes('SIJIL'))return 'CERTIFICATE';
  return String(pathway.pathwayId||pathway.id||pathway.name||'OTHER').toUpperCase().replace(/[^A-Z0-9]+/g,'_');
}
const levelLabels={STPM:'STPM',MATRICULATION:'Matriculation',FOUNDATION:'Foundation',DIPLOMA:'Diploma',PRE_DIPLOMA:'Pre-Diploma',CERTIFICATE:'Certificate'};
const levelTypes={STPM:'Pre-University',MATRICULATION:'Pre-University',FOUNDATION:'Pre-University',DIPLOMA:'Vocational / Diploma',PRE_DIPLOMA:'Pre-University',CERTIFICATE:'Certificate'};

export function registerRoadmapRoutes(app,db,authenticate,allow,asyncRoute,activity) {
 const guards=[authenticate,allow('STUDENT')];
 const field=z.enum(ROADMAP_FIELDS).nullable().default(null);
 const where=userId=>({userId,decisionTrace:{path:'$.roadmapVersion',equals:ROADMAP_VERSION}});
 app.get('/api/student/pathways',...guards,asyncRoute(async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  const [pathways,careerAssessment]=await Promise.all([studentPathways(db),roadmapAssessment(db,req.user.id)]);
  res.json({pathways,careerAssessment});
 }));
 async function studentPathways(db){
  const [records,offerings]=await Promise.all([
   'educationPathway' in db ? db.educationPathway.findMany({
    where:{status:'ACTIVE'},orderBy:{pathwayId:'asc'},
    select:{id:true,pathwayId:true,name:true,type:true,description:true}
   }) : [],
   'programmeOffering' in db ? db.programmeOffering.findMany({
    where:{...referenceOfferingWhere,programme:{...referenceProgrammeWhere,level:{in:POST_SPM_LEVELS}}},
    include:{programme:offeringInclude.programme},orderBy:{id:'asc'}
   }) : [],
  ]);
  const byLevel=new Map();
  for(const row of offerings){
   const lvl=row.programme?.level;
   // Public catalogue visibility alone does not put a course in student scope.
   const fields=programmeFields(row.programme).filter(isActiveStudentField);
   if(!POST_SPM_LEVELS.includes(lvl)||!fields.length)continue;
   if(!byLevel.has(lvl))byLevel.set(lvl,{offeringIds:new Set(),programmes:new Map(),fields:new Set()});
   const bucket=byLevel.get(lvl);
   bucket.offeringIds.add(row.id);
   if(row.programme?.id&&!bucket.programmes.has(row.programme.id)){
    bucket.programmes.set(row.programme.id,{
     programmeId:row.programme.id,name:row.programme.name,
     code:row.programme.officialCode||null,
     provider:row.programme.university?.universityCode||row.programme.provider?.code||null
    });
   }
   for(const f of fields)bucket.fields.add(f);
  }
  const seenLevels=new Set();
  const pathways=records.map(r=>{
   const key=pathwayLevelKey(r);
   seenLevels.add(key);
   const stats=byLevel.get(key);
   return {
    id:r.pathwayId,pathwayId:r.pathwayId,bookmarkKey:'pathway-'+r.id,key,name:r.name,type:r.type,description:r.description||null,
    source:'DATABASE',
    programmeCount:stats?.programmes.size??0,
    offeringCount:stats?.offeringIds.size??0,
    supportedFields:stats?[...stats.fields]:[],
    examples:stats?[...stats.programmes.values()].slice(0,3):[]
   };
  });
  for(const lvl of POST_SPM_LEVELS){
   if(seenLevels.has(lvl)||!byLevel.has(lvl))continue;
   const stats=byLevel.get(lvl);
   pathways.push({
    id:lvl,pathwayId:null,bookmarkKey:'level-'+lvl,key:lvl,name:levelLabels[lvl]||lvl,type:levelTypes[lvl]||'Post-SPM',description:null,
    source:'CATALOGUE_LEVEL',
    programmeCount:stats.programmes.size,
    offeringCount:stats.offeringIds.size,
    supportedFields:[...stats.fields],
    examples:[...stats.programmes.values()].slice(0,3)
   });
  }
  return pathways;
 }
 registerBookmarks(app,db,guards,asyncRoute,studentPathways);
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
