import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDeepSeek, syntheticAccess } from '../../server/deepseek.js';
import { aiGuidance } from '../../shared/aiGuidance.js';
import { generateUnifiedRoadmap } from '../../server/unifiedRoadmap.js';
import { mockRepository, mockContrastingOfferings, mappedRecords } from '../fixtures/courseRecommendation.js';

const env = { DEEPSEEK_MODEL:'deepseek-flash', DEEPSEEK_BASE_URL:'https://api.deepseek.com', DEEPSEEK_API_KEY:randomUUID() };
const student = {id:42,role:'STUDENT',email:randomUUID()+'@example.invalid'};
const input = () => ({
  userId:student.id,
  selection:{field:'COMPUTING',source:'ASSESSMENT',topFields:['COMPUTING'],
    assessment:{attemptId:1234,scores:{COMPUTING:14}}},
  academic:{results:[{subjectCode:'MATH',subjectName:'Mathematics',grade:'A'},
    {subjectCode:'OTHER',subjectName:student.email,grade:'B'}]},
  packages:[{name:'Package',subjects:['Mathematics']}],
  post:[{level:'STPM',routeOnly:true}],
  degrees:[1,2,3,4].map(programmeId=>({programmeId,name:'Option '+programmeId,
    offerings:[{offeringId:programmeId+10,planning:{subjects:[{name:'Mathematics'}],
      admission:{status:programmeId===1?'PARTIALLY_VERIFIED':'NOT_VERIFIED'}}}]}))
});
function reply(value){
  return Response.json({usage:{prompt_tokens:100,prompt_cache_hit_tokens:20,completion_tokens:30},
    choices:[{finish_reason:'stop',message:{content:typeof value==='string'?value:JSON.stringify(value)}}]});
}
const picks=options=>Object.fromEntries(Object.entries(options).map(([k,rows])=>
  [k,rows.slice(0,3).map(({id})=>({id,reason:'FIELD'}))]));
const localOptions=body=>JSON.parse(body.prompt.split('<｜User｜>')[1].split('<｜Assistant｜>')[0]).options;
test('local R1 uses only loopback, preserves owner checks and never returns model thoughts',async()=>{
  const config={EDUPATH_LOCAL_OLLAMA:'true',DEEPSEEK_SYNTHETIC_USER_IDS:'42'};
  for(const flag of [{NODE_ENV:'production'},{RAILWAY_ENVIRONMENT_ID:'test'},{DEEPSEEK_STUDENT_ENABLED:'true'}])
    assert.throws(()=>createDeepSeek({env:{...config,...flag}}),{code:'AI_CONFIG'});
  let calls=0;
  const engine=createDeepSeek({env:config,send:async(url,opts)=>{
    calls++;
    assert.equal(url,'http://127.0.0.1:11434/api/generate');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.headers.Authorization,undefined);
    const body=JSON.parse(opts.body);
    assert.equal(body.model,'deepseek-r1:7b');
    assert.equal(body.think,false);
    assert.equal(body.format.additionalProperties,false);
    const options=localOptions(body);
    return Response.json({model:body.model,done:true,done_reason:'stop',
      thinking:'private reasoning',response:JSON.stringify(picks(options))});
  }});
  assert.equal(await engine.forStudent({$queryRaw:async()=>[{target:'edupath'}]},student),null);
  const db={$queryRaw:async()=>[{target:'edupath_b43_'+randomUUID().replaceAll('-','')}]};
  const client=await engine.forStudent(db,student);
  assert.throws(()=>client.rank({...input(),userId:43}),{code:'AI_CONFIG'});
  const [s]=await Promise.all([client.rank(input()),client.rank(input())]);
  assert.equal(s.ranking.modelVersion,'deepseek-r1:7b');
  assert.doesNotMatch(JSON.stringify(s),/private reasoning|thinking/);
  assert.equal(calls,1);
});

