import test from 'node:test';
import assert from 'node:assert/strict';
import { publishedUniversities } from '../../server/universityCatalogue.js';
import { approvalFingerprint } from '../../server/catalogueApproval.js';
import {REVIEWED_PROGRAMME_SCOPE} from '../../shared/studentScope.js';
const identity=id=>{const {provider,field,...p}=REVIEWED_PROGRAMME_SCOPE.find(p=>p.id===id);return p;};
const offering=(id,approved)=>{
 const o={id,identityKey:String(id),programmeId:9,academicSession:'2026/2027',verificationStatus:'VERIFIED',verifiedAt:new Date(),
  source:{url:'https://www.utm.my/list',contentHash:'a'.repeat(64),scope:'SESSION_PROGRAMME_LIST'},requirements:[],
  programme:{id:9,universityId:2,name:'Example',level:'BACHELOR_DEGREE',status:'ACTIVE',verificationStatus:'VERIFIED',provider:{code:'UTM'},university:{status:'ACTIVE',universityCode:'UTM'},catalogueMetadata:{}}};
 if(approved)o.programme.catalogueMetadata.offeringApprovals={[o.identityKey]:{status:'APPROVED',fingerprint:approvalFingerprint(o)}};
 o.campus='UTM Johor Bahru';o.programme.duration='4 years';o.requirements=[{id,offeringId:id,qualificationRoute:'STPM',scope:'PROGRAMME_SPECIFIC',sourceUrl:'https://admission.utm.my/requirements.pdf',conditions:{officialText:'CGPA 2.80.'}}];
 Object.assign(o.programme,identity(447));o.programmeId=447;
 return o;
};
test('university summaries include unapproved references without internal metadata',async()=>{
 const rows=[offering(1,true),offering(2,false)];Object.assign(rows[1].programme,identity(448));rows[1].programmeId=448;
 const [result]=await publishedUniversities({programmeOffering:{findMany:async()=>rows},degreeProgramme:{findMany:async()=>[]}},[{id:2,name:'UTM',programmes:[{id:10}]}]);
 assert.deepEqual(result.programmes.map(p=>p.id),[447,448]);assert.equal(result.approvedOfferingCount,2);
 assert.equal(result.programmes[0].catalogueMetadata,undefined);
});
test('programme counts deduplicate multiple approved campus offerings',async()=>{
 const [result]=await publishedUniversities({programmeOffering:{findMany:async()=>[offering(1,true),offering(2,true)]},degreeProgramme:{findMany:async()=>[]}},[{id:2}]);
 assert.equal(result.approvedOfferingCount,2);assert.equal(result.approvedProgrammeCount,1);
});
test('empty university set needs no database lookup',async()=>{
 assert.deepEqual(await publishedUniversities({},[]),[]);
});
test('broad category alone cannot expose an unsupported university programme or career',async()=>{
 const allowed=offering(1,true),unmapped=offering(2,true);unmapped.programme.id=999999;unmapped.programme.name='Other programme';unmapped.programme.categories=['BUSINESS'];unmapped.programme.careers=['Unrelated career'];allowed.programme.careers=['Business analyst'];
 const [result]=await publishedUniversities({programmeOffering:{findMany:async()=>[allowed,unmapped]},degreeProgramme:{findMany:async()=>[]}},[{id:2,careerOpportunities:['Unrelated career']}]);
 assert.deepEqual(result.programmes.map(p=>p.id),[447]);assert.deepEqual(result.careerOpportunities,['Business analyst']);
});
