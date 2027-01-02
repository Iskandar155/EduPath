import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {workerNotice} from './roadmapBridge.js';
import {guardianWorker,workerGuardianVersion,workerPolicy} from './guardianNotice.js';
import {emailSchema} from './validation.js';
import {closeSync,constants,fsyncSync,openSync,readFileSync,writeFileSync,renameSync,statSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {z} from 'zod';
import {guardianPath,guardianVersion as childVersion,ollamaVersion} from './guardianNotice.js';

const reference=z.uuidv4();
const date=z.iso.datetime();
const notice=z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/);
const receipt=z.strictObject({
  id:reference, binding:z.string().regex(/^[a-f0-9]{64}$/), notice, approval:reference.nullable(),
  kind:z.enum(['PERSONAL','GUARDIAN']), evidence:reference, verifier:reference,
  verifiedAt:date, expiresAt:date,hostingClearance:reference.optional(),
  digitalConsent:z.strictObject({status:z.literal('GRANTED'),at:date,notice}).optional()
});
const proof=z.strictObject({
  verifiedBirthDate:z.iso.date(), identityChecked:z.literal(true),
  notice, evidence:reference, verifier:reference, expiresAt:date,
  permission:z.discriminatedUnion('kind',[
    z.strictObject({kind:z.literal('PERSONAL'),adultSigned:z.literal(true)}),
    z.strictObject({kind:z.literal('GUARDIAN'),guardianIdentityChecked:z.literal(true),
      parentalResponsibilityChecked:z.literal(true),guardianSigned:z.literal(true),
      termsReviewedTogether:z.literal(true),localMatchingOnly:z.literal(true),hostingClearance:reference})
  ])
});
const verifiedProof=proof.extend({
  permission:z.discriminatedUnion('kind',[
    z.strictObject({kind:z.literal('PERSONAL'),adultSigned:z.literal(true)}),
    z.strictObject({kind:z.literal('GUARDIAN'),guardianIdentityChecked:z.literal(true),
      parentalResponsibilityChecked:z.literal(true),guardianSigned:z.literal(true),
      termsReviewedTogether:z.literal(true),overseasProcessingAuthorized:z.literal(true),
      deepSeekRankingAuthorized:z.literal(true).optional()})
  ])
});
function birth(user){
  const value=user.studentProfile?.dateOfBirth;
  return value instanceof Date && Number.isFinite(value.getTime()) && value.getTime()<Date.now()
    ? value.toISOString().slice(0,10) : null;
}
// Profile dates are calendar dates stored at UTC midnight. Compare against
// the Malaysian calendar day, not the server's UTC time or browser clock.
const malaysiaDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'});
function reached(day,years){
  const anniversary=new Date(day);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear()+years);
  return malaysiaDay.format(Date.now())>=anniversary.toISOString().slice(0,10);
}
export function consentKind(user){
  const day=birth(user);
  return day ? (reached(day,18)?'PERSONAL':'GUARDIAN') : null;
}
const kind=consentKind;
function writeOnce(path,row){
  const fd=openSync(path,'wx',0o600);
  try {writeFileSync(fd,JSON.stringify(row));fsyncSync(fd);} finally {closeSync(fd);}
}
function read(path){
  try{
    const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
    try{
      const record=JSON.parse(readFileSync(fd,'utf8'));
      if(!record||typeof record!=='object')throw Error('Invalid consent record');
      return record;
    }finally{closeSync(fd);}
  }catch(e){if(e.code==='ENOENT')return null;throw e;}
}

