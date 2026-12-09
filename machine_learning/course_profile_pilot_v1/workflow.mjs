// CLI: local editable JSON worksheets only. No training or model export command.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {VERSION,CATALOGUE,GRADES,SUBJECTS,businessProfiles,syntheticStudents,makePairs,blankProfileReview,fileDigest,courseHash,evidenceHash} from './data.mjs';
import {validateBundle,validateProfiles,validateStudents} from './validation.mjs';
export async function catalogueSource(){const raw=await readFile(new URL(CATALOGUE,import.meta.url),'utf8');return {catalogue:JSON.parse(raw),sha:fileDigest(raw)};}
export function bundleFrom(profiles,students,catalogueSha){return {
 manifest:{version:VERSION,purpose:'SYNTHETIC_RESEARCH_WORKSHEET_NOT_TRAINING_EXPORT',catalogueFileSha256:catalogueSha,
  gradeScale:GRADES,subjectCodes:SUBJECTS,plan:{profileIds:profiles.map(p=>p.profileId),studentRefs:students.map(s=>s.studentRef)},trainingEnabled:false},
 profiles,students,pairs:makePairs(profiles,students)};}
export async function readBundle(folder){const read=async name=>JSON.parse(await readFile(resolve(folder,name),'utf8'));return {
 manifest:await read('manifest.json'),profiles:await read('course-profiles.json'),students:await read('synthetic-students.json'),pairs:await read('pair-worksheet.json')};}
export async function writeNewBundle(folder,bundle){
 await mkdir(resolve(folder)); // Refuse any existing directory; no overwrite.
 for(const [name,data]of Object.entries({'manifest.json':bundle.manifest,'course-profiles.json':bundle.profiles,'synthetic-students.json':bundle.students,'pair-worksheet.json':bundle.pairs}))
  await writeFile(resolve(folder,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
}
export async function run(args){
 const [command,folder,extra,...rest]=args;
 if(!folder||rest.length)throw Error('Use: init NEW_DIR | validate DIR [--training-ready] | hashes DIR | rebuild SOURCE_DIR NEW_DIR');
 const {catalogue,sha}=await catalogueSource();
 if(command==='init'){
  if(extra)throw Error('init accepts one NEW directory');
  const b=bundleFrom(businessProfiles(catalogue),syntheticStudents(),sha),report=validateBundle(b,catalogue,sha);
  await writeNewBundle(folder,b);return {...report,created:resolve(folder),note:'All profile adoptions and 36 target labels are blank. No model trained.'};
 }
 if(command==='rebuild'){
  if(!extra)throw Error('rebuild needs a NEW output directory');
  const source=await readBundle(folder);
  // Explicitly reset review declarations in the NEW copy, never in the source.
  const profiles=source.profiles.map(p=>({...structuredClone(p),revision:p.revision+1,review:blankProfileReview()}));
  validateProfiles(profiles,catalogue);validateStudents(source.students);
  const b=bundleFrom(profiles,source.students,sha);const report=validateBundle(b,catalogue,sha);await writeNewBundle(extra,b);
  return {...report,created:resolve(extra),note:'NEW revision: all profile adoptions and pair reviews reset. Prior files/labels preserved unchanged in SOURCE_DIR.'};
 }
 const b=await readBundle(folder);
 if(command==='hashes'){
  if(extra)throw Error('hashes accepts one directory');
  // Allows completion of an in-progress manual attestation. Hashes are not approval.
  return {warning:'Copy hashes only after actual review. This command does not adopt profiles or labels.',
   courseReviewHashes:b.profiles.map(p=>({profileId:p.profileId,reviewedContentHash:courseHash(p)})),
   pairReviewHashes:b.pairs.map(p=>({pairId:p.pairId,reviewedEvidenceHash:evidenceHash(p)}))};
 }
 if(command!=='validate'||(extra&&extra!=='--training-ready'))throw Error('Unknown command or option; no training/export command exists');
 const report=validateBundle(b,catalogue,sha);
 if(extra==='--training-ready'&&!report.reviewReadyForFutureTraining)return {...report,exitCode:2,note:'REJECTED: profile adoption and genuine provisional pair reviews are required. No training or export performed.'};
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const result=await run(process.argv.slice(2));console.log(JSON.stringify(result,null,2));if(result.exitCode)process.exitCode=result.exitCode;}
 catch(e){console.error('Research validation error: '+e.message);process.exitCode=1;}
}
