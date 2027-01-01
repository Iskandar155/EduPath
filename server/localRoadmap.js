import {GRADE_POINTS} from '../shared/academics.js';
import {subjectKey} from '../shared/entryRequirements.js';

// Content-based nearest neighbours within the selected field. Compare each
// offering separately. Subject mentions are preparation cues, not prerequisites.
export function localRoadmap({academic,packages,post,degrees}){
  const grades=new Map();
  for(const g of academic.results){
    if(!Object.hasOwn(GRADE_POINTS,g.grade))continue;
    for(const alias of [g.subjectCode,g.subjectName].filter(Boolean)){
      const key=subjectKey(alias);
      grades.set(key,grades.has(key)&&grades.get(key)!==g?null:g);
    }
  }
  const norm=Math.hypot(...[...new Set(grades.values())].filter(Boolean).map(g=>GRADE_POINTS[g.grade]));
  function match(subjects){
    const keys=new Set(subjects.filter(s=>typeof s==='string'&&s.trim()).map(subjectKey));
    const hits=[...new Set([...keys].map(k=>grades.get(k)).filter(Boolean))];
    const score=norm&&keys.size?hits.reduce((n,g)=>n+GRADE_POINTS[g.grade],0)/(norm*Math.sqrt(keys.size)):0;
    const best=hits.sort((a,b)=>GRADE_POINTS[b.grade]-GRADE_POINTS[a.grade])[0];
    return {score,reason:best?{subject:best.subjectName||best.subjectCode,grade:best.grade}:{type:'FIELD'}};
  }
  function order(items){
    return items.map(item=>{
      const profiles=item.offerings?.filter(o=>o.planning?.admission.status==='PARTIALLY_VERIFIED')
        .map(o=>o.planning.subjects.map(s=>s.name))||[];
      const best=profiles.length?profiles.map(match).sort((a,b)=>b.score-a.score)[0]:
        match(Array.isArray(item.subjects)?item.subjects:[]);
      return {...best,item};
    }).sort((a,b)=>b.score-a.score).map(({item,reason})=>({...item,aiReason:reason}));
  }
  const summary=items=>({modelVersion:'local-content-v1',modelInvoked:items.length>0,rankableProgrammes:items.length});
  return {basis:'LOCAL_MATCH',packages:order(packages),post:order(post),degrees:order(degrees),
    ranking:summary(degrees),postRanking:summary(post)};
}
