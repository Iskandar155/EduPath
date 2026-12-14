import {campusReference} from './coverageEvidence.js';
import {QUALIFICATION_ROUTES} from './qualificationRoutes.js';
import {flattenRules, GRADE_SCALES} from './entryRequirements.js';

const missing=/^(?:unknown|not available|n\/?a|tbd|placeholder|unspecified|null|undefined|not recorded|pending(?: verification)?|tidak tersedia|belum tersedia|belum direkodkan|belum disahkan|[-—–]+)$/i;
export const meaningfulText=v=>typeof v==='string'&&v.trim().length>0&&!missing.test(v.trim());
export const meaningfulDuration=v=>meaningfulText(v)&&!/unknown|not available|tbd|placeholder|unspecified/i.test(v)&&/\b(?:years?|tahun|semesters?|bulan|months?|minggu|weeks?)\b/i.test(v)&&/[1-9]/.test(v)&&!/^0(?:\s|\D*$)/.test(v.trim());
export function catalogueFacts(o){
 if(o?.facts)return o.facts;
 const saved=o?.programme?.catalogueMetadata?.offeringDetails?.[o?.identityKey]||{};
 const field=(k,base)=>Object.hasOwn(saved,k)?saved[k]?.value:base;
 return {campus:field('campus',o?.campus??campusReference(o)?.value??null),duration:field('duration',o?.programme?.duration),studyMode:field('studyMode',o?.studyMode)};
}
function officialRequirementSource(url,p){
 const code=p?.provider?.code||p?.university?.universityCode,domain={UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',KPM:'moe.gov.my'}[code];
 try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!!domain&&
  [domain,'mohe.gov.my','mpm.edu.my','malaysia.gov.my'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d))&& !/^\/(?:index\.(?:php|html?))?$/i.test(u.pathname)&&!/^\/(?:en|ms|bm)\/?$/i.test(u.pathname);
 }catch{return false;}
}
export function applicableRequirement(r,o){
 const p=o?.programme,c=r?.conditions||{};
 if(!QUALIFICATION_ROUTES.includes(r?.qualificationRoute)||r.offeringId!==o.id)return false;
 if(c.programmeCode&&c.programmeCode!==p?.officialCode)return false;
 if(r.academicSession!=null&&r.academicSession!==o.academicSession)return false;
 if(!officialRequirementSource(r.sourceUrl,p)||!meaningfulText(c.officialText))return false;
 if(['ARCHIVED','DELETED','HIDDEN','INACTIVE'].includes(r.verificationStatus))return false;
 if(r.scope!=='PROGRAMME_SPECIFIC'&&!(r.scope==='GENERAL'&&(p?.provider?.code==='KPM'||
   c.programmeCode===p?.officialCode&&Boolean(p?.officialCode)&&['FOUNDATION','DIPLOMA'].includes(p?.level)&&r.qualificationRoute==='SPM')))return false;
 const rules=flattenRules(c.rules);
 const structured=rules.some(n=>n.type==='GRADE'&&meaningfulText(n.subject)&&GRADE_SCALES[n.qualification]?.includes(n.minimum)||
   ['CREDITS','SUBJECT_COUNT'].includes(n.type)&&n.count>0&&meaningfulText(n.minimum)||
   ['CGPA','MUET'].includes(n.type)&&Number.isFinite(n.minimum)&&n.minimum>0);
 const text=[c.officialText,...rules.filter(n=>n.type==='MANUAL').map(n=>n.text)].join('\n');
 // A homepage, disclaimer or generic instruction is not an admission condition.
 return structured||/\b(?:lulus|kepujian|passes?|credits?|jayyid)\b[\s\S]{0,100}\b(?:spm|stpm|bahasa|matematik|sejarah|subjects?|mata pelajaran|diploma|sijil|stam|temu\s?duga|interview)\b/i.test(text)||
  /\b(?:gred|grade|cgpa|pngk|ngmp|muet|band)\s*(?:(?:minimum|sekurang-kurangnya|at least)\s*)?(?:[A-F][+-]?\b|\d(?:\.\d+)?)/i.test(text)||
  /\b\d+\s*(?:\([^)]*\)\s*)?(?:credits?|kepujian)\b/i.test(text);
}
export function programmeCompleteness(o){
 const p=o?.programme,f=catalogueFacts(o),missingFields=[];
 const provider=p?.provider?.code||p?.university?.universityCode;
 const university=provider==='KPM'?!p?.universityId:!!p?.university&&['UiTM','UPSI','UTHM','UTM'].includes(p.university.universityCode)&&(!p.provider?.code||p.provider.code===p.university.universityCode);
 if(!university)missingFields.push('university');
 if(!meaningfulText(p?.name))missingFields.push('name');
 if(!meaningfulText(f.campus))missingFields.push('campus');
 if(!meaningfulDuration(f.duration))missingFields.push('duration');
 const requirements=(o?.requirements||[]).filter(r=>applicableRequirement(r,o));
 if(!requirements.length)missingFields.push('requirements');
 const manual=p?.catalogueMetadata?.studentVisibility?.state;
 const archived=manual==='ARCHIVED'||['DUPLICATE','HISTORICAL','UNSUPPORTED'].includes(p?.catalogueMetadata?.catalogueReview?.classification)||[p?.verificationStatus,o?.verificationStatus].some(s=>['ARCHIVED','DELETED'].includes(s));
 const hidden=manual==='HIDDEN'||p?.status!=='ACTIVE'||p?.university?.status==='INACTIVE'||[p?.verificationStatus,o?.verificationStatus].some(s=>['HIDDEN','INACTIVE','DISABLED'].includes(s));
 return {complete:missingFields.length===0,missing:missingFields,visibility:archived?'ARCHIVED':hidden?'HIDDEN':missingFields.length?'INCOMPLETE':'VISIBLE',applicableRequirementIds:requirements.map(r=>r.id),allRoutesComplete:false};
}
export const studentVisibleOffering=o=>programmeCompleteness(o).visibility==='VISIBLE';
// A partial catalogue can publish a supported route, never advertise unsupported
// routes just because another route for the programme is complete.
export function displayRequirements(o){
 const routes=new Set((o?.requirements||[]).filter(r=>applicableRequirement(r,o)).map(r=>r.qualificationRoute));
 return (o?.requirements||[]).filter(r=>routes.has(r.qualificationRoute)&&r.offeringId===o.id&&
  (!r.conditions?.programmeCode||r.conditions.programmeCode===o.programme.officialCode)&&
  (r.academicSession==null||r.academicSession===o.academicSession)&&officialRequirementSource(r.sourceUrl,o.programme)&&
  meaningfulText(r.conditions?.officialText)&&!['ARCHIVED','DELETED','HIDDEN','INACTIVE'].includes(r.verificationStatus));
}
