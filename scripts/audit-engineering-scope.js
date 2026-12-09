// Read-only catalogue evidence and integrity audit; writes reports, never MySQL.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {REVIEWED_PROGRAMME_SCOPE,programmeSubfield} from '../shared/studentScope.js';
import {offeringInclude} from '../server/catalogue.js';
import {publicCourse} from '../server/courseDetails.js';
import {roadmapOfferingVisible} from '../server/roadmapEngine.js';
const db=new PrismaClient(),dir='docs/engineering-scope',hash=x=>createHash('sha256').update(x).digest('hex');
const protectedFiles=['server/academicTree.js','server/decisionTree.js','server/assessmentScoring.js','shared/assessment.js'];
try{
 await mkdir(dir,{recursive:true});const integrity={files:{},models:{}};
 for(const file of protectedFiles)integrity.files[file]=hash(await readFile(file));
 for(const model of ['user','studentProfile','academicResult','careerAnswer','assessmentAttempt','university','degreeProgramme','programmeOffering','programmeEntryRequirement','recommendation','favorite','subjectPackage','educationPathway','pathwayProgrammeRelation','programmeSource','educationProvider','programmeImportLog','careerQuestion','subject','report']){const rows=await db[model].findMany({orderBy:{id:'asc'}});integrity.models[model]={count:rows.length,hash:hash(JSON.stringify(rows))};}
 const previousMappings=REVIEWED_PROGRAMME_SCOPE.filter(p=>p.field!=='ENGINEERING');
 if(process.argv.includes('--baseline')){await writeFile(dir+'/baseline.json',JSON.stringify({integrity,previousMappings},null,2),{flag:'wx'});console.log('Read-only baseline saved.');}
 else{
  const baseline=JSON.parse(await readFile(dir+'/baseline.json','utf8'));assert.deepEqual(integrity,baseline.integrity,'Protected algorithms or database rows changed');assert.deepEqual(previousMappings,baseline.previousMappings,'Original four-field mappings changed');
  const rows=await db.degreeProgramme.findMany({include:{provider:true,university:true},orderBy:{id:'asc'}}),offerings=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
  const relevant=p=>programmeSubfield(p)==='ENGINEERING'||(p.categories||[]).includes('ENGINEERING')||/engineer|kejuruteraan|teknologi.*(elektr|mekani|awam|binaan|pembuatan)/i.test(p.name);
  const records=rows.filter(relevant).map(p=>({id:p.id,officialCode:p.officialCode,name:p.name,fieldOfStudy:p.fieldOfStudy,level:p.level,provider:p.provider?.code||p.university?.universityCode,status:p.status,mapping:programmeSubfield(p),
   reason:programmeSubfield(p)==='ENGINEERING'?'Explicit reviewed Engineering / Engineering Technology award or Engineering foundation/matriculation. No new database category.':programmeSubfield(p)?'Existing Computing mapping preserved.':p.status!=='ACTIVE'?'Inactive/archived record remains excluded.':/software|perisian|sistem maklumat|sistem pintar/i.test(p.name)?'Computing/information-systems specialization is not a physical engineering award; existing scope unchanged.':/pendidikan/i.test(p.name)?'Education award, not automatically an Engineering degree.':'Ambiguous technology / general science pathway; insufficient existing evidence for an Engineering mapping.',
   offerings:offerings.filter(o=>o.programmeId===p.id).map(o=>{const c=publicCourse(o);return {id:o.id,sourceUrl:o.source?.url,campus:c.facts.campus,duration:c.facts.duration,completeness:c.completeness,eligibleForRoadmap:programmeSubfield(p)==='ENGINEERING'&&roadmapOfferingVisible(o),requirements:c.requirements.map(r=>({id:r.id,route:r.qualificationRoute,source:r.sourceUrl,conditions:r.conditions}))};})}));
  await writeFile(dir+'/programme-audit.json',JSON.stringify({passed:true,databaseUnchanged:true,classificationAndScoringUnchanged:true,previousFourFieldMappingsUnchanged:true,integrity,records},null,2));
  console.log(JSON.stringify({passed:true,mapped:records.filter(p=>p.mapping==='ENGINEERING').length,providers:Object.fromEntries(['UiTM','UTHM','UTM','UPSI','KPM'].map(code=>[code,records.filter(p=>p.mapping==='ENGINEERING'&&p.provider===code).length])),excluded:records.filter(p=>p.mapping!=='ENGINEERING').map(p=>({id:p.id,code:p.officialCode,reason:p.reason})),integrityUnchanged:true}));
 }
}finally{await db.$disconnect();}
