import test from 'node:test';
import assert from 'node:assert/strict';
import {universityFormValues,universityPayload,careerKey} from '../../shared/universityForm.js';
import {adminSchemas} from '../../server/validation.js';
const item={universityCode:'UTHM',name:'University',state:'Johor',type:'Public University',website:'https://www.uthm.edu.my',entryRequirements:['Existing condition'],careerOpportunities:['Engineer, civil'],programmes:[{id:9}],status:'ACTIVE'};
test('university form omits requirements and relations and retains comma-containing career tags',()=>{
 const values=universityFormValues(item),body=universityPayload(values,item.careerOpportunities);
 assert.equal(Object.hasOwn(values,'entryRequirements'),false);assert.equal(Object.hasOwn(body,'entryRequirements'),false);assert.equal(Object.hasOwn(body,'programmes'),false);
 assert.deepEqual(body.careerOpportunities,['Engineer, civil']);assert.notEqual(body.careerOpportunities,item.careerOpportunities);
});
test('create/update validation never supplies a default for omitted university requirements',()=>{
 const body=universityPayload(universityFormValues(item),[]);
 for(const schema of [adminSchemas.universities,adminSchemas.universities.partial()]){
  const parsed=schema.parse(body);assert.equal(Object.hasOwn(parsed,'entryRequirements'),false);assert.deepEqual({...item,...parsed}.entryRequirements,item.entryRequirements);
 }
 assert.equal(adminSchemas.universities.safeParse({...body,website:'javascript:alert(1)'}).success,false);
});
test('career comparison normalizes case and spacing without comma splitting',()=>{
 assert.equal(careerKey('  CIVIL   Engineer '),careerKey('Civil Engineer'));
 assert.notEqual(careerKey('Engineer, civil'),careerKey('Engineer'));
});
