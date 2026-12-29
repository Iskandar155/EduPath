// Inputs only. No writes, precomputed recommendations, official rules or test results.
import {randomUUID} from 'node:crypto';
import {V2_QUESTIONS, V2_FIELDS} from '../../shared/assessmentV2.js';
import {localMinute} from '../../shared/reminders.js';
import {REPORT_TYPES} from '../../shared/reports.js';

export const gradeVectors = {
  baseline:['A','A','C','C','B'], mathOnly:['E','A','C','C','B'],
  incomplete:['A',null,'C','C','B'], excellent:['A','A','A','D',null],
  good:['A','B','B','D',null], satisfactory:['A','B','C','D',null],
  improve:['C','C','D','E',null], empty:[]
};

export function academicInputs(subjects, scenario) {
  const codes=['MATH','SCI','BI','BM','HIST'];
  return gradeVectors[scenario].flatMap((grade,index)=>{
    if (!grade) return [];
    const subject=subjects.find(s=>s.code===codes[index]);
    if (!subject?.id) throw Error('Missing isolated subject: '+codes[index]);
    return [{subjectId:subject.id,grade}];
  });
}

export function assessmentInputs(...leaders) {
  if (!leaders.length || !leaders.every(f=>V2_FIELDS.includes(f))) throw Error('Unsupported assessment field');
  return Object.fromEntries(V2_QUESTIONS.map(q=>[q.id,leaders.includes(q.field)?5:2]));
}

// Resolve a real visible target from the isolated catalogue, never guess IDs.
export function bookmarkTargets({university,offering,pathway}) {
  if (!university?.id || !offering?.id || !pathway?.id ||
      offering.programme?.universityId !== university.id) throw Error('Missing or mismatched fixture targets');
  return {universityId:university.id, offeringId:offering.id, pathwayId:pathway.id};
}

export function formalData(now = new Date()) {
  const account = role => ({role, name:'Synthetic '+role, email:randomUUID()+'@example.invalid',
    password:randomUUID()+'Aa1!'});
  const reminder = minutes => {
    const [date,time]=localMinute(new Date(now.getTime()+minutes*60000)).split(' ');
    return {title:'Synthetic reminder',description:'Test schedule',enabled:true,category:'ACADEMIC',date,time};
  };
  return {
    owner:account('STUDENT'), peer:account('STUDENT'), admin:account('ADMIN'),
    disposable:account('STUDENT'), replacementPassword:randomUUID()+'Aa1!',
    assessments:V2_FIELDS.map(field=>({field,answers:assessmentInputs(field)})),
    tie:assessmentInputs('COMPUTING','ICT'),
    roadmaps:V2_FIELDS.map(selectedField=>({format:'unified-v1',request:{mode:'CUSTOM',selectedField}})),
    fromAssessment:{format:'unified-v1',request:{mode:'ASSESSMENT'}},
    // Submit initial state then edit through the API; capture returned snapshot IDs.
    historySequence:['baseline','mathOnly','mathOnly','empty'],
    reminders:{near:reminder(3),future:reminder(1440)},
    reports:REPORT_TYPES.map(({id,category,title})=>({id,category,name:title[1]})),
    reportFilters:{language:'en',status:'ACTIVE'},
    edit:{name:'Synthetic Updated'}
  };
}