test('local R1 rejects foreign IDs, duplicates, extra prose and failures without paid fallback',async()=>{
  for(const corrupt of [
    p=>{p.degrees[0].id=999;}, p=>{p.degrees[0]=p.degrees[1];},
    p=>{p.degrees[0].reason='invented';},p=>{p.thinking='unexpected';},null
  ]){
    let calls=0;
    const engine=createDeepSeek({env:{...env,EDUPATH_LOCAL_OLLAMA:'true'},send:async(url,opts)=>{
      calls++;
      assert.equal(opts.headers.Authorization,undefined);
      if(!corrupt)throw Error();
      const p=picks(localOptions(JSON.parse(opts.body)));
      corrupt(p);
      return Response.json({model:'deepseek-r1:7b',done:true,done_reason:'stop',response:JSON.stringify(p)});
    }});
    await assert.rejects(engine.rank(input()),{code:corrupt?'AI_INVALID':'AI_NETWORK'});
    assert.equal(calls,1);
  }
});
function fake(answer){
  return createDeepSeek({env,send:async(url,opts)=>{
    assert.equal(url,'https://api.deepseek.com/chat/completions');
    const body=JSON.parse(opts.body);
    assert.equal(body.response_format.type,'json_object');
    return reply(answer(JSON.parse(body.messages[1].content)));
  }});
}

test('sends only with server allowlist, synthetic address and confirmed lab schema outside production',async()=>{
  const config={DEEPSEEK_SYNTHETIC_USER_IDS:String(student.id)};
  const lab={$queryRaw:async()=>[{target:'edupath_synthetic_'+randomUUID().replaceAll('-','')}]};
  assert.equal(await syntheticAccess(lab,student,config),true);
  assert.equal(await syntheticAccess(lab,student,{}),false);
  assert.equal(await syntheticAccess(lab,student,{...config,NODE_ENV:'production'}),false);
  assert.equal(await syntheticAccess(lab,{...student,role:'ADMIN'},config),false);
  assert.equal(await syntheticAccess(lab,{...student,email:'other@example.invalid'},config),false);
  assert.equal(await syntheticAccess({$queryRaw:async()=>[{target:'edupath'}]},student,config),false);
});

test('grades and assessment signals affect input; personalized ranking uses only reconstructed local facts',async()=>{
  const seen=[];
  const engine=fake(payload=>{
    seen.push(payload);
    const result=picks(payload.options);
    if(payload.grades[0][1]==='A')result.degrees.reverse();
    result.packages[0].reason='MATH';
    return result;
  });
  const data=input(), first=await engine.rank(data);
  assert.deepEqual(first.degrees.map(p=>p.programmeId),[3,2,1,4]);
  assert.equal(first.degrees[3].aiReason,undefined);
  assert.deepEqual(seen[0].grades,[['MATH','A']]);
  assert.deepEqual(seen[0].scores,{COMPUTING:14});
  assert.equal(seen[0].options.degrees[0].evidence,'PARTIAL');
  assert.deepEqual(seen[0].options.degrees[1].reasons,['FIELD']);
  assert.doesNotMatch(JSON.stringify(seen),/@|attemptId|userId|programmeId|offeringId|http/i);
  assert.match(aiGuidance(first.packages[0],(bm,en)=>en),/Mathematics \(A\)/);
  assert.match(aiGuidance(first.packages[0],bm=>bm),/persediaan/);
  data.academic.results[0].grade='D';
  assert.equal((await engine.rank(data)).degrees[0].programmeId,1);
  data.selection={source:'MANUAL',field:'ACCOUNTING',topFields:[]};
  await engine.rank(data);
  assert.equal(seen[2].field,'ACCOUNTING');
  assert.equal(seen[2].scores,undefined);
});

test('coalesces requests; owner, evidence and grades invalidate cached picks; saving never calls provider',async()=>{
  const engine=fake(({options})=>picks(options)),data=input();
  const a=await Promise.all([engine.rank(data),engine.rank(data)]);
  assert.deepEqual(a[0],a[1]);
  await engine.rank({...data,cacheOnly:true});
  await engine.rank(data);
  assert.deepEqual(engine.usage(),{requests:1,input:100,cached:20,output:30});
  for(const changed of [{userId:99},{academic:{results:[]}},{degrees:data.degrees.slice(1)}]){
    await assert.rejects(engine.rank({...data,...changed,cacheOnly:true}),{code:'AI_STALE',status:409});
  }
  assert.equal(engine.usage().requests,1);
});