// Exhibition declarations are separate from independently verified receipts.
function exhibitionConsent(dir,database,version,url,ollama=false){
  const worker=version===workerNotice;
  const schema=z.strictObject({id:reference,binding:z.string(),notice,acceptedAt:date,
    adultConfirmed:z.literal(true),[worker?'workerConsent':ollama?'localConsent':'overseasConsent']:z.literal(true),withdrawnAt:date.nullable()});
  const file=user=>join(dir,(worker?'worker-adult-':ollama?'ollama-adult-':'exhibition-')+z.number().int().positive().parse(user.id)+'.json');
  const binding=user=>createHash('sha256').update(JSON.stringify([
    database,user.id,user.createdAt.toISOString(),user.sessionVersion,birth(user),version,url
  ])).digest('hex');
  function status(user){
    const base=worker?{exhibition:true,worker:true}:ollama?{ollama:true}:{exhibition:true};
    if(user.role!=='STUDENT'||user.status!=='ACTIVE')return {...base,state:'UNAVAILABLE'};
    const ageGroup=kind(user);
    if(!ageGroup)return {...base,state:'BIRTH_REQUIRED'};
    if(ageGroup==='GUARDIAN')return {...base,state:'INELIGIBLE'};
    const row=schema.nullable().parse(read(file(user)));
    if(row&&!row.withdrawnAt&&row.notice===version&&row.binding===binding(user))
      return {...base,state:'ACTIVE',id:row.id};
    return {...base,state:'CONFIRM'};
  }
  return {status,notice:version,url,
    active(user){const s=status(user);return s.state==='ACTIVE'?s.id:null;},
    choose(user,id,action){
      const state=status(user);
      const at=new Date().toISOString();
      let row;
      if(action==='declare'&&state.state==='CONFIRM'){
        row={id:randomUUID(),binding:binding(user),notice:version,acceptedAt:at,
          adultConfirmed:true,[worker?'workerConsent':ollama?'localConsent':'overseasConsent']:true,withdrawnAt:null};
      }else if(action==='withdraw'&&state.state==='ACTIVE'&&state.id===id){
        row={...read(file(user)),withdrawnAt:at};
      }else throw Object.assign(Error('Consent changed'),{status:409});
      const temp=join(dir,randomUUID()+'.new');
      writeOnce(temp,schema.parse(row));
      renameSync(temp,file(user));
      return status(user);
    }
  };
}

export const registrationConsent=z.strictObject({
  code:z.string().regex(/^[a-f0-9]{24}$/),notice:z.literal(childVersion),
  reviewedTogether:z.literal(true),authorizeOverseasRanking:z.literal(true)
});
export const localRegistrationConsent=registrationConsent.omit({authorizeOverseasRanking:true})
  .extend({notice:z.literal(ollamaVersion),authorizeLocalRanking:z.literal(true)});
export const workerRegistrationConsent=env=>registrationConsent.omit({authorizeOverseasRanking:true,code:true})
  .extend({notice:z.literal(workerPolicy(env).version),authorizeWorkerRanking:z.literal(true)});

export function localStudents(env){
  if(env.EDUPATH_LOCAL_STUDENTS!=='true')return false;
  const db=new URL(env.DATABASE_URL);
  if(env.EDUPATH_LOCAL_OLLAMA!=='true'||!['development','test'].includes(env.NODE_ENV)||
     env.RAILWAY_ENVIRONMENT_ID||env.EDUPATH_RAILWAY_STUDENTS==='true'||env.EDUPATH_RAILWAY_DEMO==='true'||
     env.DEEPSEEK_STUDENT_ENABLED==='true'||env.DEEPSEEK_DEMO_ENABLED==='true'||env.EDUPATH_EXHIBITION==='true'||
     env.DEEPSEEK_MINOR_LIVE_ENABLED==='true'||db.protocol!=='mysql:'||!['localhost','127.0.0.1'].includes(db.hostname)||
     !/^[a-zA-Z0-9_]{1,64}$/.test(env.DEEPSEEK_STUDENT_DATABASE)||
     db.pathname!=='/'+env.DEEPSEEK_STUDENT_DATABASE)throw Error('Invalid local Student configuration');
  return true;
}

