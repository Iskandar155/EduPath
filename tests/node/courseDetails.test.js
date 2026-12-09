import test from 'node:test';
import assert from 'node:assert/strict';
import {publicCourse,courseFactsSchema,factsEvidenceSchema,detailsManifestSchema} from '../../server/courseDetails.js';
import {readFile} from 'node:fs/promises';
import {parseCourseFile} from '../../shared/courseImport.js';
const offering={id:1,identityKey:'one',programme:{id:2,name:'Course',level:'DIPLOMA',catalogueMetadata:{offeringDetails:{one:{creditUnits:{value:99,provenance:{status:'PENDING_VERIFICATION'}},description:{value:'Reviewed description',provenance:{status:'VERIFIED'}}},two:{creditUnits:{value:123,provenance:{status:'VERIFIED'}}}}}},requirements:[{id:1,qualificationRoute:'SPM',verificationStatus:'PENDING_VERIFICATION',conditions:{rules:{type:'GRADE',subject:'Mathematics',minimum:'C',qualification:'SPM'}}}],nextSteps:[]};
test('course details expose stored references without mixing campuses or asserting eligibility',()=>{
 offering.programme.provider={code:'UiTM'};Object.assign(offering.requirements[0],{offeringId:1,scope:'PROGRAMME_SPECIFIC',sourceUrl:'https://pengambilan.uitm.edu.my/requirements.pdf'});offering.requirements[0].conditions.officialText='Grade C in Mathematics.';
 const course=publicCourse(offering);assert.equal(course.facts.creditUnits,99);assert.equal(course.facts.description,'Reviewed description');assert.deepEqual(course.requirements,offering.requirements);assert.equal(course.preparation.currentEligible,null);
});
test('course detail schema rejects unknown fields, malicious links and invalid credits',()=>{
 assert.throws(()=>courseFactsSchema.parse({creditUnits:-1}));assert.throws(()=>courseFactsSchema.parse({creditUnits:1.5}));assert.throws(()=>courseFactsSchema.parse({fake:'x'}));assert.throws(()=>courseFactsSchema.parse({applicationUrl:'https://utm.my.evil.example/'}));
 assert.equal(courseFactsSchema.parse({creditUnits:50}).creditUnits,50);
});
test('evidence requires official provenance and explicit sessions cannot be absent',()=>{
 const e={sourceUrl:'https://space.utm.my/foundation/',sourceTitle:'Official page',sourceHash:'0'.repeat(64),verifiedAt:new Date().toISOString(),academicSession:null,sessionBasis:'UNDATED_OFFICIAL_POLICY',evidence:'Reviewed official section',status:'VERIFIED'};
 assert.equal(factsEvidenceSchema.parse(e).status,'VERIFIED');assert.throws(()=>factsEvidenceSchema.parse({...e,sessionBasis:'EXPLICIT_SESSION'}));
});
test('course CSV handles BOM, multiline JSON cells and rejects malformed imports',()=>{
 const row=[360,'UTM','Foundation, test',JSON.stringify({description:'First\nSecond',creditUnits:50}),JSON.stringify({sourceTitle:'Reviewed "official" page'})];
 const csv='\uFEFFofferingId,provider,programmeName,facts,provenance\r\n'+row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',');
 const parsed=parseCourseFile(csv,'courses.csv');assert.equal(parsed.records[0].facts.creditUnits,50);assert.equal(parsed.records[0].programmeName,'Foundation, test');
 assert.deepEqual(parseCourseFile(JSON.stringify(parsed)),parsed);
 assert.throws(()=>parseCourseFile('wrong,columns','bad.csv'));assert.throws(()=>parseCourseFile(csv+'\n"unclosed','bad.csv'));
});
test('course requirement routes have identical ordering regardless of Prisma row order',()=>{
 const requirements=[{id:9,scope:'SPECIFIC',qualificationRoute:'DIPLOMA',verificationStatus:'VERIFIED',conditions:{}},{id:3,scope:'GENERAL',qualificationRoute:'SPM',verificationStatus:'VERIFIED',conditions:{}}];
 assert.deepEqual(publicCourse({...offering,requirements}).requirements,publicCourse({...offering,requirements:[...requirements].reverse()}).requirements);
});
test('approved detail manifests validate and distinguish undated policies from current sessions',async()=>{
 const files=['prisma/data/course-details-reviewed.json','prisma/data/uitm-course-details-pending.json'];
 const records=(await Promise.all(files.map(async file=>detailsManifestSchema.parse(JSON.parse(await readFile(file,'utf8')))))).flatMap(m=>m.records);
 assert.equal(records.length,11);assert.equal(new Set(records.map(r=>r.offeringId)).size,11);
 assert.ok(records.every(r=>r.provenance.sessionBasis==='UNDATED_OFFICIAL_POLICY'));
 assert.equal(records.find(r=>r.provider==='UTM').facts.creditUnits,50);
});
