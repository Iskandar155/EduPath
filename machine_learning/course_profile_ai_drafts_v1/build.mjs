// Bind ONE-OFF AI-authored suggestions to inspected evidence; no model or DB calls.
import {readdir,readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readBundle,catalogueSource} from '../course_profile_pilot_v1/workflow.mjs';
import {validateBundle} from '../course_profile_pilot_v1/validation.mjs';
import {digest,evidenceHash,courseHash,RUBRIC,SUBJECTS} from '../course_profile_pilot_v1/data.mjs';
import {cases,profilePatterns} from './authored.mjs';
import {suggestionHash,validateDrafts} from '../course_profile_review_ui/ai-drafts.mjs';
const root=fileURLToPath(new URL('../course_profile_review_ui/local-revisions/sessions/',import.meta.url));
const {catalogue,sha}=await catalogueSource();
let source=process.argv[3];
if(!source){const paths=[];for(const session of await readdir(root))for(const step of await readdir(join(root,session))){
 const folder=join(root,session,step);try{const b=await readBundle(folder);validateBundle(b,catalogue,sha);paths.push({folder,mtime:(await stat(join(folder,'pair-worksheet.json'))).mtimeMs});}catch{/* Incomplete writes cannot be review sources. */}}
 paths.sort((a,b)=>b.mtime-a.mtime);if(!paths.length)throw Error('No valid actual local checkpoint found.');source=paths[0].folder;
}
source=resolve(source);const bundle=await readBundle(source);validateBundle(bundle,catalogue,sha);
if(bundle.profiles.length!==3||bundle.pairs.length!==36||bundle.profiles.some(p=>p.review.status!=='ADOPTED_RESEARCH_PROVISIONAL'))throw Error('Latest checkpoint must have all three actually adopted profiles and 36 pairs. Do not fall back to an older adoption.');
const before=digest(bundle),suggestions=bundle.pairs.map(pair=>{
 const profile=bundle.profiles.find(p=>p.profileId===pair.context.courseProfileRef);
 const scenario=cases.find(c=>digest(c.grades)===digest(SUBJECTS.map(s=>pair.evidence.grades[s])));
 const key=Object.keys(profilePatterns).find(k=>digest(profilePatterns[k])===digest(pair.features.courseEmphasis));
 if(!scenario||!key)throw Error('Evidence differs from the inspected one-off AI draft cases; fresh AI authoring required, not a guessed label.');
 const [suggestedLabel,strength,need,suggestedRationale]=scenario.drafts[key];
 const suggestion={pairId:pair.pairId,status:'AI_ASSISTED_DRAFT',adoptionStatus:'NOT_RESEARCHER_ADOPTED',researcherRef:null,reviewedAt:null,acknowledged:false,
  evidenceHash:evidenceHash(pair),courseContentHash:courseHash(profile),profileAdoptionHash:digest(profile.review),
  suggestedLabel,academicStrengths:[strength],preparationNeeds:[need],
  uncertainty:['Whole-subject Form 3 grades are coarse evidence; the adopted course relevance remains a provisional research assumption.',
   'This AI-authored suggestion is not independent educational ground truth, expert validation, admission eligibility or a prediction of success.',
   ...SUBJECTS.filter(s=>pair.evidence.grades[s]===null).map(s=>`${s} is missing, not a recorded F. No value has been imputed.`)],suggestedRationale};
 return {...suggestion,draftHash:suggestionHash(suggestion)};
});
const drafts={version:'ai-business-drafts-v1',setId:'AI-BUSINESS-2026-12-08-v1',status:'AI_ASSISTED_DRAFT',adoptionStatus:'NOT_RESEARCHER_ADOPTED',
 generationMethod:'ONE_OFF_AI_AUTHORED_NOT_MODEL_PREDICTION',generatedAt:new Date().toISOString(),rubricRevision:RUBRIC,
 sourceCheckpoint:source,sourceBundleHash:before,
 evidenceBasis:'Only recorded synthetic grades, actually adopted subject-emphasis assumptions and the research rubric. IDs/names/institutions/entry requirements are identity context, not suitability predictors.',
 limitations:'Suggestions may anchor the researcher. Accepting an AI suggestion is AI-assisted provisional adoption, NOT an independent blind review. No formula, model training or Top3 ranking is supplied.',suggestions};
validateDrafts(drafts,bundle,{requireFresh:true});
const out=resolve(process.argv[2]||'machine_learning/course_profile_ai_drafts_v1/draft-v1');await mkdir(out);
await writeFile(join(out,'ai-suggestions.json'),JSON.stringify(drafts,null,2)+'\n',{flag:'wx'});
if(digest(await readBundle(source))!==before)throw Error('Source checkpoint changed during draft preparation.');
console.log(JSON.stringify({source,output:join(out,'ai-suggestions.json'),count:suggestions.length,counts:Object.fromEntries([...new Set(suggestions.map(s=>s.suggestedLabel))].map(l=>[l,suggestions.filter(s=>s.suggestedLabel===l).length])),sourceUnchanged:true,reviewedDecisionsUnchanged:true},null,2));
