import 'dotenv/config';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {QUESTIONS} from '../shared/assessment.js';
import {assessmentRecommendation} from '../server/assessmentRoutes.js';
import {orderedRecommendations} from '../server/recommendationQueries.js';
const db=new PrismaClient(),rollback=new Error('ROLLBACK_DIAGNOSTIC');
try{
 await db.$transaction(async tx=>{
  const traced=new Proxy(tx,{get(target,key){const model=target[key];if(!model?.findMany)return model;return new Proxy(model,{get(m,method){const fn=m[method];if(typeof fn!=='function')return fn;return async args=>{try{return await fn.call(m,args);}catch(e){console.error('Failed operation',String(key)+'.'+String(method),'select',Object.keys(args?.select||{}),'orderBy',JSON.stringify(args?.orderBy||null));throw e;}};}});}});
  const user=await tx.user.findFirst({where:{role:'STUDENT',status:'ACTIVE'}}),id=randomUUID();
  const answers=Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options.find(o=>o.category==='TECHNOLOGY').id]]));
  await assessmentRecommendation(traced,user.id,{id,userId:user.id,answers,completedAt:new Date()});
  console.log('Generation PASS');
  const rows=await orderedRecommendations(traced,{where:{userId:user.id,decisionTrace:{path:'$.assessmentAttemptId',equals:id}}});
  console.log('Read PASS',rows.length);throw rollback;
 },{timeout:120000}).catch(e=>{if(e!==rollback)throw e;});
}catch(e){console.error(e.message.includes('Out of sort memory')?'MYSQL_SORT_MEMORY':e.constructor.name);process.exitCode=1;}finally{await db.$disconnect();}
