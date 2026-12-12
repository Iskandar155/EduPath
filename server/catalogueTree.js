import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fiveFieldConfiguration} from './fiveFieldCourseModel.js';
import {invokeCourseModel} from './courseRanking.js';

const root=new URL('../machine_learning/catalogue_tree_v1/',import.meta.url);
const file=path=>readFile(new URL(path,root));
async function checked(path,sha){
  const bytes=await file(path);
  if(createHash('sha256').update(bytes).digest('hex')!==sha)throw Error('Catalogue model integrity');
  return bytes;
}

export async function catalogueConfiguration(){
  const original=await fiveFieldConfiguration(invokeCourseModel);
  const manifest=JSON.parse(await file('run-v1/manifest.json'));
  if(manifest.version!=='catalogue-tree-v1'||manifest.pilot!==original.metadata.sourceSha256)throw Error('Wrong source');
  await checked('../five_field_experiment_v1/run-v1/combined.joblib',original.expectedModelSha256);
  await checked('run-v1/tree.joblib',manifest.model);
  await checked('bridges.mjs',manifest.bridges);
  const registry=JSON.parse(await checked('additional.json',manifest.additional));
  const {default:bridges}=await import('../machine_learning/catalogue_tree_v1/bridges.mjs');
  const additional=bridges.map(({key,field,level,subjects,fingerprint})=>({key,field,level,subjects,fingerprint}));
  if(JSON.stringify(registry)!==JSON.stringify(additional))throw Error('Unmatched bridge');
  const mappings=[...original.registry.mappings,...bridges];
  if(new Set(mappings.map(m=>m.key)).size!==mappings.length)throw Error('Ambiguous mapping');
  return {...original,registry:{mappings},protocol:manifest.version,expectedModelSha256:manifest.model,
    metadata:{modelVersion:manifest.version,sourceSha256:manifest.pilot,bridgeRevision:manifest.bridges,
      labelOrigin:'SYNTHETIC_POLICY_GENERATED',mappingStatus:'RESEARCH_ASSUMPTION'},
    invoke:items=>invokeCourseModel(items,new URL('predict.py',root))};
}