test('unified plans use current field-matched offerings, not provider facts or predictions of eligibility',async()=>{
  const offerings=mappedRecords('COMPUTING').slice(0,4).flatMap(row=>mockContrastingOfferings(row));
  const {db}=mockRepository({offerings});
  const engine=fake(({options})=>picks(options));
  const body={format:'unified-v1',request:{mode:'CUSTOM',selectedField:'COMPUTING'}};
  const {snapshot:s}=await generateUnifiedRoadmap(db,101,body,engine);
  assert.equal(s.recommendationBasis,'DEEPSEEK');
  assert.equal(s.degrees.length,3);
  for(const p of s.degrees)for(const o of p.offerings){
    assert.ok(offerings.some(row=>row.id===o.offeringId&&row.programmeId===p.programmeId));
    assert.equal(o.planning.admission.complete,false);
    assert.equal(o.prediction,undefined);
  }
  assert.equal((await generateUnifiedRoadmap(db,101,body)).snapshot.recommendationBasis,'REFERENCE_ONLY');
  await assert.rejects(generateUnifiedRoadmap(db,101,{...body,request:{...body.request,experimentalRanking:true}},engine));
});

test('rejects fabricated, wrong-layer, repeated, unsupported, malformed and empty choices',async()=>{
  for(const mutate of [
    r=>{r.degrees[0].id=999;}, r=>{r.degrees[0].id=r.post[0].id;},
    r=>{r.degrees[1]=r.degrees[0];}, r=>{r.post[0].reason='EVIDENCE';},
    r=>{r.degrees[1].reason='MATH';}, r=>{r.degrees[0].name='invented';},
    r=>{r.post.pop();}, r=>{r.degrees.pop();}, r=>{r.extra=true;}
  ]){
    const engine=fake(({options})=>{const response=picks(options);mutate(response);return response;});
    await assert.rejects(engine.rank(input()),{status:502});
    await assert.rejects(engine.rank({...input(),cacheOnly:true}),{code:'AI_STALE'});
  }
  await assert.rejects(fake(()=>'{').rank(input()),{code:'AI_INVALID'});
  await assert.rejects(fake(()=>'  ').rank(input()),{code:'AI_EMPTY'});
  const engine=fake(()=>assert.fail());
  await assert.rejects(engine.rank({...input(),degrees:[],post:[]}),{code:'AI_EMPTY'});
  assert.equal(engine.usage().requests,0);
});

test('provider errors do not leak upstream details, retry automatically or trigger local logout',async()=>{
  for(const [status,code] of [[401,'CONFIG'],[403,'CONFIG'],[402,'BALANCE'],[429,'LIMIT'],[503,'NETWORK']]){
    const engine=createDeepSeek({env,send:async()=>new Response('private detail',{status})});
    await assert.rejects(engine.rank(input()),{code:'AI_'+code,status:status===429?429:503,message:'Recommendation unavailable.'});
    assert.equal(engine.usage().requests,1);
  }
  for(const overrides of [{DEEPSEEK_API_KEY:''},{DEEPSEEK_MODEL:'other'},{DEEPSEEK_BASE_URL:'https://example.invalid'}]){
    const engine=createDeepSeek({env:{...env,...overrides},send:async()=>assert.fail()});
    await assert.rejects(engine.rank(input()),{code:'AI_CONFIG'});
    assert.equal(engine.usage().requests,0);
  }
  const delayed=createDeepSeek({env,timeout:1,send:async(url,{signal})=>{
    await new Promise(resolve=>setTimeout(resolve,20));
    signal.throwIfAborted();
  }});
  await assert.rejects(delayed.rank(input()),{code:'AI_TIMEOUT'});
  let attempts=0;
  const retry=createDeepSeek({env,send:async(url,{body})=>{
    if(!attempts++)throw new Error('offline');
    return reply(picks(JSON.parse(JSON.parse(body).messages[1].content).options));
  }});
  await assert.rejects(retry.rank(input()),{code:'AI_NETWORK'});
  assert.equal((await retry.rank(input())).degrees.length,4);
  assert.equal(attempts,2);
});
