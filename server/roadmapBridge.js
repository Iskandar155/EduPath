import {randomUUID,timingSafeEqual} from 'node:crypto';
import express from 'express';
import {z} from 'zod';

// A worker never receives an arbitrary prompt, model, URL, user or DB identifier.
const option=z.strictObject({
  id:z.number().int().min(1).max(72),
  level:z.string().regex(/^[A-Z0-9_]{1,48}$/).optional(),
  title:z.string().max(100).optional(),
  evidence:z.enum(['GENERAL','PARTIAL','UNVERIFIED']).optional(),
  reasons:z.array(z.enum(['FIELD','EVIDENCE'])).min(1).max(2)
});
const list=z.array(option).max(24);
export const workerInput=z.strictObject({
  field:z.enum(['COMPUTING','ICT','ENGINEERING','BUSINESS_STUDIES','ACCOUNTING']),
  mode:z.enum(['ASSESSMENT','MANUAL']),
  options:z.strictObject({packages:list,post:list,degrees:list})
});
export const workerNotice='fyp-worker-1';
export const workerPath='/api/roadmap-worker';
const unavailable=()=>Object.assign(Error('Worker unavailable'),{code:'AI_NETWORK',status:503});

// One application replica; no job data is persisted. A lost lease fails the
// request, never dispatches it to another provider or silently retries a job.
export function installBridge(app,env,timeout=90000){
  if(env.EDUPATH_ROADMAP_WORKER!=='true')return null;
  const token=env.EDUPATH_WORKER_TOKEN;
  // Report only setting names. Never log credentials or silently enable AI.
  const required={EDUPATH_EXHIBITION:'true',DEEPSEEK_STUDENT_ENABLED:'true',
    DEEPSEEK_DEMO_ENABLED:'false',EDUPATH_RAILWAY_STUDENTS:'true'};
  const conflicts=Object.keys(required).filter(key=>env[key]!==required[key]);
  for(const key of ['DEEPSEEK_MINOR_LIVE_ENABLED','EDUPATH_LOCAL_OLLAMA','EDUPATH_INITIALIZE_LEDGER']){
    if(env[key]==='true')conflicts.push(key);
  }
  if(!/^[a-zA-Z0-9_-]{43}$/.test(token||'')||[env.JWT_SECRET,env.DEEPSEEK_API_KEY].includes(token))
    conflicts.push('EDUPATH_WORKER_TOKEN');
  if(conflicts.length)throw Error('Invalid worker configuration: '+conflicts.join(', '));
  const expected=Buffer.from('Bearer '+token);
  const jobs=new Map();
  let waiter,lastContact=0;
  const router=express.Router();
  router.use((req,res,next)=>{
    const got=Buffer.from(req.headers.authorization||'');
    if(req.headers.origin!==undefined||got.length!==expected.length||!timingSafeEqual(got,expected))
      return res.status(401).end();
    next();
  });
  router.post('/claim',(req,res)=>{
    if(waiter)return res.status(409).end();
    lastContact=Date.now();
    const timer=setTimeout(()=>res.status(204).end(),20000);
    function clear(){
      clearTimeout(timer);
      if(waiter===deliver){waiter=null;lastContact=Date.now();}
    }
    function deliver(){
      if(res.destroyed||res.writableEnded)return clear();
      for(const [id,job] of jobs){
        if(job.claimed)continue;
        let allowed=false;
        try{allowed=job.authorized();}catch{ /* unreadable consent fails closed */ }
        if(!allowed||job.expires<=Date.now()){job.finish();continue;}
        clear();
        job.claimed=true;
        return res.json({id,input:job.input,expires:job.expires});
      }
    }
    res.once('close',clear);
    waiter=deliver;
    deliver();
  });
  router.post('/result',express.json({limit:'4kb'}),(req,res)=>{
    const {id,picks}=req.body||{};
    const job=jobs.get(id);
    if(!job?.claimed||job.expires<=Date.now())return res.status(409).end();
    lastContact=Date.now();
    job.finish(picks);
    res.status(204).end();
  });
  app.use(workerPath,router);
  return (payload,authorized)=>new Promise((resolve,reject)=>{
    const input=workerInput.parse(payload);
    if(jobs.size>=3||(!waiter&&!jobs.size&&Date.now()-lastContact>3000))return reject(unavailable());
    const id=randomUUID();
    const timer=setTimeout(()=>finish(),timeout);
    function finish(picks){
      jobs.delete(id);
      clearTimeout(timer);
      if(picks)resolve(picks);
      else reject(unavailable());
    }
    jobs.set(id,{input,expires:Date.now()+timeout,authorized,finish,claimed:false});
    waiter?.();
  });
}
