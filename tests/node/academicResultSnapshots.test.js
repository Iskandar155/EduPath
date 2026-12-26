import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalAcademicItems, createAcademicSnapshotIfChanged, validateSnapshotItems } from '../../server/academicResultSnapshots.js';

test('historical JSON preserves subject identity, grade and real marks only',()=>{
  const rows=[
    {subjectId:2,grade:'A-',subject:{code:'SCI',name:'Science'}},
    {subjectId:1,grade:'B+',subject:{code:'MATH',name:'Mathematics'}}
  ];
  assert.deepEqual(canonicalAcademicItems(rows),[
    {subjectId:1,subjectCode:'MATH',subjectName:'Mathematics',grade:'B+'},
    {subjectId:2,subjectCode:'SCI',subjectName:'Science',grade:'A-'}
  ]);
  assert.throws(()=>validateSnapshotItems([{subjectId:1,subjectCode:'MATH',subjectName:'Math',grade:'A',marks:120}]));
  assert.throws(()=>validateSnapshotItems([{subjectId:1,subjectCode:'MATH',subjectName:'Math',grade:'XYZ'}]));
});

test('identical consecutive states do not create snapshots; a changed state does',async()=>{
  const snapshots=[];let current=[];
  const tx={
    academicResultSnapshot:{findFirst:async()=>snapshots.at(-1)||null,create:async({data})=>{const s={id:snapshots.length+1,...structuredClone(data)};snapshots.push(s);return s;}},
    studentProfile:{findUnique:async()=>({formClass:'Form 3'})}
  };
  current=canonicalAcademicItems([{subjectId:1,grade:'A',subject:{code:'MATH',name:'Mathematics'}}]);
  await createAcademicSnapshotIfChanged(tx,9,current);
  await createAcademicSnapshotIfChanged(tx,9,current);
  current[0].grade='B';
  await createAcademicSnapshotIfChanged(tx,9,current);
  assert.equal(snapshots.length,2);
  assert.equal(snapshots[0].items[0].grade,'A');
  assert.equal(snapshots[1].items[0].grade,'B');
  assert.equal(snapshots[0].formLevel,'Form 3');
});

test('an empty resulting state is a valid immutable snapshot',async()=>{
  const snapshots=[];const tx={academicResultSnapshot:{findFirst:async()=>snapshots.at(-1)||null,create:async({data})=>{snapshots.push(data);return data;}},studentProfile:{findUnique:async()=>null}};
  const result=await createAcademicSnapshotIfChanged(tx,11,[]);
  assert.deepEqual(result.items,[]);
  assert.equal(result.formLevel,null);
});
