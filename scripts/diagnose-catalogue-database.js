// Read-only instance/schema diagnostics. No credentials or student rows logged.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient,Prisma} from '@prisma/client';
const db=new PrismaClient();
try{
 const instance=await db.$queryRaw`SELECT DATABASE() AS db, @@version AS version, @@port AS port, @@datadir AS datadir, @@lower_case_table_names AS lowerCaseTableNames`;
 const tables=await db.$queryRaw`SELECT TABLE_SCHEMA AS db, TABLE_NAME AS name, TABLE_ROWS AS estimatedRows FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME`;
 const checks=[];
 for(const model of Prisma.dmmf.datamodel.models){
  try{const count=await db[model.name[0].toLowerCase()+model.name.slice(1)].count();checks.push({model:model.name,count});}
  catch(e){checks.push({model:model.name,error:e.code,table:e.meta?.table||null});}
 }
 const report={checkedAt:new Date().toISOString(),instance,tables,checks,readOnly:true};
 const json=JSON.stringify(report,(_,v)=>typeof v==='bigint'?Number(v):v,2);
 await fs.writeFile('docs/catalogue-finalisation-2026-11-17/database-current-diagnostic.json',json);console.log(json);
}finally{await db.$disconnect();}
