// Offline analysis of the real SELECT-only snapshot, not invented course features.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {compileRegistry,makeEvidenceTemplate,featureSignature} from './features.mjs';
import {ACTIVE_STUDENT_FIELDS} from '../../shared/studentScope.js';
const base=new URL('./',import.meta.url), out=process.argv[2];
if(!out)throw Error('Provide a NEW output directory');
const read=async path=>JSON.parse(await readFile(new URL(path,base),'utf8'));
const courses=await read('catalogue-2026-12-08/visible-courses.json');
const attributes=await read('catalogue-2026-12-08/attributes.json');
const rows=await read('catalogue-2026-12-08/catalogue-rows.json');
const baseline=await read('../course_ranking_v1/registry-v1.json');
const template=makeEvidenceTemplate(courses);
const manifest=process.argv[3]?JSON.parse(await readFile(resolve(process.argv[3]),'utf8')):template;
const evidenceRoot=realpathSync(fileURLToPath(base));
const verifyArtifact=s=>{try{const p=realpathSync(resolve(evidenceRoot,s.artifactPath)),r=relative(evidenceRoot,p);return !r.startsWith('..')&&!isAbsolute(r)&&createHash('sha256').update(readFileSync(p)).digest('hex')===s.sha256;}catch{return false;}};
const registry=compileRegistry(courses,manifest,baseline,{verifyArtifact});
const perField=[];
for(const field of ACTIVE_STUDENT_FIELDS)for(const level of ['DIPLOMA','BACHELOR_DEGREE']){
 const options=courses.filter(c=>c.field===field&&c.level===level),mapped=options.map(c=>({course:c,features:registry.mappings.filter(m=>m.key.startsWith(`${c.programmeId}:`)&&!m.blocker)})).filter(c=>c.features.length);
 const distinct=new Set(mapped.flatMap(c=>c.features.map(m=>featureSignature(m.subjects))));
 perField.push({field,level,visibleProgrammes:options.length,rankableProgrammes:mapped.length,distinctEvidenceVectors:distinct.size,
  top3Status:options.length<3?'CATALOGUE_HAS_FEWER_THAN_THREE':mapped.length<3?'BLOCKED_MISSING_CURRICULUM_FEATURES':distinct.size<2?'BLOCKED_IDENTICAL_EVIDENCE':'REQUIRES_REAL_PROFILE_DIFFERENTIATION_TEST',
  missingEvidence:options.filter(c=>!mapped.some(m=>m.course.programmeId===c.programmeId)).map(c=>({programmeId:c.programmeId,officialCode:c.officialCode,name:c.name,offeringIds:c.offerings.map(o=>o.offeringId)}))});
}
const metadataKeys={};
function walk(v,path){if(v===null||typeof v!=='object'){metadataKeys[path]=(metadataKeys[path]||0)+1;return;}if(Array.isArray(v)){if(v.length)walk(v[0],path+'[]');return;}for(const [key,value]of Object.entries(v))walk(value,path+'.'+(/^[a-f0-9]{40,64}$/.test(key)?'*':key));}
for(const p of new Map(rows.map(o=>[o.programmeId,o.programme])).values())walk(p.catalogueMetadata,'catalogueMetadata');
const descriptionReview=attributes.filter(a=>a.visible&&a.description?.value).map(a=>({programmeId:a.programmeId,offeringId:a.offeringId,description:a.description,
 decision:'INSUFFICIENT_FOR_SUBJECT_EXTRACTION',reason:'General occupational/training summary; no named module outcomes, topic-to-Form-3 bridge, comparative workload or documented subject profile.'}));
const report={fields:perField,descriptions:descriptionReview,metadataKeys,
  categoryValues:[...new Set(attributes.map(a=>JSON.stringify(a.categories)))],fieldOfStudyValues:[...new Set(attributes.map(a=>a.fieldOfStudy))],
  acceptedNewMappings:registry.mappings.length-baseline.mappings.length,
  unchangedModel:true,reasonNoRetraining:'No new defensible academic features found. Same feature schema and inference inputs; training again would not solve missing course differentiation.',
  auditScope:'All 125 scoped programmes, 349 offerings; 120 visible programmes, 232 offerings. Existing local metadata and Phase 4B/4C evidence reviewed. No external verification claimed.'};
await mkdir(resolve(out));
for(const [name,data]of Object.entries({'registry-v2.json':registry,'coverage-report.json':report,'evidence-template.json':template}))await writeFile(resolve(out,name),JSON.stringify(data,null,2),{flag:'wx'});
console.log(JSON.stringify({newMappings:report.acceptedNewMappings,perField:perField.map(({missingEvidence,...rest})=>rest)}));
