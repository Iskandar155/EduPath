// Test/report generator only. Never trains or creates real adoption records.
import {spawnSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {catalogueSource,readBundle} from './workflow.mjs';
import {validateBundle} from './validation.mjs';
const {catalogue,sha}=await catalogueSource(),workspace=fileURLToPath(new URL('./business-v1',import.meta.url));
const delivered=await readBundle(workspace),preflight=validateBundle(delivered,catalogue,sha);
const tests=spawnSync(process.execPath,['--test','--test-reporter=tap',
 fileURLToPath(new URL('./test_workflow.mjs',import.meta.url)),
 fileURLToPath(new URL('../course_profile_design_v1/test_design.mjs',import.meta.url))],{encoding:'utf8',windowsHide:true});
if(tests.error)throw tests.error;
const count=name=>Number(tests.stdout.match(new RegExp(`^# ${name} (\\d+)$`,'m'))?.[1]??NaN);
const report={phase:'4D.2',testedAt:new Date().toISOString(),tests:count('tests'),passed:count('pass'),failed:count('fail'),exitCode:tests.status,
 includedSuites:['Phase4D.2:26 tests','Phase4D.1:7 preservation/design tests'],
 deliveredDataset:{profiles:preflight.profiles,students:preflight.students,pairs:preflight.pairs,labels:preflight.labelled,
  adoptedProfiles:delivered.profiles.filter(p=>p.review.status==='ADOPTED_RESEARCH_PROVISIONAL').length,reviewReadyForFutureTraining:preflight.reviewReadyForFutureTraining,missingEvidence:preflight.missingEvidence},
 trainingPerformed:false,productionCodeChanged:false,mysqlAccessed:false,limitations:preflight.limitations,
 testOutput:tests.stdout,stderr:tests.stderr};
if(!Number.isFinite(report.tests))throw Error('Unable to parse test results; no report written');
const out=resolve(process.argv[2]||'machine_learning/course_profile_pilot_v1/test-results.json');
await writeFile(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({tests:report.tests,passed:report.passed,failed:report.failed,output:out,labels:preflight.labelled,ready:preflight.reviewReadyForFutureTraining}));
if(tests.status!==0)process.exitCode=1;
