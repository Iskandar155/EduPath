// Dedicated local HTTPS origin. Never publish Vite, the API port or Ollama.
import 'dotenv/config';
import {createServer} from 'node:https';
import {randomBytes} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';
import {PrismaClient} from '@prisma/client';
import {localStudents} from '../server/studentConsent.js';

const env=process.env;
if(env.NODE_ENV&&env.NODE_ENV!=='development'||env.RAILWAY_ENVIRONMENT_ID||
   env.DEEPSEEK_STUDENT_ENABLED==='true'||env.DEEPSEEK_DEMO_ENABLED==='true'||
   env.EDUPATH_EXHIBITION==='true'||env.AUTH_TRUSTED_PROXIES)throw Error('Use a local development environment only');
const home=join(env.LOCALAPPDATA,'EduPath-FYP');
const consent=join(home,'consent');
const host=process.argv[2]||'127.0.0.1';
const privateIP=ip=>isIPv4(ip)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const link=Object.values(networkInterfaces()).flat().find(info=>info.address===host);
if(!link||host!=='127.0.0.1'&&!privateIP(host))throw Error('Select a local private interface');
const subnet=ip=>ip.split('.').map((s,i)=>Number(s)&Number(link.netmask.split('.')[i])).join('.');
const pairing=join(home,'phone.json');
const valid=ip=>typeof ip==='string'&&privateIP(ip)&&ip!==host&&subnet(ip)===subnet(host);
function paired(ip){
  if(!valid(ip))return false;
  try{
    const row=JSON.parse(readFileSync(pairing,'utf8'));
    return row.host===host&&row.phone===ip&&row.until>Date.now();
  }catch{return false;}
}
const origin='https://'+host+':8443';
Object.assign(env,{NODE_ENV:'development',EDUPATH_LOCAL_STUDENTS:'true',EDUPATH_LOCAL_OLLAMA:'true',
  DEEPSEEK_DEMO_ENABLED:'false',DEEPSEEK_STUDENT_DATABASE:'edupath',DEEPSEEK_CONSENT_DIR:consent,
  COURSE_RECOMMENDATION_PREVIEW_ENABLED:'true',CLIENT_ORIGIN:origin});
delete env.DEEPSEEK_API_KEY;
localStudents(env);
mkdirSync(consent,{recursive:true,mode:0o700});
if(process.argv[3]==='pair'){
  const phone=process.argv[4];
  if(phone&&!valid(phone))throw Error('Select a single phone on the same LAN');
  writeFileSync(pairing,JSON.stringify({host,phone,until:Date.now()+8*3600000}),{mode:0o600});
  console.log(phone?'One phone allowed for this test session.':'Phone access disabled.');
}else if(process.argv[3]==='verify'){
  await import('./record-ai-consent.mjs');
}else{
  const db=new PrismaClient({log:[]});
  const [row]=await db.$queryRaw`SELECT DATABASE() AS target`;
  if(row.target!==env.DEEPSEEK_STUDENT_DATABASE)throw Error('Database mismatch');
  const tags=await fetch('http://127.0.0.1:11434/api/tags',{redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!(await tags.json()).models.some(m=>m.name==='deepseek-r1:7b'))throw Error('Local R1 model missing');
  const {createApp}=await import('../server/index.js');
  // Sessions are private to this run, never interchangeable with Laragon.
  const app=createApp(db,{jwtSecret:randomBytes(48).toString('base64url')});
  const server=createServer({minVersion:'TLSv1.2',pfx:readFileSync(join(home,'server.pfx'))},(req,res)=>{
    if((req.socket.remoteAddress!==host&&!paired(req.socket.remoteAddress))||req.headers.host!==host+':8443'||
       (req.headers.origin!==undefined&&req.headers.origin!==origin)){
      res.writeHead(403).end();return;
    }
    app(req,res);
  });
  server.listen(8443,host,()=>{
    writeFileSync(pairing,'{}',{mode:0o600});
    console.log('Local EduPath:',origin,'Laptop only until paired');
  });
  server.once('close',()=>db.$disconnect());
  for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>server.close());
}
