import { GRADE_POINTS } from '../shared/academics.js';

// Versioned, inspectable project-authored rule tree. No training samples or measured
// predictive accuracy exist. These splits are guidance heuristics, NOT KPM
// placement cutoffs. The legacy interest-led classifier is deliberately intact.
const leaf = field => ({ field });
const split = (feature, threshold, yes, no, missing = no) => ({ feature, threshold, yes, no, missing });
const explore = leaf(null);
const social = split('humanities', 55, leaf('EDUCATION_SOCIAL'), explore);
const business = split('math', 55, leaf('BUSINESS'), social);
const creative = split('creative', 65, leaf('CREATIVE'), business);
const stem = split('computing', 65, leaf('TECHNOLOGY'),
  split('technical', 65, leaf('ENGINEERING'),
    split('scienceAboveMath', 10, leaf('HEALTH_SCIENCE'), leaf('ENGINEERING'))));
export const ACADEMIC_TREE = {
  version: 'academic-form3-tree-v1',
  root: split('count', 3, split('stemMinimum', 65, stem, creative), explore)
};
const average = xs => xs.length ? Math.round(xs.reduce((a,b)=>a+b,0)/xs.length) : null;
export function academicFeatures(results = []) {
  const valid = results.filter(r => Object.hasOwn(GRADE_POINTS,r.grade) && (r.subject?.code || r.code) !== 'ADDMATH');
  const byCode = new Map(valid.map(r => [r.subject?.code || r.code, GRADE_POINTS[r.grade]*10]));
  const get = code => byCode.get(code) ?? null;
  const observed = codes => codes.map(get).filter(n=>n!==null);
  return { count: valid.length, math:get('MATH'), science:get('SCI'), computing:get('CS'), technical:get('DT'),
    humanities:average(observed(['BM','BI','HIST','GEO'])), creative:average(observed(['PSV','MUZ'])),
    stemMinimum:get('MATH')===null||get('SCI')===null?null:Math.min(get('MATH'),get('SCI')),
    scienceAboveMath:get('MATH')===null||get('SCI')===null?null:get('SCI')-get('MATH'),
    overall:average(valid.map(r=>GRADE_POINTS[r.grade]*10)) };
}
export function predictAcademicDirection(results = []) {
  const features=academicFeatures(results), path=[];
  let node=ACADEMIC_TREE.root;
  while(!Object.hasOwn(node,'field')) {
    const value=features[node.feature], branch=value==null?'missing':value>=node.threshold?'yes':'no';
    path.push({feature:node.feature,value,threshold:node.threshold,branch});
    node=node[branch];
  }
  return { field:node.field, version:ACADEMIC_TREE.version, modelType:'PREDEFINED_DECISION_TREE', features, path,
    status:features.count<3?'INSUFFICIENT_RESULTS':node.field?'CLASSIFIED':'EXPLORATION',
    missingSubjects:['MATH','SCI'].filter(code=>!results.some(r=>(r.subject?.code||r.code)===code&&Object.hasOwn(GRADE_POINTS,r.grade))),
    trained:false, accuracy:null, confidence:null };
}
