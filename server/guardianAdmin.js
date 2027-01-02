import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {guardianWorker} from './guardianNotice.js';
import {consentRegistry,registrationGuardians} from './studentConsent.js';
import {idSchema} from './validation.js';

const path='/api/admin/students/guardian-consent';
const select={id:true,name:true,email:true,role:true,status:true,createdAt:true,sessionVersion:true,
  studentProfile:{select:{dateOfBirth:true}}};

export function registerGuardianAdmin(app,{prisma,authenticate,admin,asyncRoute,limit,reauthenticate,passwordInput,env}){
  const enabled=guardianWorker(env);
  const registry=enabled&&consentRegistry(env),operator=enabled&&registrationGuardians(env);
  const database=env.DEEPSEEK_STUDENT_DATABASE;
  const target=async()=>{
    const [row]=await prisma.$queryRaw`SELECT DATABASE() AS target`;
    if(!database||row?.target!==database)throw Error('Consent target mismatch');
  };
  app.get(path,authenticate,admin,asyncRoute(async(req,res)=>{
    if(!enabled)return res.json({available:false,requests:[]});
    await target();
    const requests=[];
    // Requests live on the private volume, keyed by an account-bound digest.
    // Never return the entire directory, birth dates or consent evidence.
    const students=await prisma.user.findMany({where:{role:'STUDENT',status:'ACTIVE',
      studentProfile:{is:{dateOfBirth:{not:null}}}},select});
    for(const student of students){
      const state=registry.status(student);
      if(state.state==='GUARDIAN_PENDING')requests.push({studentId:student.id,name:student.name,email:student.email,
        requestId:state.id,submittedAt:state.submittedAt,notice:state.notice});
    }
    requests.sort((a,b)=>a.submittedAt.localeCompare(b.submittedAt));
    res.json({available:true,requests});
  }));
  if(!enabled)return;
  const base={requestId:z.uuidv4(),currentPassword:passwordInput};
  const decision=z.discriminatedUnion('action',[
    z.strictObject({...base,action:z.literal('reject')}),
    z.strictObject({...base,action:z.literal('verify'),notice:z.string().max(64),
      verifiedBirthDate:z.iso.date(),expiresAt:z.iso.datetime(),
      identityChecked:z.literal(true),guardianIdentityChecked:z.literal(true),
      parentalResponsibilityChecked:z.literal(true),guardianConfirmedInPerson:z.literal(true)})
  ]);
  app.post(path+'/:id',authenticate,admin,limit,asyncRoute(async(req,res)=>{
    const id=idSchema.parse(req.params.id);
    const {currentPassword,requestId,action,...checks}=decision.parse(req.body);
    if(!await reauthenticate(req,currentPassword))return res.status(403).json({code:'CONFIRM_ADMIN'});
    await target();
    const student=await prisma.user.findUnique({where:{id},select});
    const state=student&&registry.status(student);
    if(state?.state!=='GUARDIAN_PENDING'||state.id!==requestId)
      return res.status(409).json({code:'REQUEST_CHANGED'});
    const review={requestId,adminId:req.user.id};
    if(action==='reject')registry.rejectGuardian(student,review);
    else{
      if(checks.notice!==state.notice||checks.verifiedBirthDate!==student.studentProfile.dateOfBirth.toISOString().slice(0,10)
        ||Date.parse(checks.expiresAt)<=Date.now())return res.status(422).json({code:'CHECK_DETAILS'});
      // The signed-in operator and actual request are the audit evidence.
      // No invented external approval or student-supplied verifier reference.
      const {verifiedBirthDate,...attestations}=checks;
      const verifier=randomUUID();
      operator.confirm(student,{...checks,email:student.email,verifier,evidence:requestId},
        {...review,verifier,attestations});
    }
    res.json({status:action==='verify'?'VERIFIED':'REJECTED'});
  }));
}
