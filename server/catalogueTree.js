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

// API-only deployments retain v1 unless explicitly configured. No client-supplied path.
export async function catalogueConfiguration(version=process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION||'v1'){
  if(!['v1','v2'].includes(version))throw Error('Unknown catalogue version');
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
  if(version==='v2'){
    const folder='../catalogue_tree_v2/';
    const next=JSON.parse(await checked(folder+'run-v2/manifest.json',
      '3c3376c55e7a62015eb093614d0d8f4f4fda512f0f4b8fe829716dde8670a63f'));
    const inputs=next.inputs;
    if(inputs.version!=='catalogue-tree-v2')throw Error('Unexpected catalogue protocol');
    await Promise.all([
      checked('run-v1/manifest.json',inputs.baseline),checked('predict.py',inputs.featuresSource),
      checked(folder+'evidence.json',inputs.evidence),checked(folder+'engine.py',inputs.adapter),
      checked(folder+'run-v2/tree.joblib',next.model)
    ]);
    const sites=JSON.parse(await checked(folder+'profiles.json',inputs.profiles));
    mappings.push(...sites);
    if(new Set(mappings.map(m=>m.key)).size!==mappings.length)throw Error('Duplicate site');
    return {...original,registry:{mappings},protocol:inputs.version,expectedModelSha256:next.model,
      metadata:{modelVersion:inputs.version,sourceSha256:manifest.pilot,bridgeRevision:inputs.profiles,
        labelOrigin:'SYNTHETIC_POLICY_GENERATED',mappingStatus:'RESEARCH_ASSUMPTION'},
      invoke:items=>invokeCourseModel(items,new URL(folder+'engine.py',root))};
  }
  return {...original,registry:{mappings},protocol:manifest.version,expectedModelSha256:manifest.model,
    metadata:{modelVersion:manifest.version,sourceSha256:manifest.pilot,bridgeRevision:manifest.bridges,
      labelOrigin:'SYNTHETIC_POLICY_GENERATED',mappingStatus:'RESEARCH_ASSUMPTION'},
    invoke:items=>invokeCourseModel(items,new URL('predict.py',root))};
}
