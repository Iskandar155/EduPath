import {V2_VERSION,V2_QUESTIONS,validLikert} from '../shared/assessmentV2.js';
import {roadmapAssessment} from './roadmapAssessment.js';
import {orderedRecommendations} from './recommendationQueries.js';

// Completion is a submitted attempt, not the answer count of a newer draft.
// Historical attempts remain in history, not in current questionnaire progress.
export const completedAssessmentWhere = () => ({
  questionnaireVersion: V2_VERSION, completedAt: { not: null }, user: { role: 'STUDENT' }
});
export function dashboardProgress({user, attempts=[]}) {
  const current=attempts.filter(a=>a.questionnaireVersion===V2_VERSION);
  const assessmentCompleted=current.filter(a=>a.completedAt).length;
  const draft=current.find(a=>!a.completedAt&&a.activeUserId===user.id);
  const answered=V2_QUESTIONS.filter(q=>validLikert(draft?.answers?.[q.id])).length;
  const draftProgress=draft?Math.round(answered/15*100):null;
  const p=user.studentProfile||{};
  // Seven core personal fields; race and biography are optional.
  const values=[user.name,user.email,user.phone,p.icNumber,p.dateOfBirth,p.gender,p.nationality];
  const filled=values.filter(v=>typeof v==='string'?Boolean(v.trim()):Boolean(v)).length;
  return {assessmentCompleted,assessmentAttempts:current.length,
    assessmentComplete:assessmentCompleted>0,assessmentProgress:assessmentCompleted?100:(draftProgress??0),
    hasDraft:Boolean(draft),draftProgress,legacyAssessment:false,
    profileProgress:Math.round(filled/values.length*100),profileFieldsFilled:filled,profileFieldsTotal:values.length};
}

export function dashboardNextSteps(s) {
  const steps=[];
  if(!s.assessmentComplete||s.hasDraft)steps.push({id:s.hasDraft?'resumeAssessment':'assessment',href:'/student/career-assessment'});
  if(s.results<3)steps.push({id:'academics',href:'/student/academic-results'});
  if(s.profileProgress<100)steps.push({id:'profile',href:'/student/profile'});
  if(s.assessmentComplete&&s.results>=3)steps.push({id:'roadmap',href:'/student/roadmap'});
  if(s.results>=3)steps.push({id:'reviewAcademics',href:'/student/academic-results'});
  steps.push({id:s.favorites?'universities':'favorites',href:'/student/universities'});
  return steps;
}

export async function studentDashboard(db,user,recommendationInclude) {
  const [results,attempts,favorites,recommendations,latestRecommendations]=await Promise.all([
    db.academicResult.count({where:{userId:user.id}}),
    db.assessmentAttempt.findMany({where:{userId:user.id},select:{id:true,completedAt:true,activeUserId:true,questionnaireVersion:true,answers:true}}),
    db.favorite.count({where:{userId:user.id}}),
    db.recommendation.count({where:{userId:user.id}}),
    orderedRecommendations(db,{where:{userId:user.id},include:recommendationInclude,take:3})
  ]);
  const statistics={results,favorites,recommendations,...dashboardProgress({user,attempts})};
  return {statistics,latestRecommendations,tasks:dashboardNextSteps(statistics),careerAssessment:await roadmapAssessment(db,user.id)};
}
