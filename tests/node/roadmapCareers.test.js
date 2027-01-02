import test from 'node:test';
import assert from 'node:assert/strict';
import {roadmapCareers} from '../../src/roadmapCareers.js';
import {generateUnifiedRoadmap,saveUnifiedRoadmap} from '../../server/unifiedRoadmap.js';
import {fields,fiveFieldFixture} from '../fixtures/fiveFieldIntegration.js';
import {mockAttempt} from '../fixtures/courseRecommendation.js';

const english=(_,en)=>en, malay=bm=>bm;
const format='unified-v1';
for(const field of fields) test('Career options follow both Roadmap modes: '+field,async()=>{
  const f=fiveFieldFixture();
  f.attempts[0]=mockAttempt(field);
  for(const mode of ['CUSTOM','ASSESSMENT']){
    const request={mode,...(mode==='CUSTOM'?{selectedField:field}:{})};
    const {snapshot}=await generateUnifiedRoadmap(f.db,101,{format,request});
    assert.equal(snapshot.selection.field,field);
    const before=structuredClone(snapshot);
    const options=roadmapCareers(snapshot,english);
    assert.equal(new Set(options.map(c=>c.name)).size,3);
    assert.ok(options.every(c=>c.description&&c.sourceUrl));
    assert.notDeepEqual(roadmapCareers(snapshot,malay),options);
    assert.deepEqual(snapshot,before);
  }
});

test('Official examples require matching degree and university; field illustrations stay separate',()=>{
  const sourceUrl='https://www.utm.my/example';
  const degree={programmeId:1,name:'Web Technology',university:{code:'UTM'}};
  const career={programmeId:1,name:'Software Developer',sourceUrl};
  const snapshot={selection:{field:'COMPUTING'},degrees:[degree],careers:[
    {...career,programmeId:2},{...career,sourceUrl:'https://example.org'},
    {...career,verificationStatus:'PENDING_VERIFICATION'},career,career
  ]};
  const [first,second,third]=roadmapCareers(snapshot,english);
  assert.equal(first.sourceUrl,sourceUrl);
  assert.equal(first.programmeName,degree.name);
  assert.equal(second.name,'Web Developer');
  assert.ok(second.illustrative&&third.illustrative);
  assert.equal(roadmapCareers({...snapshot,careers:snapshot.careers.slice(0,3)},english).some(c=>!c.illustrative),false);
});

test('Declining AI never invokes ranking during generation or save',async()=>{
  const db={...fiveFieldFixture().db,$transaction:fn=>fn(db),$queryRaw:async()=>[{id:101}],
    recommendation:{findFirst:async()=>null,create:async({data})=>({...data,id:1})}};
  const request={mode:'CUSTOM',selectedField:'COMPUTING',referenceOnly:true};
  const engine={rank(){assert.fail('AI invoked after decline');}};
  const {snapshot}=await generateUnifiedRoadmap(db,101,{format,request},engine);
  assert.equal(snapshot.recommendationBasis,'REFERENCE_ONLY');
  const saved=await saveUnifiedRoadmap(db,101,{format,request,revision:snapshot.revision,preference:null},engine);
  assert.equal(saved.snapshot.recommendationBasis,'REFERENCE_ONLY');
});
