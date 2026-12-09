import test from 'node:test';
import assert from 'node:assert/strict';
import {adminProgrammeCode,adminProgrammeRows} from '../../server/adminProgrammeCodes.js';
const base={id:1,programmeCode:'CAT-1234567890',officialCode:'PI005',name:'Asasi Undang-Undang',level:'FOUNDATION',universityId:2,university:{universityCode:'UiTM'},status:'ACTIVE'};
test('official field is primary; CAT and legacy identifiers never become official fallbacks',()=>{
 assert.equal(adminProgrammeCode(base).displayOfficialCode,'PI005');
 for(const officialCode of [null,'','CAT-1234567890','PRG001','N/A'])assert.equal(adminProgrammeCode({...base,officialCode}).displayOfficialCode,null);
});
test('missing official codes are not guessed from metadata strings, URLs or similar names',()=>{
 assert.equal(adminProgrammeCode({...base,officialCode:null,catalogueMetadata:{officialCode:'GUESS',sourceIdentity:'https://uitm.edu.my/PI005'}},[base]).displayOfficialCode,null);
});
test('reviewed explicit retained-record map requires same university and qualification level',()=>{
 const old={...base,id:2,officialCode:null,catalogueMetadata:{catalogueReview:{classification:'DUPLICATE',retainedProgrammeId:1,archivedAt:'2026-11-04',planHash:'reviewed',sourceUrl:'https://uitm.edu.my/award'}}};
 assert.deepEqual(adminProgrammeCode(old,[base]),{displayOfficialCode:'PI005',officialCodeOrigin:'REVIEWED_DUPLICATE_MAPPING',officialCodeReferenceId:1});
 for(const target of [{...base,universityId:99},{...base,level:'DIPLOMA'},{...base,officialCode:null}])assert.equal(adminProgrammeCode(old,[target]).displayOfficialCode,null);
 assert.equal(adminProgrammeCode({...old,catalogueMetadata:{catalogueReview:{...old.catalogueMetadata.catalogueReview,sourceUrl:'https://uitm.edu.my.evil.test/award'}}},[base]).displayOfficialCode,null);
});
test('search covers official, programme name and internal code with consistent pagination',()=>{
 const rows=[base,{...base,id:2,officialCode:'AC110',programmeCode:'CAT-other',name:'Diploma Perakaunan',status:'INACTIVE'}];
 for(const search of ['pi005','undang','CAT-123'])assert.deepEqual(adminProgrammeRows(rows,{search}).data.map(r=>r.id),[1]);
 assert.equal(adminProgrammeRows(rows,{search:'AC110',status:'ACTIVE'}).total,0);
 assert.equal(adminProgrammeRows(rows,{page:2,limit:1}).data[0].id,2);
 const before=JSON.stringify(rows);adminProgrammeRows(rows);assert.equal(JSON.stringify(rows),before);
});
