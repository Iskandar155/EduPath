import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {z} from 'zod';
import {createDeepSeek} from '../server/deepseek.js';
import {workerInput,workerPath} from '../server/roadmapBridge.js';

const origin='https://edupath-production-de03ddf3.up.railway.app';
const token=readFileSync(0,'utf8').trim();
if(!/^[A-Za-z0-9_-]{43}$/.test(token)||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0')
  throw Error('Check private worker configuration');
const engine=createDeepSeek({env:{EDUPATH_LOCAL_OLLAMA:'true'},timeout:75000});
const job=z.strictObject({id:z.uuidv4(),expires:z.number().int(),input:workerInput});
async function post(path,body){
  const res=await fetch(origin+workerPath+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if([401,403].includes(res.status)){
    console.error('Worker authentication rejected; check pairing secret.');
    process.exit(1);
  }
  if(!res.ok)throw Error('Worker service unavailable');
  return res;
}
let backoff=1000;
for(;;){
  try{
    const res=await post('/claim');
    if(res.status===204){backoff=1000;continue;}
    const {id,expires,input}=job.parse(await res.json());
    let picks=null;
    const start=Date.now();
    if(start<expires){
      try{picks=await engine.infer(input);}catch{ /* never log provider data */ }
    }
    await post('/result',{id,picks});
    console.log(picks?'Ranking returned':'Ranking unavailable',Date.now()-start,'ms');
    backoff=1000;
  }catch{
    console.error('Connection or job unavailable. Waiting to reconnect.');
    await delay(backoff);
    backoff=Math.min(30000,backoff*2);
  }
}
