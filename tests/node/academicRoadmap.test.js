import test from 'node:test';
import assert from 'node:assert/strict';
import {predictAcademicDirection,ACADEMIC_TREE} from '../../server/academicTree.js';
import {buildRoadmap,roadmapOfferingVisible,progressionEdges} from '../../server/roadmapEngine.js';
import {compareRoadmaps,POST_SPM_LEVELS} from '../../shared/roadmap.js';

const results=grades=>Object.entries(grades).map(([code,grade],i)=>({id:i+1,grade,subject:{id:i+1,code,name:code==='MATH'?'Mathematics':code}}));
const packages=[{id:1,packageId:'SP001',name:'Science',status:'ACTIVE',subjects:['Mathematics','Science']},{id:2,packageId:'SP003',name:'Technical',status:'ACTIVE',subjects:['Mathematics','Design and Technology']}];
function offering(id,level='BACHELOR_DEGREE',route=level==='BACHELOR_DEGREE'?'STPM':'SPM') {
 const national=['MATRICULATION','STPM'].includes(level),provider=national?'KPM':'UTM',domain=national?'moe.gov.my':'utm.my';
 return {id,programmeId:id,identityKey:String(id),academicSession:null,verificationStatus:'PENDING_VERIFICATION',campus:national?null:'Campus A',
  source:{url:`https://${domain}/programme-guide.pdf`,contentHash:'a'.repeat(64)},nextSteps:[],
  programme:{id,name:'Example '+id,officialCode:'EX'+id,level,universityId:national?null:1,status:'ACTIVE',verificationStatus:'PENDING_VERIFICATION',duration:'3 years',
   categories:['TECHNOLOGY'],fieldOfStudy:'Computing & IT',careers:['Developer'],provider:{code:provider,name:provider},
   university:national?null:{universityCode:provider,status:'ACTIVE'},catalogueMetadata:{sourceIdentity:'example-'+id}},
  requirements:[{id:id*10,offeringId:id,qualificationRoute:route,scope:'PROGRAMME_SPECIFIC',verificationStatus:'PENDING_VERIFICATION',academicSession:null,
   sourceUrl:`https://${domain}/requirements.pdf`,conditions:{officialText:'Minimum grade C Mathematics.',programmeCode:'EX'+id,rules:{type:'ALL',children:[{type:'GRADE',subject:'Mathematics',minimum:'C',qualification:'SPM'}]}}}]};
}
const build=offerings=>buildRoadmap({field:'TECHNOLOGY',mode:'RECOMMENDED',prediction:predictAcademicDirection(results({MATH:'A',SCI:'A',CS:'A'})),academics:results({MATH:'A',SCI:'A',CS:'A'}),packages,offerings});

