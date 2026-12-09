// Admission rules are deliberately separate from the Decision Tree classifier.
// Never convert Form 3 results into SPM/STPM qualifications.
export const GRADE_SCALES = {
  SPM: ['G','E','D','C','C+','B','B+','A-','A','A+'],
  STPM: ['F','D','D+','C-','C','C+','B-','B','B+','A-','A'],
  MATRICULATION: ['F','D','D+','C-','C','C+','B-','B','B+','A-','A'],
  FOUNDATION: ['F','D','D+','C-','C','C+','B-','B','B+','A-','A'],
  DIPLOMA: ['F','D','D+','C-','C','C+','B-','B','B+','A-','A']
};
const normalize = s => String(s || '').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const aliases = [ ['Bahasa Melayu','Bahasa Malaysia','BM'], ['English','Bahasa Inggeris','BI'],
  ['Mathematics','Matematik','MATH'], ['Science','Sains','SCI'], ['History','Sejarah','HIST'],
  ['Additional Mathematics','Matematik Tambahan'], ['Physics','Fizik'], ['Chemistry','Kimia'], ['Biology','Biologi'] ];
export function subjectKey(s) { const n=normalize(s); return aliases.find(a=>a.some(v=>normalize(v)===n))?.[0].toLowerCase() || n; }
export function gradeMeets(actual, minimum, scale) {
  const grades=GRADE_SCALES[scale];
  if(!grades || !grades.includes(actual) || !grades.includes(minimum))return null;
  return grades.indexOf(actual)>=grades.indexOf(minimum);
}
const state = v => v===null ? 'UNKNOWN' : v ? 'MET' : 'NOT_MET';
export function evaluateRule(rule, input = {}) {
  const result=(value,details={})=>({status:state(value),rule,...details});
  if(['ALL','ANY','AT_LEAST'].includes(rule.type)) {
    const children=rule.children.map(r=>evaluateRule(r,input));
    const required=rule.type==='ALL'?children.length:rule.type==='ANY'?1:rule.count;
    const met=children.filter(c=>c.status==='MET').length, unknown=children.filter(c=>c.status==='UNKNOWN').length;
    return result(met>=required?true:met+unknown<required?false:null,{children});
  }
  if(rule.type==='MANUAL')return result(null,{reason:'OFFICIAL_REVIEW_REQUIRED'});
  if(rule.type==='QUALIFICATION')return result(input.qualification==null?null:input.qualification===rule.value);
  if(rule.type==='GRADE') {
    const matches=(input.results||[]).filter(r=>r.qualification===rule.qualification && subjectKey(r.subject)===subjectKey(rule.subject));
    if(matches.length!==1)return result(null,{reason:matches.length?'CONFLICTING_RESULTS':'MISSING_SUBJECT'});
    return result(gradeMeets(matches[0].grade,rule.minimum,rule.qualification));
  }
  if(['CREDITS','SUBJECT_COUNT'].includes(rule.type)) {
    const results=(input.results||[]).filter(r=>r.qualification===rule.qualification && !(rule.exclude||[]).some(s=>subjectKey(s)===subjectKey(r.subject)));
    const keys=results.map(r=>subjectKey(r.subject));
    if(new Set(keys).size!==keys.length)return result(null,{reason:'CONFLICTING_RESULTS'});
    const good=results.filter(r=>gradeMeets(r.grade,rule.minimum,rule.qualification)===true).length;
    // A partial list cannot prove that a student lacks sufficient credits.
    return result(good>=rule.count?true:input.completeResults?.includes(rule.qualification) && results.every(r=>gradeMeets(r.grade,rule.minimum,rule.qualification)!==null)?false:null,{recordedCredits:good});
  }
  if(rule.type==='CGPA') {
    const value=input.cgpa?.[rule.qualification];
    return result(typeof value==='number' && Number.isFinite(value) && value>=0 && value<=4?value>=rule.minimum:null);
  }
  if(rule.type==='MUET') {
    const value=input.muet;
    return result(value?.scale===rule.scale && typeof value.band==='number' && Number.isFinite(value.band) && value.band>=1 && value.band<=(rule.scale==='CEFR'?5:6)?value.band>=rule.minimum:null);
  }
  return result(null,{reason:'UNSUPPORTED_RULE'});
}
export function flattenRules(rule) { return !rule?[]:[rule,...(rule.children||[]).flatMap(flattenRules)]; }
export function checkRequirement(requirement,input={}) {
  if(input.qualification==='FORM3')return {status:'FUTURE_ELIGIBILITY_NOT_YET_DETERMINED',currentEligible:null};
  if(requirement.verificationStatus!=='VERIFIED'||!requirement.conditions?.rules)return {status:'REQUIREMENTS_NOT_YET_VERIFIED',currentEligible:null};
  if(input.qualification!==requirement.qualificationRoute)return {status:'QUALIFICATION_ROUTE_MISSING_OR_DIFFERENT',currentEligible:null};
  const checks=evaluateRule(requirement.conditions.rules,input);
  return {status:'OFFICIAL_ADMISSION_DECISION_REQUIRED',currentEligible:null,checks,
    complete:requirement.conditions.completeness==='COMPLETE'};
}
export function requirementPlanning(requirements = [], academicResults = []) {
  const verified=requirements.filter(r=>r.verificationStatus==='VERIFIED');
  const targets=verified.flatMap(r=>flattenRules(r.conditions?.rules).filter(n=>n.type==='GRADE').map(n=>({
    subject:n.subject,minimumGrade:n.minimum,qualification:n.qualification,route:r.qualificationRoute,requirementId:r.id,
    recordedForm3Grade:academicResults.find(a=>subjectKey(typeof a.subject==='object'?a.subject.name:a.subject||a.name)===subjectKey(n.subject))?.grade ?? null
  })));
  return {status:'FUTURE_ELIGIBILITY_NOT_YET_DETERMINED',currentEligible:null,
    requirementsStatus:verified.length?'REQUIREMENTS_AVAILABLE':'REQUIREMENTS_NOT_YET_VERIFIED',
    programmeSpecificVerified:verified.some(r=>r.scope==='PROGRAMME_SPECIFIC'),
    missingAcademicInformation:targets.filter(t=>t.recordedForm3Grade===null).map(t=>t.subject),targets,
    explanation:'Form 3 results are preparation inputs only; required future qualifications and official selection still apply.'};
}
