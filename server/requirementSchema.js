import { sourceUrlSchema } from './validation.js';
import { z } from 'zod';
import { GRADE_SCALES, subjectKey } from '../shared/entryRequirements.js';
import { QUALIFICATION_ROUTES } from '../shared/qualificationRoutes.js';
const text=max=>z.string().trim().min(1).max(max);
const nullable=max=>text(max).nullable().default(null);
const qualification=z.enum(Object.keys(GRADE_SCALES));
export const requirementSourceUrl=sourceUrlSchema.refine(value=>{
  try {const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
    ['uitm.edu.my','upsi.edu.my','uthm.edu.my','utm.my','utmspace.edu.my','moe.gov.my','mohe.gov.my','mpm.edu.my','malaysia.gov.my'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d));}catch{return false;}
},'Use an official supported institution or government HTTPS source.');
const rawRule=z.lazy(()=>z.discriminatedUnion('type',[
  z.object({type:z.literal('ALL'),children:z.array(rawRule).min(1).max(50),label:nullable(300)}).strict(),
  z.object({type:z.literal('ANY'),children:z.array(rawRule).min(1).max(50),label:nullable(300)}).strict(),
  z.object({type:z.literal('AT_LEAST'),count:z.number().int().min(1).max(50),children:z.array(rawRule).min(1).max(50),label:nullable(300)}).strict(),
  z.object({type:z.literal('GRADE'),qualification,subject:text(100),minimum:text(5)}).strict(),
  z.object({type:z.literal('CREDITS'),qualification:z.literal('SPM'),count:z.number().int().min(1).max(20),minimum:z.literal('C')}).strict(),
  z.object({type:z.literal('SUBJECT_COUNT'),qualification,count:z.number().int().min(1).max(20),minimum:text(5),exclude:z.array(text(100)).max(30).default([])}).strict(),
  z.object({type:z.literal('CGPA'),qualification,minimum:z.number().min(0).max(4)}).strict(),
  z.object({type:z.literal('MUET'),scale:z.enum(['LEGACY','CEFR']),minimum:z.number().min(1).max(6)}).strict(),
  z.object({type:z.literal('QUALIFICATION'),value:text(80)}).strict(),
  z.object({type:z.literal('MANUAL'),text:text(3000)}).strict()
]));
// Reject excessive nesting before recursive validation (including hostile JSON).
export const ruleSchema=z.unknown().superRefine((v,ctx)=>{
  let count=0;const walk=(n,depth)=>{if(++count>300||depth>8){ctx.addIssue({code:'custom',message:'Rule exceeds 300 nodes or 8 levels.'});return;}
    if(n?.children)for(const c of Array.isArray(n.children)?n.children:[])walk(c,depth+1);};walk(v,0);
}).pipe(rawRule).superRefine((v,ctx)=>{
  const walk=n=>{if(['GRADE','SUBJECT_COUNT'].includes(n.type)&&!GRADE_SCALES[n.qualification].includes(n.minimum))ctx.addIssue({code:'custom',message:'Grade does not belong to the stated qualification scale.'});
    if(n.type==='AT_LEAST'&&n.count>n.children.length)ctx.addIssue({code:'custom',message:'Required count exceeds alternatives.'});
    if(n.type==='AT_LEAST') {const keys=n.children.filter(c=>c.type==='GRADE').map(c=>c.qualification+':'+subjectKey(c.subject));if(new Set(keys).size!==keys.length)ctx.addIssue({code:'custom',message:'A subject cannot be counted twice.'});}
    if(n.type==='MUET'&&(n.minimum>(n.scale==='CEFR'?5:6)||n.scale==='LEGACY'&&!Number.isInteger(n.minimum)))ctx.addIssue({code:'custom',message:'Invalid MUET band/scale.'});
    n.children?.forEach(walk);};walk(v);
});
export const requirementSchema=z.object({
  qualificationRoute:z.enum(QUALIFICATION_ROUTES),
  scope:z.enum(['GENERAL','PROGRAMME_SPECIFIC','SUBJECT_SELECTION']).default('PROGRAMME_SPECIFIC'),
  verificationStatus:z.enum(['VERIFIED','PENDING_VERIFICATION','UNVERIFIED','OUTDATED']).default('PENDING_VERIFICATION'),
  sourceUrl:requirementSourceUrl,academicSession:nullable(80),verifiedAt:z.string().datetime().refine(v=>new Date(v)<=new Date(),'Verification date is in the future.').nullable().default(null),
  conditions:z.object({officialText:text(20000),
    subjectGroups:z.array(z.object({operator:z.enum(['ALL','ANY']),minimumCount:z.number().int().positive().optional(),subjects:z.array(z.object({name:text(100),minimumGrade:text(20)})).min(1).max(100)})).max(100).default([]),
    minimumCGPA:z.number().min(0).max(4).nullable().default(null),muet:nullable(100),interview:nullable(1000),additional:z.array(text(2000)).max(100).default([]),
    sourceTitle:nullable(300),sourcePages:nullable(100),sourceHash:z.string().regex(/^[a-f0-9]{64}$/).nullable().default(null),
    programmeCode:nullable(80),sessionBasis:z.enum(['EXPLICIT_SESSION','UNDATED_OFFICIAL_POLICY','HISTORICAL_SOURCE']).default('EXPLICIT_SESSION'),
    completeness:z.enum(['COMPLETE','PARTIAL']).default('PARTIAL'),rules:ruleSchema.nullable().default(null)
  }).strict()
}).strict().superRefine((r,ctx)=>{
  if(r.verificationStatus==='VERIFIED'&&(!r.verifiedAt||!r.conditions.sourceTitle||!r.conditions.sourceHash||!r.conditions.rules||(!r.academicSession&&r.conditions.sessionBasis!=='UNDATED_OFFICIAL_POLICY')))
    ctx.addIssue({code:'custom',message:'Verified requirements need reviewed rules, title, source hash, date and explicit session or an honestly labelled undated official policy.'});
});
