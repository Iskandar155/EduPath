// Produces DESIGN templates, not student data, training labels or model inputs.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {VERSION,TOPICS,profileSchema,template,pilot,summarise,sha} from './design.mjs';
const base=new URL('../course_coverage_v2/catalogue-2026-12-08/',import.meta.url);
const paths=['visible-courses.json','attributes.json'];
const content=await Promise.all(paths.map(p=>readFile(new URL(p,base),'utf8')));
const [courses,attributes]=content.map(JSON.parse);
const destination=resolve(process.argv[2]||'machine_learning/course_profile_design_v1/proposal-v1');
const artifacts={
 'course-profile.schema.json':profileSchema,
 'taxonomy.json':{version:VERSION,status:'PROPOSED_RESEARCH_VOCABULARY_NOT_OFFICIAL',topics:TOPICS},
 'course-profile-templates.json':courses.map(template),
 'pilot-candidates.json':pilot(courses),
 'coverage-feasibility.json':{basis:'FROZEN_REAL_CATALOGUE_2026-12-08_NOT_FRESH_MYSQL_QUERY',fields:summarise(courses,attributes)},
 'manifest.json':{version:VERSION,purpose:'DESIGN_ONLY_NO_LABELS_NO_INFERENCE',sourceHashes:Object.fromEntries(paths.map((p,i)=>[p,sha(content[i])])),
  programmes:courses.length,offerings:courses.reduce((n,c)=>n+c.offerings.length,0),allAcademicMappingsUnknown:true}
};
await mkdir(destination); // No overwrite of an earlier proposal revision.
for(const [name,data] of Object.entries(artifacts))await writeFile(resolve(destination,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
for(let i=0;i<paths.length;i++)if(sha(await readFile(new URL(paths[i],base),'utf8'))!==sha(content[i]))throw Error('Source changed during design generation');
console.log(JSON.stringify({destination,programmes:courses.length,offerings:artifacts['manifest.json'].offerings,pilotCandidates:artifacts['pilot-candidates.json'].length,trained:false}));
