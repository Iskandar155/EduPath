import test from 'node:test';
import assert from 'node:assert/strict';
import {isReferenceVisible,hiddenStates,legacyReference} from '../../server/catalogueVisibility.js';
const programme={id:1,status:'ACTIVE',verificationStatus:'UNKNOWN',universityId:2,university:{status:'ACTIVE',universityCode:'UTHM'},provider:{code:'UTHM'}};
test('pending educational references need neither session nor approval nor prerequisites',()=>{
  assert.equal(isReferenceVisible({programme,verificationStatus:'PENDING_VERIFICATION'}),true);
  assert.equal(isReferenceVisible(legacyReference(programme)),true);
});
test('explicit hidden/archive states and invalid university links remain private',()=>{
  for(const state of hiddenStates){
    assert.equal(isReferenceVisible({programme,verificationStatus:state}),false);
    assert.equal(isReferenceVisible({programme:{...programme,verificationStatus:state}}),false);
    assert.equal(isReferenceVisible({programme:{...programme,status:state}}),false);
  }
  assert.equal(isReferenceVisible({programme:{...programme,university:null}}),false);
  assert.equal(isReferenceVisible({programme:{...programme,university:{...programme.university,status:'INACTIVE'}}}),false);
  assert.equal(isReferenceVisible({programme:{...programme,university:{status:'ACTIVE',universityCode:'OTHER'}}}),false);
});
