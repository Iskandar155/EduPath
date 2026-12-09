import {ASSESSMENT_VERSION,QUESTIONS} from '../shared/assessment.js';
import {V2_VERSION,V2_FIELDS,V2_QUESTIONS,LIKERT_OPTIONS,validLikert} from '../shared/assessmentV2.js';
import {assessmentError,validateAnswers,scoreAssessment} from './assessmentScoring.js';
export function questionnaire(version){
 if(version===ASSESSMENT_VERSION)return {version,questions:QUESTIONS};
 if(version===V2_VERSION)return {version,questions:V2_QUESTIONS,options:LIKERT_OPTIONS};
 throw assessmentError('VERSION_UNAVAILABLE',409);
}
export function validateVersionAnswers(version,answers,complete=false){
 questionnaire(version);
 if(version===ASSESSMENT_VERSION)return validateAnswers(answers,complete);
 if(!answers||Array.isArray(answers)||typeof answers!=='object'||Object.keys(answers).some(id=>!V2_QUESTIONS.some(q=>q.id===id)))throw assessmentError('INVALID_ANSWERS');
 for(const q of V2_QUESTIONS)if(Object.hasOwn(answers,q.id)?!validLikert(answers[q.id]):complete)throw assessmentError('INVALID_ANSWERS');
 return Object.fromEntries(V2_QUESTIONS.filter(q=>Object.hasOwn(answers,q.id)).map(q=>[q.id,answers[q.id]]));
}
export function scoreVersion(version,answers){
 if(version===ASSESSMENT_VERSION)return scoreAssessment(answers);
 const valid=validateVersionAnswers(version,answers,true),scores=Object.fromEntries(V2_FIELDS.map(f=>[f,0]));
 for(const q of V2_QUESTIONS)scores[q.field]+=valid[q.id];
 const sorted=V2_FIELDS.toSorted((a,b)=>scores[b]-scores[a]);
 const ranking=sorted.map(category=>({category,score:scores[category],percentage:scores[category]/15*100,rank:sorted.findIndex(f=>scores[f]===scores[category])+1,tied:sorted.filter(f=>scores[f]===scores[category]).length>1}));
 const primaryTies=sorted.filter(f=>scores[f]===scores[sorted[0]]);
 return {version:V2_VERSION,totalQuestions:15,questionsPerField:3,maximumPerField:15,minimumPerField:3,formula:'raw score / 15 * 100',scores,ranking,primary:primaryTies.length===1?primaryTies[0]:null,primaryTies,meaning:'EXPRESSED_INTEREST_NOT_APTITUDE_OR_ELIGIBILITY'};
}
