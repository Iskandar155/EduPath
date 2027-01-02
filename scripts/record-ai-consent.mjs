// Trusted school verifier only. No web endpoint can create a verification.
import {readFileSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';
import {z} from 'zod';
import {consentRegistry,registrationGuardians} from '../server/studentConsent.js';

const db=new PrismaClient({log:[]});
try{
  const body=z.discriminatedUnion('action',[
    z.strictObject({action:z.literal('invite'),checks:z.unknown()}),
    z.strictObject({action:z.literal('confirmGuardian'),userId:z.number().int().positive(),checks:z.unknown()}),
    z.strictObject({action:z.literal('verify'),userId:z.number().int().positive(),proof:z.unknown()}),
    z.strictObject({action:z.literal('revoke'),userId:z.number().int().positive()})
  ]).parse(JSON.parse(readFileSync(0,'utf8')));
  const env=process.env;
  const registry=consentRegistry(env);
  const [row]=await db.$queryRaw`SELECT DATABASE() AS target`;
  if(!row.target || row.target!==env.DEEPSEEK_STUDENT_DATABASE ||
    new URL(env.DATABASE_URL).pathname!=='/'+row.target || env.DEEPSEEK_DEMO_ENABLED!=='false')throw Error();
  if(body.action==='invite'){
    if(!process.stdout.isTTY)throw Error();
    const code=registrationGuardians(env).issue(body.checks);
    process.stdout.write('Guardian only (10 minutes): '+code+'\n');
  }else{
  const user=await db.user.findUniqueOrThrow({where:{id:body.userId},select:{
    id:true,email:true,role:true,status:true,createdAt:true,sessionVersion:true,studentProfile:{select:{dateOfBirth:true}}
  }});
  if(body.action==='confirmGuardian')registrationGuardians(env).confirm(user,body.checks);
  else if(body.action==='verify')registry.verify(user,body.proof);
  else registry.revoke(user);
  console.log('Consent record updated.');
  }
}catch{
  console.error('No confirmation. Check target, private storage, proof and account; do not enable processing.');
  process.exitCode=1;
}finally{await db.$disconnect();}
