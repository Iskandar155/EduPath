// Separate synthetic experiment. No approval of human labels, database or application writes.
import {readFile,writeFile,mkdir,readdir,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalogueSource,readBundle} from '../course_profile_pilot_v1/workflow.mjs';
import {validateBundle,validateProfiles} from '../course_profile_pilot_v1/validation.mjs';
import {SUBJECTS,GRADES,GRADE_POINTS,digest,fileDigest,courseHash,makeCourseProfile,mapSubjects} from '../course_profile_pilot_v1/data.mjs';
const ml=fileURLToPath(new URL('../',import.meta.url));
const {catalogue,sha}=await catalogueSource();
const prior=JSON.parse(await readFile(join(ml,'course_evidence_pilot_v1/review-2026-12-08/proposed-mapping.json'),'utf8'));
const notes=JSON.parse(await readFile(new URL('./source-notes.json',import.meta.url),'utf8'));
const sessions=join(ml,'course_profile_review_ui/local-revisions/sessions'),candidates=[];
for(const session of await readdir(sessions))for(const step of await readdir(join(sessions,session))){const path=join(sessions,session,step);try{const b=await readBundle(path);validateBundle(b,catalogue,sha);candidates.push({path,b,time:(await stat(join(path,'pair-worksheet.json'))).mtimeMs});}catch{}}
candidates.sort((a,b)=>b.time-a.time);const latest=candidates[0];if(!latest||latest.b.profiles.length!==3||latest.b.profiles.some(p=>p.review.status!=='ADOPTED_RESEARCH_PROVISIONAL'))throw Error('Latest checkpoint must retain three actual adopted Business profiles.');
const presets={
 quantitative:['CENTRAL','NOT_EMPHASISED','SUPPORTING','SUPPORTING','NOT_EMPHASISED'],
 physical:['CENTRAL','CENTRAL','SUPPORTING','SUPPORTING','NOT_EMPHASISED']
};
const specifications=[
 [413,375,'quantitative',['utm-computing'],'Software curriculum structure is recorded, but direct school-topic equivalence is not verified. Use the same provisional quantitative/communication profile as Data Engineering; do not invent a distinction.'],
 [414,376,'quantitative',['utm-data-web'],'The official course menu includes discrete structures and statistical analysis. Mathematics emphasis is a provisional broad preparation hypothesis; whole-subject Form 3 transfer is not validated.'],
 [417,379,'physical',['utm-bio-web'],'The official historical course menu combines computational mathematics and biological topics. Joint Mathematics/Science emphasis is an explicit research hypothesis, not an established Form 3 bridge or confirmed current intake syllabus.'],
 [187,1873,'quantitative',[],'No suitable exact degree curriculum bridge in the inspected inventory. Use a shared provisional numerical/communication ICT hypothesis; do not manufacture differences between the two ICT degrees.'],
 [363,325,'quantitative',[],'The available UTHM ICT evidence belongs to diploma 322, not this degree. Do not transfer it as official evidence. Retain the same explicitly assumed profile as the other ICT degree.'],
 [115,1729,'quantitative',[],'Available AC110/MAT112 evidence concerns a diploma, not AC240. A generic numerical/communication accounting research hypothesis is used, with no claimed degree-specific curriculum verification.'],
 [449,411,'quantitative',[],'No exact degree module bridge established. Keep the same numerical/communication accounting assumption as AC240 instead of forcing different ranks.'],
 [399,361,'physical',['utm-civil','form3-math','form3-science'],'Prior pilot identifies limited drawing and mechanics topic overlap. Central Mathematics/Science and supporting languages remain whole-subject research assumptions, pending human review.'],
 [400,362,'physical',[],'Exact electrical degree curriculum bridge is unavailable in the inspected inventory. Use a broad Mathematics/Science preparation hypothesis; not transferred official civil curriculum.'],
 [404,366,'physical',[],'Exact mechanical degree curriculum bridge is unavailable in the inspected inventory. Use the same broad Mathematics/Science hypothesis as other engineering choices; no invented specialisation weights.']
];
const profiles=[...structuredClone(latest.b.profiles)],audit=[];
for(const [id,oid,preset,refs,rationale] of specifications){
 const c=catalogue.find(c=>c.programmeId===id),o=c?.offerings.find(o=>o.offeringId===oid);
 if(!o||c.level!=='BACHELOR_DEGREE')throw Error('Exact degree identity unavailable');
 const values=mapSubjects(s=>presets[preset][SUBJECTS.indexOf(s)]);
 const reasons=mapSubjects(s=>`${rationale} ${s}: ${values[s]} is RESEARCH_ASSUMPTION, not an official subject demand, admission grade or human-approved label.`);
 profiles.push(makeCourseProfile(c,o,values,reasons));
 audit.push({programmeId:id,offeringId:oid,profileId:`CP-${id}-${oid}`,sourceRefs:refs,rationale,
  humanReviewStatus:'PENDING_HUMAN_REVIEW',emphasisBasis:'RESEARCH_ASSUMPTION',
  unknowns:['Exact current offering curriculum applicability and pedagogical transfer are unverified.',...(!refs.length?['No exact programme curriculum source established; catalogue names identify candidates only.']:[])],
  descriptionAvailable:Boolean(o.facts.description),structureAvailable:Boolean(o.facts.structure)});
}
validateProfiles(profiles,catalogue);
if(new Set(profiles.map(p=>p.recordedFacts.programmeId)).size!==13)throw Error('Expected 13 distinct programmes.');
const preservedFiles={};async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){
 if(['.venv','__pycache__','five_field_experiment_v1'].includes(e.name))continue;const path=join(dir,e.name);
 if(e.isDirectory())await walk(path);else if(e.isFile())preservedFiles[path]=fileDigest(await readFile(path));
}}await walk(ml);
const source={version:'five-field-experiment-source-v1',experimentalOnly:true,productionEnabled:false,
 sourceCheckpoint:latest.path,sourceBundleHash:digest(latest.b),profiles,subjects:SUBJECTS,grades:GRADES,gradePoints:GRADE_POINTS,
 courseHashes:Object.fromEntries(profiles.map(p=>[p.profileId,courseHash(p)])),
 profileProvenance:'Three original actual Business adoptions unchanged; ten new AI-assisted experimental research assumptions remain PROPOSED with blank human review declarations.',
 catalogueSha256:sha,
 catalogue:catalogue.map(c=>({programmeId:c.programmeId,name:c.name,officialCode:c.officialCode,field:c.field,level:c.level,university:c.university.code,offerings:c.offerings.map(o=>({offeringId:o.offeringId,campus:o.facts.campus}))})),
 evidenceAudit:audit,sources:[...prior.sources,...notes],sourceBundleDecisionCount:latest.b.pairs.filter(p=>p.decision.status==='NOT_REVIEWED').length};
const out=resolve(process.argv[2]||'machine_learning/five_field_experiment_v1/input-v1');await mkdir(out);
const content=JSON.stringify(source,null,2)+'\n';await writeFile(join(out,'source.json'),content,{flag:'wx'});
await writeFile(join(out,'manifest.json'),JSON.stringify({sourceSha256:fileDigest(content),preservedFiles},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({profiles:profiles.length,unchangedBusinessAdoptions:3,newUnadoptedAssumptions:10,preservedFiles:Object.keys(preservedFiles).length,out}));
