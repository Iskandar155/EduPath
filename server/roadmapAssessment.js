import {V2_VERSION,V2_FIELDS} from '../shared/assessmentV2.js';

// Read-only explanation input. Never feeds the academic classifier or ranking.
export async function roadmapAssessment(db,userId) {
 if(!db.assessmentAttempt)return {status:'UNAVAILABLE'};
 let attempt;
 try {attempt=await db.assessmentAttempt.findFirst({where:{userId,completedAt:{not:null},questionnaireVersion:V2_VERSION},orderBy:[{completedAt:'desc'},{id:'desc'}],select:{id:true,completedAt:true,questionnaireVersion:true,answers:true,analysis:true}});}
 catch(error){if(error.code==='P2021')return {status:'UNAVAILABLE'};throw error;}
 if(!attempt)return {status:'NOT_COMPLETED'};
 const source={attemptId:attempt.id,completedAt:attempt.completedAt};
 if(attempt.questionnaireVersion===V2_VERSION){
  const a=attempt.analysis;
  if(a?.version!==V2_VERSION||!Array.isArray(a.ranking)||a.ranking.length!==5||!Array.isArray(a.primaryTies)||!a.primaryTies.length||!a.primaryTies.every(f=>V2_FIELDS.includes(f))||!V2_FIELDS.every(f=>a.ranking.some(r=>r?.category===f&&Number.isInteger(r.score)&&r.score>=3&&r.score<=15&&Number.isInteger(r.rank)&&r.rank>=1&&r.rank<=5&&Number.isFinite(r.percentage)&&r.percentage>=20&&r.percentage<=100)))return {...source,version:V2_VERSION,status:'UNAVAILABLE'};
  return {...source,version:V2_VERSION,status:'COMPLETED',primaryTies:a.primaryTies,ranking:a.ranking.map(({category,score,rank,percentage,tied})=>({category,score,rank,percentage,tied})),skills:[],activities:[]};
 }
 return {...source,status:'NOT_COMPLETED'};
}
