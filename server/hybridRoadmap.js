import {ACTIVE_STUDENT_FIELDS,scopeParent} from '../shared/studentScope.js';
import {FIELD_SUBJECTS} from '../shared/roadmap.js';
import {GRADE_POINTS} from '../shared/academics.js';
import {V2_VERSION} from '../shared/assessmentV2.js';

// Project-authored, provisional planning heuristic, not a trained/validated model.
// Reuses existing grade encoding and subject mappings, NOT entry requirements.
export const HYBRID_VERSION='hybrid-interest-academics-v1';
export const HYBRID_WEIGHTS={interest:0.5,academic:0.3,preparation:0.2};
export function rankHybridFields(academics,prediction,assessment){
 const hasInterest=assessment?.status==='COMPLETED'&&assessment.version===V2_VERSION&&
  ACTIVE_STUDENT_FIELDS.every(f=>assessment.ranking?.some(r=>r.category===f&&Number.isFinite(r.percentage)&&r.percentage>=20&&r.percentage<=100));
 const hasAcademics=prediction.features.count>=3;
 const hasAcademicAlignment=prediction.status==='CLASSIFIED'&&ACTIVE_STUDENT_FIELDS.some(f=>scopeParent(f)===prediction.field);
 const rows=ACTIVE_STUDENT_FIELDS.map(field=>{
  const subjects=academics.filter(r=>FIELD_SUBJECTS[field].includes(r.subject?.code)&&Object.hasOwn(GRADE_POINTS,r.grade));
  const preparation=subjects.length?subjects.reduce((sum,r)=>sum+GRADE_POINTS[r.grade]*10,0)/subjects.length:null;
  return {field,interest:hasInterest?assessment.ranking.find(r=>r.category===field).percentage:null,
   academic:hasAcademicAlignment?(scopeParent(field)===prediction.field?100:0):null,preparation,
   evidence:subjects.map(r=>({code:r.subject.code,name:r.subject.name,grade:r.grade,index:GRADE_POINTS[r.grade]*10})),
   missingSubjects:FIELD_SUBJECTS[field].filter(code=>!subjects.some(r=>r.subject.code===code))};
 });
 // Shared weights across every candidate prevent a missing subject becoming a
 // zero or giving a field an advantage through candidate-specific denominators.
 const preparationComparable=rows.every(r=>r.preparation!==null);
 const effective={interest:hasInterest?0.5:0,academic:hasAcademicAlignment?0.3:0,preparation:preparationComparable?0.2:0};
 const denominator=Object.values(effective).reduce((a,b)=>a+b,0);
 const ready=hasInterest&&hasAcademics;
 for(const r of rows)r.score=ready?(effective.interest*r.interest+effective.academic*(r.academic??0)+effective.preparation*(r.preparation??0))/denominator:null;
 rows.sort((a,b)=>(b.score??0)-(a.score??0)||ACTIVE_STUDENT_FIELDS.indexOf(a.field)-ACTIVE_STUDENT_FIELDS.indexOf(b.field));
 for(const r of rows)r.rank=ready?rows.findIndex(other=>Math.abs(other.score-r.score)<1e-9)+1:null;
 const topFields=ready?rows.filter(r=>r.rank===1).map(r=>r.field):[];
 return {version:HYBRID_VERSION,status:ready?'READY':!hasInterest&&!hasAcademics?'NEEDS_BOTH':!hasInterest?'NEEDS_ASSESSMENT':'NEEDS_ACADEMICS',
  primaryField:topFields[0]??null,topFields,ranking:rows,weights:HYBRID_WEIGHTS,effectiveWeights:effective,denominator,
  academicParent:prediction.field,assessmentAttemptId:hasInterest?assessment.attemptId:null,
  preparationComparable,validated:false,eligibilityAssessed:false,
  formula:'(0.50 * interest + 0.30 * academic-parent alignment + 0.20 * preparation index) / sum of available shared weights',
  tiePolicy:'Equal totals share rank; the first field in the existing supported-field order is shown as a starting point, not a unique winner.'};
}