// Hosted Ollama: the browser can only submit a pending declaration.
// Only an independent operator can attest to the guardian's identity and authority.
export function registrationGuardians(env){
  const ollama=localStudents(env);
  const worker=guardianWorker(env);
  const version=ollama?ollamaVersion:childVersion;
  if(!worker&&!ollama&&(env.DEEPSEEK_STUDENT_ENABLED!=='true'||env.DEEPSEEK_MINOR_LIVE_ENABLED!=='true'||
     env.DEEPSEEK_DEMO_ENABLED!=='false'||env.EDUPATH_EXHIBITION==='true'))return null;
  const registry=consentRegistry(env);
  const challenge=(code,email,dob)=>join(env.DEEPSEEK_CONSENT_DIR,'invite-'+
    createHash('sha256').update(JSON.stringify([code,email,dob,version,env.CLIENT_ORIGIN,
      env.DEEPSEEK_STUDENT_DATABASE,env.EDUPATH_MINOR_MIN_AGE])).digest('hex'));
  const eligible=dob=>{
    const user={role:'STUDENT',status:'ACTIVE',studentProfile:{dateOfBirth:new Date(dob)}};
    return kind(user)==='GUARDIAN'&&(ollama||reached(dob,Number(env.EDUPATH_MINOR_MIN_AGE)));
  };
  const evidenceSchema=z.strictObject({verifier:reference,evidence:reference,expiresAt:date});
  if(worker)return {
    claim(_email,dob,input){
      const form=workerRegistrationConsent(env).parse(input);
      if(!dob||!eligible(dob))return null;
      return user=>registry.requestGuardian(user,dob,form);
    },
    confirm(user,input,review){
      const checks=evidenceSchema.extend({
        email:emailSchema,verifiedBirthDate:z.iso.date(),identityChecked:z.literal(true),
        guardianIdentityChecked:z.literal(true),parentalResponsibilityChecked:z.literal(true),
        guardianConfirmedInPerson:z.literal(true),notice:z.literal(workerPolicy(env).version)
      }).parse(input);
      if(checks.email!==user.email||checks.verifiedBirthDate!==birth(user)||!eligible(checks.verifiedBirthDate))
        throw Error('Guardian verification mismatch');
      registry.confirmGuardian(user,checks,review);
    }
  };
  return {
    issue(input){
      const {email,verifiedBirthDate,...evidence}=evidenceSchema.extend({
        email:emailSchema,verifiedBirthDate:z.iso.date(),identityChecked:z.literal(true),
        guardianIdentityChecked:z.literal(true),parentalResponsibilityChecked:z.literal(true)
      }).parse(input);
      if(!eligible(verifiedBirthDate)||Date.parse(evidence.expiresAt)<=Date.now())throw Error('Ineligible');
      const code=randomBytes(12).toString('hex');
      writeOnce(challenge(code,email,verifiedBirthDate),{...evidence,issuedAt:Date.now()});
      return code;
    },
    claim(email,dob,input){
      const {code}=(ollama?localRegistrationConsent:registrationConsent).parse(input);
      if(!dob||!eligible(dob))return null;
      const path=challenge(code,email,dob);
      const invitation=read(path);
      if(!invitation||!Number.isSafeInteger(invitation.issuedAt)||invitation.issuedAt>Date.now()||
        Date.now()-invitation.issuedAt>=600000||!(Date.parse(invitation.expiresAt)>Date.now()))return null;
      const {identityChecked,guardianIdentityChecked,parentalResponsibilityChecked,verifier,evidence,expiresAt}=invitation;
      const at=new Date(Date.now()).toISOString();
      try{writeOnce(path+'.used',{at});}catch(error){if(error.code==='EEXIST')return null;throw error;}
      return user=>registry.verify(user,{
        verifiedBirthDate:dob,identityChecked,notice:version,evidence,verifier,expiresAt,
        permission:{kind:'GUARDIAN',guardianIdentityChecked,parentalResponsibilityChecked,
          guardianSigned:true,termsReviewedTogether:input.reviewedTogether,
          ...(ollama?{localOllamaAuthorized:input.authorizeLocalRanking}:
            {overseasProcessingAuthorized:input.authorizeOverseasRanking,deepSeekRankingAuthorized:true})}
      },at);
    }
  };
}

