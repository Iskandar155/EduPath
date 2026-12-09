// Presentation only. Extract ONLY unconditional leaves reached through ALL.
// Never lift a threshold or subject out of ANY / AT_LEAST / manual alternatives.
// The summary is explicitly a set of highlights, not an eligibility decision.
export function mandatoryLeaves(rule) {
 if(!rule||typeof rule!=='object')return [];
 if(rule.type==='ALL')return (rule.children||[]).flatMap(mandatoryLeaves);
 if(rule.children||['ANY','AT_LEAST','MANUAL'].includes(rule.type))return [];
 return [rule];
}
export function requirementHighlights(requirements=[]) {
 const leaves=requirements.flatMap(r=>mandatoryLeaves(r.conditions?.rules));
 const scalar=(type,group)=>{
  const groups=new Map();
  for(const r of leaves.filter(r=>r.type===type&&Number.isFinite(r.minimum)&&r.minimum>0)){
   const key=r[group];if(!key)continue;
   const values=groups.get(key)||new Set();values.add(r.minimum);groups.set(key,values);
  }
  // Conflicting recorded values are left to the full conditions, not resolved
  // by guessing which record, exemption or threshold should win.
  return [...groups].filter(([,v])=>v.size===1).map(([context,v])=>({type,context,value:[...v][0]}));
 };
 const subjects=[...new Map(leaves.filter(r=>r.type==='GRADE'&&r.subject&&r.minimum&&r.qualification)
  .map(r=>[JSON.stringify([r.qualification,r.subject,r.minimum]),{subject:r.subject,qualification:r.qualification,minimum:r.minimum}])).values()];
 return {cgpa:scalar('CGPA','qualification'),muet:scalar('MUET','scale'),subjects};
}