test('versioned academic tree traverses actual node paths and all six field leaves',()=>{
 const samples=[['TECHNOLOGY',{MATH:'A',SCI:'A',CS:'A'}],['ENGINEERING',{MATH:'A',SCI:'B+',DT:'A'}],['HEALTH_SCIENCE',{MATH:'B+',SCI:'A',BM:'C'}],['BUSINESS',{MATH:'B',SCI:'C',BM:'C'}],['CREATIVE',{PSV:'A',MATH:'C',BM:'C'}],['EDUCATION_SOCIAL',{MATH:'C',BM:'A',HIST:'A'}]];
 for(const [field,grades] of samples){const p=predictAcademicDirection(results(grades));assert.equal(p.field,field);assert.equal(p.version,ACADEMIC_TREE.version);assert.ok(p.path.length);assert.equal(p.trained,false);assert.equal(p.accuracy,null);}
});
test('missing subjects are not failures; insufficient or weak data allows honest exploration',()=>{
 assert.equal(predictAcademicDirection(results({MATH:'A'})).status,'INSUFFICIENT_RESULTS');
 const p=predictAcademicDirection(results({BM:'A',HIST:'B',GEO:'B'}));assert.equal(p.features.stemMinimum,null);assert.deepEqual(p.missingSubjects,['MATH','SCI']);assert.ok(p.path.some(p=>p.branch==='missing'));
 assert.equal(predictAcademicDirection(results({MATH:'F',SCI:'F',BM:'F'})).status,'EXPLORATION');
});
test('custom subject names and Additional Mathematics do not impersonate observed Form 3 features',()=>{
 const a=results({CUSTOM:'A+',ADDMATH:'A+',BM:'A'});a[0].subject.name='Mathematics';const p=predictAcademicDirection(a);assert.equal(p.features.math,null);assert.equal(p.features.count,2);
});
test('primary academic result is deterministic and cannot be overridden by interest arguments',()=>{
 const r=results({MATH:'A',SCI:'A',CS:'A'});assert.deepEqual(predictAcademicDirection(r),predictAcademicDirection(r,{primary:'CREATIVE'}));
});
test('each layer has at most three unique options and unrelated programmes never pad results',()=>{
 const rows=[1,2,3,4,5].map(id=>offering(id));rows.push(...[11,12,13,14].map(id=>offering(id,'DIPLOMA')));
 rows.push({...offering(99),programmeId:1});const out=build(rows);
 assert.equal(out.degrees.length,3);assert.equal(new Set(out.degrees.map(o=>o.programmeId)).size,3);assert.equal(out.postSpm.length,3);assert.ok(out.packages.length<=3);assert.ok(out.careers.length<=3);
 rows.forEach(o=>{o.programme.categories=['BUSINESS'];o.programme.fieldOfStudy='Business';});assert.equal(build(rows).degrees.length,0);
});
test('all six Post-SPM types are supported only when backed by complete SPM requirements',()=>{
 for(const level of POST_SPM_LEVELS){const o=offering(1,level);assert.equal(build([o]).postSpm[0]?.level,level);o.requirements=[];assert.equal(build([o]).postSpm.length,0);}
});
test('national KPM references use the provider without a campus; university programmes still require campus',()=>{
 const n=offering(1,'STPM'),u=offering(2,'DIPLOMA');u.campus=null;assert.equal(roadmapOfferingVisible(n),true);assert.equal(roadmapOfferingVisible(u),false);
 n.programme.catalogueMetadata.studentVisibility={state:'HIDDEN'};assert.equal(roadmapOfferingVisible(n),false);
});
test('degree requires an accepted future qualification route, not SPM alone',()=>{
 assert.equal(build([offering(1,'BACHELOR_DEGREE','SPM')]).degrees.length,0);
 assert.equal(build([offering(1,'BACHELOR_DEGREE','FOUNDATION')]).degrees.length,1);
});
test('same field or qualification name never fabricates programme progression',()=>{
 const post=offering(1,'DIPLOMA'),degree=offering(2,'BACHELOR_DEGREE','DIPLOMA');const out=build([post,degree]);assert.deepEqual(out.connections,[]);assert.equal(out.qualificationGateways[0].route,'DIPLOMA');
 post.nextSteps=[{fromOfferingId:1,toOfferingId:2,sourceUrl:'https://utm.my/progression.pdf',verificationStatus:'VERIFIED',conditions:{officialText:'Specified diploma accepted, subject to the stated CGPA and recognition conditions.'}}];
 assert.equal(build([post,degree]).connections.length,1);post.nextSteps[0].sourceUrl='https://evil.example/progression';assert.equal(build([post,degree]).connections.length,0);
});
test('requirements preserve grouped alternatives and actual future targets, never eligibility',()=>{
 const o=offering(1);o.requirements[0].conditions.rules={type:'ANY',children:[{type:'GRADE',subject:'Mathematics',minimum:'B',qualification:'SPM'},{type:'GRADE',subject:'Science',minimum:'C',qualification:'SPM'}]};
 const out=build([o]);assert.equal(out.targets.length,2);assert.equal(out.targets[0].context[0].operator,'ANY');assert.equal(out.targets[0].currentGrade,'A');assert.deepEqual(out.degrees[0].course.requirements[0].conditions.rules,o.requirements[0].conditions.rules);
});
test('interest comparison identifies overlaps without mutating academic prediction or records',()=>{
 const original=build([offering(1),offering(2,'DIPLOMA')]),before=JSON.stringify(original);
 const interest={...structuredClone(original),field:'ENGINEERING',mode:'INTEREST'};const comparison=compareRoadmaps(original,interest);
 assert.deepEqual(comparison.sharedDegrees,[1]);assert.deepEqual(comparison.sharedPostSpm,[2]);assert.ok(comparison.sharedSubjects.includes('Mathematics'));assert.equal(comparison.sameField,false);assert.equal(JSON.stringify(original),before);
});
