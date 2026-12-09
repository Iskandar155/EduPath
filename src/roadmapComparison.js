// Presentation-only set comparisons. Never rank programmes or evaluate eligibility.
const list=value=>Array.isArray(value)?value:[];
const unique=values=>[...new Map(list(values).filter(v=>typeof v==='string'&&v.trim()).map(v=>[v.trim().toLocaleLowerCase(),v.trim()])).values()];
const difference=(a,b)=>unique(a).filter(v=>!new Set(unique(b).map(s=>s.toLocaleLowerCase())).has(v.toLocaleLowerCase()));
export function comparisonSummary(data) {
 const left=data.recommended||{},right=data.interest||{},c=data.comparison||{};
 const subjects=plan=>list(plan.packages).slice(0,3).flatMap(p=>list(p.subjects));
 const routes=plan=>list(plan.degrees).slice(0,3).flatMap(p=>list(p.acceptedRoutes));
 const shared=(a,b)=>unique(a).filter(v=>new Set(unique(b).map(s=>s.toLocaleLowerCase())).has(v.toLocaleLowerCase()));
 return {
  sharedSubjects:unique(c.sharedSubjects??shared(subjects(left),subjects(right))),
  sharedRoutes:unique(c.sharedRoutes??shared(routes(left),routes(right))),
  sharedProgrammes:unique(['postSpm','degrees'].flatMap(layer=>list(left[layer]).slice(0,3).filter(p=>list(right[layer]).slice(0,3).some(q=>p.programmeId!=null&&q.programmeId===p.programmeId)).map(p=>p.name))),
  sharedCareers:unique(c.sharedCareers??shared(list(left.careers).map(p=>p.name),list(right.careers).map(p=>p.name))),
  recommendedSubjects:difference(subjects(left),subjects(right)),interestSubjects:difference(subjects(right),subjects(left)),
  recommendedRoutes:difference(routes(left),routes(right)),interestRoutes:difference(routes(right),routes(left)),
  differentFields:left.field!==right.field
 };
}
