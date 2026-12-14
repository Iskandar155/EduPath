import {programmeCompleteness} from '../shared/catalogueCompleteness.js';
import {isReferenceVisible} from './catalogueVisibility.js';


export function discoverable(o){
  const state=programmeCompleteness(o);
  return state.visibility==='VISIBLE'||(state.visibility==='INCOMPLETE'&&
    isReferenceVisible(o)&&o.programmeId===o.programme.id&&Number.isSafeInteger(o.id)&&hasProgrammeEvidence(o)&&
    state.missing.every(k=>['campus','duration','requirements'].includes(k)));
}
// Discovery may show incomplete educational references. Personalised suggestions
// must not promote seed records or a university homepage as programme evidence.
// This is identity evidence, NOT an intake-approval or admission-eligibility gate.
export function hasProgrammeEvidence(o) {
  const p=o?.programme;
  if(!p || p.provider?.code && p.university?.universityCode && p.provider.code!==p.university.universityCode)return false;
  if(['UNRESOLVED','UNSUPPORTED','HISTORICAL','DUPLICATE'].includes(p.catalogueMetadata?.catalogueReview?.classification))return false;
  const domain={UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',KPM:'moe.gov.my'}[p.provider?.code||p.university?.universityCode];
  const official=url=>{try{const u=new URL(url);return u.protocol==='https:' && !!domain && (u.hostname===domain||u.hostname.endsWith('.'+domain));}catch{return false;}};
  const identity=p.catalogueMetadata?.sourceIdentity;
  if(identity && o.source?.contentHash && official(o.source.url))return true;
  const proof=p.catalogueMetadata?.officialIdentityEvidence;
  return Boolean(proof && official(proof.url||proof.sourceUrl) && (proof.sourceHash||proof.hash));
}
