import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {offeringInclude} from '../server/catalogue.js';
import {referenceOfferingWhere} from '../server/catalogueVisibility.js';
const db=new PrismaClient();
try{
 for(const [label,include]of [['full',offeringInclude],['programme',{programme:{include:{provider:true,university:true}}}],['requirements',{requirements:{orderBy:{id:'asc'}}}],['unsortedRequirements',{requirements:true}]]){
  try{const rows=await db.programmeOffering.findMany({where:referenceOfferingWhere,include,orderBy:{id:'asc'}});console.log(label,'PASS',rows.length);}catch(e){console.log(label,'FAIL',e.message.includes('Out of sort memory')?'MYSQL_SORT_MEMORY':e.constructor.name);}
 }
}finally{await db.$disconnect();}
