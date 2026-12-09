import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedRecommendations,latestRecommendation} from '../../server/recommendationQueries.js';
test('sort scalar keys in memory: JSON predicates must never trigger MySQL filesort',async()=>{
 const where={userId:8,decisionTrace:{path:'$.assessmentAttemptId',equals:'attempt'}},include={programme:true},calls=[];
 const large={text:'x'.repeat(300000)},rows=[{id:3,decisionTrace:large},{id:5,decisionTrace:large}];
 const db={recommendation:{findMany:async q=>{calls.push(q);return calls.length===1?[{id:3,createdAt:new Date('2026-01-01')},{id:5,createdAt:new Date('2026-01-02')}]:rows;}}};
 const result=await orderedRecommendations(db,{where,include,take:2});
 assert.deepEqual(result.map(r=>r.id),[5,3]);assert.equal(result[0].decisionTrace,large);
 assert.deepEqual(calls[0],{where,select:{id:true,createdAt:true}});
 assert.deepEqual(calls[1],{where:{AND:[where,{id:{in:[5,3]}}]},include});
 assert.ok(!('orderBy' in calls[1]));
});
test('latest lookup returns null for empty history without issuing a broad second query',async()=>{
 let calls=0;const db={recommendation:{findMany:async q=>{calls++;assert.ok(!('orderBy' in q));assert.deepEqual(q.where,{userId:9});return [];}}};
 assert.equal(await latestRecommendation(db,{where:{userId:9}}),null);assert.equal(calls,1);
});
test('pagination and timestamp ties retain descending id order without loading every snapshot',async()=>{
 const calls=[],createdAt=new Date('2026-01-01'),db={recommendation:{findMany:async q=>{calls.push(q);return calls.length===1?[{id:4,createdAt},{id:8,createdAt},{id:6,createdAt}]:[{id:8},{id:6}];}}};
 assert.deepEqual((await orderedRecommendations(db,{where:{userId:2},take:2})).map(r=>r.id),[8,6]);
 assert.deepEqual(calls[1].where,{AND:[{userId:2},{id:{in:[8,6]}}]});
 assert.ok(calls.every(q=>!('orderBy' in q)));
});
