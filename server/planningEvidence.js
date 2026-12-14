import {spaceReference} from './spaceReferences.js';
import {GRADE_POINTS,GRADES} from '../shared/academics.js';
import {subjectKey} from '../shared/entryRequirements.js';
import {preparationEvidence} from '../src/coursePreparation.js';
import {officialCourseSource} from '../shared/courseRoadmapPresentation.js';

// Page anchors in the 2026 book, not a campus/intake approval. Order: STPM,
// Matriculation/Foundation, Diploma. Only for the precise undated references.
const book = 'https://study.uthm.edu.my/images/requirement/2026/BUKU%20-%20SYARAT%20KEMASUKAN%20FULL%20VERSION%20-%2020260315_compressed.pdf';
const sites = [
  [288,326,"UB6526001","623e6b2fd78707bc7c1cc75371346c2af748c6a604031814751ae60f7811f193",[17,48,71]],
  [290,328,"UB6522001","689ce1d3f2c9972e8a1f610227dbd6b5e4bc8e6ebb2e9f1c28becaaa36c7bc7f",[19,50,73]],
  [291,329,"UB6523005","1a1274522023ca9225997f6d4eb9c4e4a19a33a7db8d2c1e1669cf3b30ef6fc6",[19,50,73]],
  [292,330,"UB6523006","28cbd063b64df7d8196fa99620093e5a165b2176e5e8982c6520a5f24d3f42db",[19,50,73]],
  [293,331,"UB6523001","78eeaac9b8b21ad7ad724f24631ec19b325493cfcc93059d243c1c8dd2c33ee8",[19,50,73]],
  [295,333,"UB6521001","3679e82ed17780f4e8dcb759c2dcf37c2f2a6e571ad6d13d2a55d0066298d29f",[20,51,73]],
  [296,334,"UB6525001","2d5e9dc85cbf0df38a780b75b63bb8930ccd24a8dfd6d5bfb5ad8fd6465b00ac",[21,51,74]],
  [298,336,"UB6525003","f7608aa101dc3ba83abc5be95f655bad6ec3187315ab381da149652f529af64f",[21,51,74]],
  [299,337,"UB6521003","43b639f01834c1861d22dc845fd6d36e1ec47c6df92b31dec396f1083cffc2fa",[21,51,74]]
];

export function bookReference(row){
  const p=row.programme;
  const site=sites.find(([id,pid,code,key])=>row.id===id&&row.programmeId===pid&&p.id===pid&&
    p.officialCode===code&&row.identityKey===key);
  if(!site||row.academicSession!=null||p.university?.universityCode!=='UTHM'||p.level!=='BACHELOR_DEGREE'||
    row.source?.contentHash!=='64fc3c626b4686d39fd256ec5f5a08dccdf709f6d37b3b90c04b8593dd3ccc9b')return null;
  return {url:book,year:2026,code:site[2],pages:site[4],session:null,
    sha256:'5e59a19df7daeb41d9bedf7a51d75ee20b513b895e5c015d43e48ed47faa4d1b'};
}

// No current catalogue record certifies that every applicable route was checked.
// A verified individual clause cannot confer verification on the whole set.
export function admissionReview(row,requirements){
  const provider=row.programme.provider?.code||row.programme.university?.universityCode;
  const supported=requirements.filter(r=>r.offeringId===row.id&&officialCourseSource(r.sourceUrl,provider)&&
    (!r.conditions?.programmeCode||r.conditions.programmeCode===row.programme.officialCode)&&
    (r.academicSession==null||r.academicSession===row.academicSession));
  const reference=supported.length?null:bookReference(row)??spaceReference(row);
  return {status:(reference&&(!reference.kind||reference.kind==='SPACE_DIPLOMA'))||supported.some(r=>r.verificationStatus==='VERIFIED')?'PARTIALLY_VERIFIED':'NOT_VERIFIED',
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
