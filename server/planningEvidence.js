import {spaceReference,reviewedDegree} from './spaceReferences.js';
import {uitmReference} from './uitmReview.js';
import {GRADE_POINTS,GRADES} from '../shared/academics.js';
import {subjectKey} from '../shared/entryRequirements.js';
import {preparationEvidence} from '../src/coursePreparation.js';
import {officialCourseSource} from '../shared/courseRoadmapPresentation.js';
import {guideReference} from './guideReview.js';

// No current catalogue record certifies that every applicable route was checked.
// A verified individual clause cannot confer verification on the whole set.
export function admissionReview(row,requirements){
  const provider=row.programme.provider?.code||row.programme.university?.universityCode;
  const supported=requirements.filter(r=>r.offeringId===row.id&&officialCourseSource(r.sourceUrl,provider)&&
    (!r.conditions?.programmeCode||r.conditions.programmeCode===row.programme.officialCode)&&
    (r.academicSession==null||r.academicSession===row.academicSession));
  const uitm=provider==='UiTM'?uitmReference(row,requirements):null;
  const guide=guideReference(row,requirements);
  const reference=uitm??guide??(supported.length?null:reviewedDegree(row,requirements)??spaceReference(row));
  const partial=uitm||['UITM_AC120','UTM_FOUNDATION','SPACE_BBA','UPSI_LOCAL','KPM_GUIDE',
    'UTHM_FSKTM','UTHM_LOCAL','UTM_LOCAL','SPACE_DIPLOMA','SPACE_PT_5I','SPACE_IDP_5I'].includes(reference?.kind)||
    supported.some(r=>r.verificationStatus==='VERIFIED');
  return {status:partial?'PARTIALLY_VERIFIED':'NOT_VERIFIED',
    complete:false,reference};
}

export function planOffering(row,o,academic){
  const p=row.programme;
  const structured=preparationEvidence(o,p.provider?.code||p.university?.universityCode,p.officialCode);
  const predicted=o.prediction?.ranked?o.prediction.relevantRecordedGrades:[];
  const basis=predicted?.length?'MODEL_PROFILE':'SPM_MENTIONS';
  const names=basis==='MODEL_PROFILE'?predicted.map(g=>g.subject):structured.flatMap(e=>e.subjects);
  const subjects=[];
  for(const name of new Set(names)){
    const matches=academic.results.filter(g=>[g.subjectCode,g.subjectName].some(s=>s&&subjectKey(s)===subjectKey(name)));
    const grade=matches.length===1&&GRADES.includes(matches[0].grade)?matches[0].grade:null;
    subjects.push({name,grade});
  }
  // Relative revision prompts only. Never compare Form 3 with a future minimum.
  const points=subjects.filter(s=>s.grade).map(s=>GRADE_POINTS[s.grade]);
  const priorities=subjects.filter(s=>GRADE_POINTS[s.grade]===Math.min(...points)&&
    Math.min(...points)<Math.max(...points)).map(s=>s.name);
  return {admission:admissionReview(row,o.requirements),basis,subjects,priorities};
}
