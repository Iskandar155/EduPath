import test from 'node:test';
import assert from 'node:assert/strict';
import {personalProfileValues} from '../../src/personalProfile.js';
test('personal form preserves all editable values without copying class, IDs, grades or security',()=>{
 const user={id:1,name:'Test Student',email:'test@example.invalid',phone:'+12025550140',password:crypto.randomUUID(),studentProfile:{studentId:'STU_TEST',formClass:'Form 3 A',icNumber:'TEST',dateOfBirth:'2011-04-05T00:00:00.000Z',gender:'Custom existing value',nationality:'Existing nationality',race:'Existing race',bio:'Existing aspirations'}};
 const before=JSON.stringify(user),values=personalProfileValues(user);
 assert.deepEqual(Object.keys(values).sort(),['name','email','phone','icNumber','dateOfBirth','gender','nationality','race','bio'].sort());assert.equal(values.dateOfBirth,'2011-04-05');assert.equal(values.bio,user.studentProfile.bio);assert.equal(values.nationality,'Existing nationality');assert.equal(values.gender,'Custom existing value');assert.equal(JSON.stringify(user),before);
});
test('profile form has controlled empty fields when optional records are absent',()=>{
 assert.ok(Object.values(personalProfileValues({})).every(v=>v===''));
 const values=personalProfileValues({name:'Test',studentProfile:{bio:null,dateOfBirth:null}});assert.equal(values.bio,'');assert.equal(values.dateOfBirth,'');assert.equal(values.name,'Test');
});
