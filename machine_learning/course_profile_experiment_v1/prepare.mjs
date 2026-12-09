// Freeze actual adopted profiles through the existing validators. No database access.
import {readFile,readdir,stat,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readBundle,catalogueSource} from '../course_profile_pilot_v1/workflow.mjs';
import {validateBundle} from '../course_profile_pilot_v1/validation.mjs';
import {digest,fileDigest,courseHash,GRADES,GRADE_POINTS,SUBJECTS} from '../course_profile_pilot_v1/data.mjs';
const ml=fileURLToPath(new URL('../',import.meta.url));
if(process.argv[2]==='--verify'){
 const m=JSON.parse(await readFile(resolve(process.argv[3]),'utf8'));
 for(const [path,hash]of Object.entries(m.preservedFiles))if(fileDigest(await readFile(path))!==hash)throw Error('Preservation failed: '+path);
 console.log(JSON.stringify({preservationPassed:true,files:Object.keys(m.preservedFiles).length}));
}else{
 const output=resolve(process.argv[2]||'machine_learning/course_profile_experiment_v1/input-v1');
 const {catalogue,sha}=await catalogueSource();const candidates=[];
 const sessions=join(ml,'course_profile_review_ui/local-revisions/sessions');
 for(const session of await readdir(sessions))for(const step of await readdir(join(sessions,session))){
  const path=join(sessions,session,step);try{const b=await readBundle(path);validateBundle(b,catalogue,sha);candidates.push({path,b,time:(await stat(join(path,'pair-worksheet.json'))).mtimeMs});}catch{/* Ignore incomplete/invalid checkpoints, not valid unadopted work. */}
 }
 candidates.sort((a,b)=>b.time-a.time);const latest=candidates[0];if(!latest)throw Error('No actual valid review checkpoint.');
 const b=latest.b;
 if(b.profiles.length!==3||b.profiles.some(p=>p.review.status!=='ADOPTED_RESEARCH_PROVISIONAL'||p.recordedFacts.field!=='BUSINESS_STUDIES'))throw Error('Latest valid checkpoint must contain three actually adopted Business profiles. Do not use an older adoption.');
 const expected=['165:1812','167:1822','169:1836'];if(JSON.stringify(b.profiles.map(p=>`${p.recordedFacts.programmeId}:${p.recordedFacts.offeringId}`).sort())!==JSON.stringify(expected))throw Error('Business pilot identity mismatch.');
 const preservedFiles={};const keep=async path=>preservedFiles[resolve(path)]=fileDigest(await readFile(path));
 for(const c of candidates)for(const f of ['manifest.json','course-profiles.json','synthetic-students.json','pair-worksheet.json'])await keep(join(c.path,f));
 for(const f of ['manifest.json','course-profiles.json','synthetic-students.json','pair-worksheet.json'])await keep(join(ml,'course_profile_pilot_v1/business-v1',f));
 async function walk(dir){for(const ent of await readdir(dir,{withFileTypes:true})){
  if(['.venv','__pycache__','course_profile_experiment_v1'].includes(ent.name))continue;
  const path=join(dir,ent.name);if(ent.isDirectory())await walk(path);else if(/\.(joblib|pkl|pickle|onnx)$/.test(ent.name))await keep(path);
 }}await walk(ml);
 const source={version:'adopted-business-input-v1',sourceCheckpoint:latest.path,sourceBundleHash:digest(b),
  grades:GRADES,gradePoints:GRADE_POINTS,subjects:SUBJECTS,profiles:b.profiles,
  courseHashes:Object.fromEntries(b.profiles.map(p=>[p.profileId,courseHash(p)])),
  sourceDecisionCounts:{unreviewed:b.pairs.filter(p=>p.decision.status==='NOT_REVIEWED').length,total:b.pairs.length},
  scope:'Actual profile adoption ONLY. No adoption of synthetic labels or use of reviewed pair targets.'};
 const serialized=JSON.stringify(source,null,2)+'\n';await mkdir(output);
 await writeFile(join(output,'source.json'),serialized,{flag:'wx'});
 await writeFile(join(output,'manifest.json'),JSON.stringify({version:'experiment-input-v1',sourceSha256:fileDigest(serialized),preservedFiles},null,2)+'\n',{flag:'wx'});
 for(const [path,hash]of Object.entries(preservedFiles))if(fileDigest(await readFile(path))!==hash)throw Error('Source changed during freeze.');
 console.log(JSON.stringify({source:latest.path,output,profiles:3,originalDecisionCounts:source.sourceDecisionCounts,preservedFiles:Object.keys(preservedFiles).length}));
}
