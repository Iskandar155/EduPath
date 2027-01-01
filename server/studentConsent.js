import {createHash,randomUUID} from 'node:crypto';
import {closeSync,constants,fsyncSync,openSync,readFileSync,writeFileSync,renameSync,statSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {z} from 'zod';

const reference=z.uuidv4();
const date=z.iso.datetime();
const notice=z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/);
const receipt=z.strictObject({
  id:reference, binding:z.string().regex(/^[a-f0-9]{64}$/), notice, approval:reference.nullable(),
  kind:z.enum(['PERSONAL','GUARDIAN']), evidence:reference, verifier:reference,
  verifiedAt:date, expiresAt:date,hostingClearance:reference.optional()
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
function exhibitionConsent(dir,database,version,url){
  const schema=z.strictObject({id:reference,binding:z.string(),notice,acceptedAt:date,
    adultConfirmed:z.literal(true),overseasConsent:z.literal(true),withdrawnAt:date.nullable()});
  const file=user=>join(dir,'exhibition-'+z.number().int().positive().parse(user.id)+'.json');
  const binding=user=>createHash('sha256').update(JSON.stringify([
    database,user.id,user.createdAt.toISOString(),user.sessionVersion,birth(user),version,url
  ])).digest('hex');
  function status(user){
    const base={exhibition:true};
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
          adultConfirmed:true,overseasConsent:true,withdrawnAt:null};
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

export function consentRegistry(env){
  const dir=env.DEEPSEEK_CONSENT_DIR, database=env.DEEPSEEK_STUDENT_DATABASE;
  const url=new URL(env.DEEPSEEK_NOTICE_URL);
  if(!isAbsolute(dir||'')||!statSync(dir).isDirectory()||!database ||
     url.protocol!=='https:'||url.username||url.password||url.search||url.hash)
    throw Error('Invalid consent configuration');
  const version=notice.parse(env.DEEPSEEK_NOTICE_VERSION);
  if(env.DEEPSEEK_MINOR_LIVE_ENABLED==='true'){
    // A local declaration or a pre-existing verified receipt is never an
    // authorization to send a minor's planning request outside EduPath.
    const childVersion=notice.parse(env.DEEPSEEK_MINOR_NOTICE_VERSION);
    const childUrl=new URL(env.DEEPSEEK_MINOR_NOTICE_URL);
    if(!env.DEEPSEEK_MINOR_APPROVAL||childVersion===version||childVersion==='local-guardian-1'||
       childUrl.protocol!=='https:'||childUrl.username||childUrl.password||childUrl.search||childUrl.hash||
       childUrl.href===url.href)throw Error('Separate minor AI permission and notice required');
    const adults=consentRegistry({...env,DEEPSEEK_MINOR_LIVE_ENABLED:'false',DEEPSEEK_MINOR_APPROVAL:''});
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
      verify(user,input){registry(user).verify(user,input);},
      revoke(user){registry(user).revoke(user);}
    };
  }
  if(env.EDUPATH_EXHIBITION==='true'){
    if(env.DEEPSEEK_MINOR_APPROVAL||version!=='fyp-adult-2')throw Error('Invalid adult exhibition settings');
    const adults=exhibitionConsent(dir,database,version,env.DEEPSEEK_NOTICE_URL);
    const local=verifiedConsent(env,dir,database,'local-guardian-1',true);
    const registry=user=>kind(user)==='GUARDIAN'?local:adults;
    return {
      ...adults,
      status(user){
        if(registry(user)===adults)return adults.status(user);
        return {...local.status(user),localOnly:true,notice:local.notice,url:local.url};
      },
      active:user=>registry(user).active(user),
      choose(user,id,action){
        registry(user).choose(user,id,action);
        return this.status(user);
      },
      verify:local.verify,revoke:local.revoke
    };
  }
  return verifiedConsent(env,dir,database,version,false);
}

function verifiedConsent(env,dir,database,version,localOnly,externalGuardian=false){
  // An adult receipt may stand on its own. Never manufacture a review ID.
  // Preserve binding to any existing review and require both IDs for minors.
  const approval=!localOnly&&env.DEEPSEEK_PRIVACY_APPROVAL ? reference.parse(env.DEEPSEEK_PRIVACY_APPROVAL) : null;
  const minors=env.DEEPSEEK_MINOR_APPROVAL ? reference.parse(env.DEEPSEEK_MINOR_APPROVAL) : null;
  if(minors&&(!approval||minors===approval))throw Error('Separate child processing approval required');
  // References to documented provider decisions, not proof of approval by themselves.
  const policy=minors ? z.strictObject({
    hosting:reference,api:reference,minimumAge:z.string().regex(/^1[4-7]$/).transform(Number)
  }).parse({hosting:env.RAILWAY_MINOR_CLEARANCE,api:env.DEEPSEEK_MINOR_CLEARANCE,
    minimumAge:env.EDUPATH_MINOR_MIN_AGE}) : null;
  if(policy&&(new Set([approval,minors,policy.hosting,policy.api]).size!==4||version==='fyp-adult-2'))
    throw Error('Distinct provider decisions and a minor-appropriate notice required');
  const guardianAllowed=user=>localOnly||!!policy&&!!birth(user)&&reached(birth(user),policy.minimumAge);
  const account=user=>join(dir,(externalGuardian?'live-guardian-':localOnly?'local-guardian-':'')+z.number().int().positive().parse(user.id)+'.json');
  const marker=(id,action)=>join(dir,reference.parse(id)+'.'+action);
  const binding=user=>createHash('sha256').update(JSON.stringify([
    externalGuardian?'deepseek-guardian-v1':'deepseek-roadmap-v1',database,user.id,user.createdAt.toISOString(),user.sessionVersion,
    birth(user),version,env.DEEPSEEK_NOTICE_URL,approval,kind(user)==='GUARDIAN'?[minors,policy]:null
  ])).digest('hex');
  function current(user){
    if(user.role!=='STUDENT'||user.status!=='ACTIVE'||!kind(user)||
       (kind(user)==='GUARDIAN'&&!guardianAllowed(user)))return null;
    const raw=read(account(user));
    if(!raw)return null;
    const r=receipt.parse(raw);
    if((localOnly&&!r.hostingClearance)||r.binding!==binding(user)||r.kind!==kind(user)||r.notice!==version||r.approval!==approval||
       Date.parse(r.verifiedAt)>Date.now()||Date.parse(r.expiresAt)<=Date.now()||
       read(marker(r.id,'withdrawn'))!==null)return null;
    return r;
  }
  function status(user){
    if(user.role!=='STUDENT'||user.status!=='ACTIVE')return {state:'UNAVAILABLE'};
    if(!birth(user))return {state:'BIRTH_REQUIRED'};
    if(kind(user)==='GUARDIAN'&&!guardianAllowed(user))return {state:'MINOR_UNAVAILABLE'};
    const r=current(user);
    if(!r)return kind(user)==='GUARDIAN'?{state:'GUARDIAN_REQUIRED'}:{state:'UNVERIFIED'};
    const opt=read(marker(r.id,'accepted'));
    return {state:opt?.id===r.id&&opt.notice===version&&date.safeParse(opt.at).success?'ACTIVE':'VERIFIED',
      kind:r.kind,id:r.id,expiresAt:r.expiresAt};
  }
  function withdraw(id,actor){
    const path=marker(id,'withdrawn');
    if(read(path)===null)writeOnce(path,{id,actor,at:new Date(Date.now()).toISOString()});
  }
  return {
    status, notice:version, url:env.DEEPSEEK_NOTICE_URL+(localOnly?'#local':''),
    active(user){
      try{const s=status(user);return s.state==='ACTIVE'?s.id:null;}catch{return null;}
    },
    choose(user,id,action){
      const r=current(user);
      if(!r||id!==r.id)throw Object.assign(Error('Consent changed'),{status:409});
      if(action==='withdraw')withdraw(id,'student');
      else if(action==='accept'&&status(user).state==='VERIFIED')
        writeOnce(marker(id,'accepted'),{id,notice:version,at:new Date(Date.now()).toISOString()});
      else throw Object.assign(Error('Invalid consent choice'),{status:409});
      return status(user);
    },
    // Not registered as web actions. Requires operator access to the host.
    verify(user,input){
      const p=(localOnly?proof:verifiedProof).parse(input);
      if(externalGuardian&&!p.permission.deepSeekRankingAuthorized)throw Error('DeepSeek permission required');
      if(localOnly&&p.permission.kind!=='GUARDIAN')throw Error('Guardian permission required');
      if(user.role!=='STUDENT'||user.status!=='ACTIVE'||p.notice!==version||
         p.verifiedBirthDate!==birth(user)||kind(user)!==p.permission.kind||
         (p.permission.kind==='GUARDIAN'&&!guardianAllowed(user))||Date.parse(p.expiresAt)<=Date.now())
        throw Error('Verification mismatch');
      const row=receipt.parse({id:randomUUID(),binding:binding(user),notice:version,approval,
        ...(localOnly&&{hostingClearance:p.permission.hostingClearance}),
        kind:p.permission.kind,evidence:p.evidence,verifier:p.verifier,
        verifiedAt:new Date(Date.now()).toISOString(),expiresAt:p.expiresAt});
      const temp=marker(row.id,'new');
      writeOnce(temp,row);
      renameSync(temp,account(user));
    },
    revoke(user){
      const r=receipt.parse(read(account(user)));
      withdraw(r.id,'operator');
    }
  };
}
