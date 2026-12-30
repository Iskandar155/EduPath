import 'dotenv/config';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fiveFieldConfiguration} from '../server/fiveFieldCourseModel.js';

async function available(env) {
  const config=await fiveFieldConfiguration();
  const model=await readFile(new URL('../machine_learning/five_field_experiment_v1/run-v1/combined.joblib',import.meta.url));
  if(createHash('sha256').update(model).digest('hex')!==config.expectedModelSha256)return false;
  const python=env.COURSE_RECOMMENDATION_PYTHON||fileURLToPath(new URL('../machine_learning/.venv/Scripts/python.exe',import.meta.url));
  return spawnSync(python,['-c','import sklearn, joblib, numpy'],{windowsHide:true,stdio:'ignore',timeout:15000}).status===0;
}

// This launcher alone supplies local defaults. Direct API starts never import it.
export async function configureLocal(env,check=available) {
  if(env.NODE_ENV && env.NODE_ENV!=='development')return;
  env.COURSE_RECOMMENDATION_PREVIEW_ENABLED??='true';
  env.COURSE_RECOMMENDATION_MODEL??='five-field-v1';
  if(env.COURSE_RECOMMENDATION_PREVIEW_ENABLED!=='true'||env.COURSE_RECOMMENDATION_MODEL!=='five-field-v1'||
     env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED==='false')return;
  let ready=false;
  try{ready=await check(env);}catch{ /* Private evidence is deliberately absent on public clones. */ }
  env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=ready?'true':'false';
  if(ready && env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED!=='false'){
    try{
      const {catalogueConfiguration}=await import('../server/catalogueTree.js');
      env.COURSE_RECOMMENDATION_CATALOGUE_VERSION??='v2';
      await catalogueConfiguration(env.COURSE_RECOMMENDATION_CATALOGUE_VERSION);
      env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED='true';
      console.log(env.COURSE_RECOMMENDATION_CATALOGUE_VERSION==='v2'
        ?'Trusted catalogue tree available for automatic local roadmaps.':'Legacy catalogue version: automatic ranking disabled.');
      return;
    }catch{env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED='false';}
  }
  console.log('Automatic ranking unavailable. Using unranked catalogue references.');
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  process.env.COURSE_RECOMMENDATION_PREVIEW_ENABLED??='true';
  const {startApi}=await import('../server/index.js');
  startApi('127.0.0.1');
}