export function consentRegistry(env){
  const dir=env.DEEPSEEK_CONSENT_DIR, database=env.DEEPSEEK_STUDENT_DATABASE;
  if(localStudents(env)){
    if(!isAbsolute(dir||'')||!statSync(dir).isDirectory())throw Error('Missing local consent directory');
    const adults=exhibitionConsent(dir,database,ollamaVersion,guardianPath,true);
    const children=verifiedConsent({...env,DEEPSEEK_NOTICE_URL:guardianPath},dir,database,ollamaVersion,false,false,true);
    const registry=user=>kind(user)==='GUARDIAN'?children:adults;
    return {notice:ollamaVersion,url:guardianPath,
      status:user=>({...registry(user).status(user),ollama:true}),
      active:user=>registry(user).active(user),
      choose(user,id,action){registry(user).choose(user,id,action);return this.status(user);},
      verify:children.verify,revoke:children.revoke};
  }
  const url=new URL(env.DEEPSEEK_NOTICE_URL);
  if(!isAbsolute(dir||'')||!statSync(dir).isDirectory()||!database ||
     url.protocol!=='https:'||url.username||url.password||url.search||url.hash)
    throw Error('Invalid consent configuration');
  const version=notice.parse(env.DEEPSEEK_NOTICE_VERSION);
  if(env.DEEPSEEK_MINOR_LIVE_ENABLED==='true'){
    // A local declaration or a pre-existing verified receipt is never an
    // authorization to send a minor's planning request outside EduPath.
    const childUrl=new URL(guardianPath,env.CLIENT_ORIGIN);
    if(childVersion===version||childUrl.protocol!=='https:'||childUrl.origin!==env.CLIENT_ORIGIN||
       childUrl.href===url.href)throw Error('Separate minor AI permission and notice required');
    const adults=consentRegistry({...env,DEEPSEEK_MINOR_LIVE_ENABLED:'false'});
    const children=verifiedConsent({...env,DEEPSEEK_NOTICE_URL:childUrl.href},dir,database,childVersion,false,true);
    const registry=user=>kind(user)==='GUARDIAN'?children:adults;
    return {
      ...adults,
      status(user){
        if(registry(user)===adults)return adults.status(user);
        return {...children.status(user),externalGuardian:true,notice:childVersion,url:childUrl.href};
      },
      active:user=>registry(user).active(user),
      choose(user,id,action){
        registry(user).choose(user,id,action);
        return this.status(user);
      },
      verify(user,input,at){registry(user).verify(user,input,at);},
      revoke(user){registry(user).revoke(user);}
    };
  }
  if(env.EDUPATH_EXHIBITION==='true'){
    if(version!=='fyp-adult-2')throw Error('Invalid adult exhibition settings');
    const adults=exhibitionConsent(dir,database,env.EDUPATH_ROADMAP_WORKER==='true'?workerNotice:version,env.DEEPSEEK_NOTICE_URL);
    const worker=guardianWorker(env);
    const local=worker?verifiedConsent({...env,DEEPSEEK_NOTICE_URL:new URL(guardianPath,env.CLIENT_ORIGIN).href},
      dir,database,workerPolicy(env).version,false):verifiedConsent(env,dir,database,'local-guardian-1',true);
    const registry=user=>kind(user)==='GUARDIAN'?local:adults;
    return {
      ...adults,
      status(user){
        if(registry(user)===adults)return adults.status(user);
        return {...local.status(user),...(worker?{worker:true,workerGuardian:true}:{localOnly:true}),notice:local.notice,url:local.url};
      },
      active:user=>registry(user).active(user),
      choose(user,id,action){
        registry(user).choose(user,id,action);
        return this.status(user);
      },
      verify:local.verify,revoke:local.revoke,
      ...(worker&&{requestGuardian:local.requestGuardian,confirmGuardian:local.confirmGuardian,
        rejectGuardian:local.rejectGuardian})
    };
  }
  return verifiedConsent(env,dir,database,version,false);
}

const ollamaProof=proof.extend({permission:z.strictObject({kind:z.literal('GUARDIAN'),
  guardianIdentityChecked:z.literal(true),parentalResponsibilityChecked:z.literal(true),
  guardianSigned:z.literal(true),termsReviewedTogether:z.literal(true),localOllamaAuthorized:z.literal(true)})});
function verifiedConsent(env,dir,database,version,localOnly,externalGuardian=false,ollama=false){
  const worker=guardianWorker(env)&&version===workerPolicy(env).version;
  // An adult receipt may stand on its own. Never manufacture a review ID.
  const approval=!localOnly&&!externalGuardian&&env.DEEPSEEK_PRIVACY_APPROVAL ? reference.parse(env.DEEPSEEK_PRIVACY_APPROVAL) : null;
  const approvalFor=user=>kind(user)==='GUARDIAN'?null:approval;
  // Age 15 is opt-in for the authenticated self-hosted worker only.
  const minimumAge=!ollama&&!localOnly&&(externalGuardian||env.EDUPATH_MINOR_MIN_AGE)
    ? z.enum(worker?['15','16','17']:['16','17']).transform(Number).parse(env.EDUPATH_MINOR_MIN_AGE) : null;
  const guardianAllowed=user=>ollama||localOnly||(minimumAge!==null&&!!birth(user)&&reached(birth(user),minimumAge));
  const account=user=>join(dir,(worker?'worker-guardian-':ollama?'ollama-guardian-':externalGuardian?'live-guardian-':localOnly?'local-guardian-':'')+z.number().int().positive().parse(user.id)+'.json');
  const marker=(id,action)=>join(dir,reference.parse(id)+'.'+action);
  const binding=(user,scope=version,floor=minimumAge)=>createHash('sha256').update(JSON.stringify([
    externalGuardian?'deepseek-guardian-v2':'deepseek-roadmap-v1',database,user.id,user.createdAt.toISOString(),user.sessionVersion,
    birth(user),scope,env.DEEPSEEK_NOTICE_URL,approvalFor(user),kind(user)==='GUARDIAN'?[null,floor]:null
  ])).digest('hex');
  const pendingFile=user=>join(dir,'request-'+binding(user)+'.json');
  function pending(user){
    if(!worker||kind(user)!=='GUARDIAN'||!guardianAllowed(user))return null;
    const row=read(pendingFile(user));
    if(!row||row.state!=='PENDING'||row.notice!==version||row.binding!==binding(user)||
      !date.safeParse(row.at).success||Date.parse(row.at)>Date.now()||Date.now()-Date.parse(row.at)>=86400000||
      read(marker(row.id,'closed')))return null;
    workerRegistrationConsent(env).parse(row.form);
    return row;
  }
  function current(user){
    if(user.role!=='STUDENT'||user.status!=='ACTIVE'||!kind(user)||
       (kind(user)==='GUARDIAN'&&!guardianAllowed(user)))return null;
    const raw=read(account(user));
    if(!raw)return null;
    const r=receipt.parse(raw);
    if(worker&&r.digitalConsent?.notice!==r.notice)return null;
    // Only the age heading changed. Retain the original age and binding
    // for older worker permissions, never a different processing purpose.
    const prior=worker&&minimumAge===15&&r.notice===workerGuardianVersion&&
      [16,17].some(age=>reached(birth(user),age)&&r.binding===binding(user,workerGuardianVersion,age));
    if((localOnly&&!r.hostingClearance)||(!prior&&(r.binding!==binding(user)||r.notice!==version))||r.kind!==kind(user)||r.approval!==approvalFor(user)||
       Date.parse(r.verifiedAt)>Date.now()||Date.parse(r.expiresAt)<=Date.now()||
       read(marker(r.id,'withdrawn'))!==null)return null;
    return r;
  }
  function status(user){
    if(user.role!=='STUDENT'||user.status!=='ACTIVE')return {state:'UNAVAILABLE'};
    if(!birth(user))return {state:'BIRTH_REQUIRED'};
    if(kind(user)==='GUARDIAN'&&!guardianAllowed(user))return {state:'MINOR_UNAVAILABLE'};
    const r=current(user);
    const request=!r&&pending(user);
    if(request)return {state:'GUARDIAN_PENDING',id:request.id,submittedAt:request.at};
    if(!r)return kind(user)==='GUARDIAN'?{state:'GUARDIAN_REQUIRED'}:{state:'UNVERIFIED'};
    const opt=read(marker(r.id,'accepted'));
    return {state:opt?.id===r.id&&opt.notice===r.notice&&date.safeParse(opt.at).success?'ACTIVE':'VERIFIED',
      kind:r.kind,id:r.id,expiresAt:r.expiresAt};
  }
  function withdraw(id,actor){
    const path=marker(id,'withdrawn');
    if(read(path)===null)writeOnce(path,{id,actor,at:new Date(Date.now()).toISOString()});
  }
  const registry={
    status, notice:version, url:env.DEEPSEEK_NOTICE_URL+(localOnly?'#local':''),
    active(user){
      try{const s=status(user);return s.state==='ACTIVE'?s.id:null;}catch{return null;}
    },
    choose(user,id,action){
      if(action==='withdraw'&&pending(user)?.id===id&&id){
        writeOnce(marker(id,'closed'),{at:new Date().toISOString(),action:'cancel'});
        return status(user);
      }
      const r=current(user);
      if(!r||id!==r.id)throw Object.assign(Error('Consent changed'),{status:409});
      if(action==='withdraw')withdraw(id,'student');
      else if(action==='accept'&&status(user).state==='VERIFIED')
        writeOnce(marker(id,'accepted'),{id,notice:r.notice,at:new Date(Date.now()).toISOString()});
      else throw Object.assign(Error('Invalid consent choice'),{status:409});
      return status(user);
    },
    // A worker receipt requires the private confirmation path below.
    verify(user,input,at){
      if(worker&&!at)throw Error('Digital guardian consent required');
      const p=(worker?proof.extend({permission:ollamaProof.shape.permission.omit({localOllamaAuthorized:true})
        .extend({workerRankingAuthorized:z.literal(true)})}):ollama?ollamaProof:localOnly?proof:verifiedProof).parse(input);
      if(externalGuardian&&!p.permission.deepSeekRankingAuthorized)throw Error('DeepSeek permission required');
      if(localOnly&&p.permission.kind!=='GUARDIAN')throw Error('Guardian permission required');
      if(user.role!=='STUDENT'||user.status!=='ACTIVE'||p.notice!==version||
         p.verifiedBirthDate!==birth(user)||kind(user)!==p.permission.kind||
         (p.permission.kind==='GUARDIAN'&&!guardianAllowed(user))||Date.parse(p.expiresAt)<=Date.now())
        throw Error('Verification mismatch');
      const row=receipt.parse({id:randomUUID(),binding:binding(user),notice:version,approval:approvalFor(user),
        ...((worker||externalGuardian||ollama)&&at&&{digitalConsent:{status:'GRANTED',at,notice:version}}),
        ...(localOnly&&{hostingClearance:p.permission.hostingClearance}),
        kind:p.permission.kind,evidence:p.evidence,verifier:p.verifier,
        verifiedAt:new Date(Date.now()).toISOString(),expiresAt:p.expiresAt});
      const temp=marker(row.id,'new');
      writeOnce(temp,row);
      renameSync(temp,account(user));
    },
    revoke(user){
      const request=pending(user);
      if(request)return writeOnce(marker(request.id,'closed'),{at:new Date().toISOString(),action:'cancel'});
      const r=receipt.parse(read(account(user)));
      withdraw(r.id,'operator');
    }
  };
  if(worker){
    registry.requestGuardian=(user,dob,form)=>{
      if(birth(user)!==dob||status(user).state!=='GUARDIAN_REQUIRED')throw Error('Guardian request unavailable');
      const id=randomUUID(),temp=marker(id,'new');
      writeOnce(temp,{id,state:'PENDING',binding:binding(user),notice:version,at:new Date(Date.now()).toISOString(),
        form:workerRegistrationConsent(env).parse(form)});
      renameSync(temp,pendingFile(user));
    };
    function closeReview(user,action,review){
      const request=pending(user);
      const stale=()=>Object.assign(Error('Guardian request changed'),{status:409});
      if(!request||status(user).state!=='GUARDIAN_PENDING'||(review&&request.id!==review.requestId))throw stale();
      try{
        writeOnce(marker(request.id,'closed'),{at:new Date().toISOString(),action,
          ...(review&&{review,notice:version,submittedAt:request.at,studentId:user.id})});
      }catch(error){if(error.code==='EEXIST')throw stale();throw error;}
      return request;
    }
    registry.rejectGuardian=(user,review)=>closeReview(user,'reject',review);
    registry.confirmGuardian=(user,checks,review)=>{
      if(Date.parse(checks.expiresAt)<=Date.now())throw Object.assign(Error('Invalid expiry'),{status:422});
      const request=closeReview(user,'verify',review);
      registry.verify(user,{
        verifiedBirthDate:checks.verifiedBirthDate,identityChecked:checks.identityChecked,
        notice:request.notice,evidence:checks.evidence,verifier:checks.verifier,expiresAt:checks.expiresAt,
        permission:{kind:'GUARDIAN',guardianIdentityChecked:checks.guardianIdentityChecked,
          parentalResponsibilityChecked:checks.parentalResponsibilityChecked,guardianSigned:checks.guardianConfirmedInPerson,
          termsReviewedTogether:request.form.reviewedTogether,workerRankingAuthorized:request.form.authorizeWorkerRanking}
      },request.at);
    };
  }
  return registry;
}
