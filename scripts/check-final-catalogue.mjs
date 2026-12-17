// Private opt-in integration check. All "student" inputs are in-memory fixtures.
// Expose only catalogue and subject package reads; no real accounts or persistence methods.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {generateUnifiedRoadmap} from '../server/unifiedRoadmap.js';
import {ACTIVE_STUDENT_FIELDS,historyOutsideScope} from '../shared/studentScope.js';
import {mockRepository,mockAttempt} from '../tests/fixtures/courseRecommendation.js';
import {readCoverage} from '../server/coverageReview.js';
import {writeFileSync} from 'node:fs';
process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION='v2';
Object.assign(process.env,{COURSE_RECOMMENDATION_PREVIEW_ENABLED:'true',COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED:'true',
  COURSE_RECOMMENDATION_MODEL:'five-field-v1',COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED:'true'});
const prisma=new PrismaClient();
const attempts=[],grades=['MATH','SCI','BI','BM','HIST'].map((code,i)=>({
  id:i+1,subjectId:i+1,userId:101,subject:{code,name:code},updatedAt:'2026-12-13T00:00:00.000Z'
}));
const {db:fixture}=mockRepository({attempts,grades});
const db={academicResult:fixture.academicResult,assessmentAttempt:fixture.assessmentAttempt,
  subjectPackage:{findMany:q=>prisma.subjectPackage.findMany(q)},
  programmeOffering:{findMany:q=>prisma.programmeOffering.findMany(q)},
  degreeProgramme:{findMany:q=>prisma.degreeProgramme.findMany(q)}};
const levels=new Set();
const demo=process.argv.includes('--demo');
function describe(p){
  if(p.routeOnly)return {route:p.routeId};
  const site=p.offerings.find(o=>o.prediction?.ranked)??p.offerings[0];
  return {id:p.programmeId,code:p.officialCode,name:p.name,exampleSite:site.offeringId,
    campus:site.facts.campus,label:p.experimental?.label??null,subjects:site.planning.subjects,
    priorities:site.planning.priorities};
}
try{
  const {programmes,modelChecked}=await readCoverage(prisma);
  assert.ok(modelChecked,'Trusted local model files required');
  const offerings=programmes.flatMap(p=>p.offers.map(o=>({...o,programmeId:p.id})));
  const counts=(arr,key)=>Object.fromEntries(Object.entries(Object.groupBy(arr,o=>o[key])).map(([k,v])=>[k,v.length]));
  console.log(counts(programmes,'scope'),counts(offerings,'status'),counts(programmes.filter(p=>p.scope==='IN_SCOPE'),'admission'));
  console.log('Sources',counts(offerings.filter(o=>o.admission.reference).map(o=>({kind:o.admission.reference.kind||'UTHM'})),'kind'));
  const coverage=[];
  for(const field of ACTIVE_STUDENT_FIELDS){
    const runs=[['CUSTOM','AECCB'],['ASSESSMENT','EACCB']];
    if(demo) runs.push(['ASSESSMENT','AAABB'],['ASSESSMENT','CCCCC'],['CUSTOM','EEEEE'],['CUSTOM','AAABB']);
    const comparisons=new Map();
    const audited=programmes.filter(p=>p.fields.includes(field)&&p.status==='CANDIDATE');
    const exact=offerings.filter(o=>audited.some(p=>p.id===o.programmeId)&&o.status==='CANDIDATE');
    const model=audited.filter(p=>p.field===field&&p.matched.length);
    coverage.push({field,programmes:counts(audited,'level'),offers:exact.length,matched:counts(model,'level')});
    for(const [mode,pattern] of runs){
      attempts.length=0;
      if(mode==='ASSESSMENT')attempts.push(mockAttempt(field));
      grades.forEach((g,i)=>g.grade=pattern[i]);
      const go=extra=>generateUnifiedRoadmap(db,101,{format:'unified-v1',request:{
        mode,...(mode==='CUSTOM'?{selectedField:field}:{}),...extra}});
      const {snapshot:s,explore}=await go();
      assert.equal(s.selection.field,field);
      assert.equal(s.ranking.modelVersion,'catalogue-tree-v2');
      assert.equal(s.recommendationBasis,'DECISION_TREE');
      for(const [group,size] of [[s.postSpm,s.coverage.postOptions],[s.degrees,s.coverage.degrees]]){
        assert.equal(group.length,Math.min(3,size));
        assert.equal(new Set(group.map(p=>p.routeOnly?p.routeId:p.programmeId)).size,group.length);
      }
      assert.equal(historyOutsideScope({decisionTrace:{unifiedRoadmap:s}}),false);
      const choices=[...s.degrees,...s.postSpm.filter(p=>!p.routeOnly),...explore];
      assert.deepEqual(choices.map(p=>p.programmeId).sort(),audited.map(p=>p.id).sort());
      const offered=choices.flatMap(p=>p.offerings);
      assert.deepEqual(offered.map(o=>o.offeringId).sort(),exact.map(o=>o.id).sort());
      for(const p of choices){
        levels.add(p.level);
        for(const o of p.offerings){
          const row=exact.find(r=>r.id===o.offeringId);
          assert.equal(row.programmeId,p.programmeId);
          assert.equal(row.campus,o.facts.campus);
          assert.equal(!!o.prediction,row.ml==='PROFILE_MATCH'&&audited.find(r=>r.id===p.programmeId).field===field);
          assert.equal(o.planning.admission.status,row.admission.status);
        }
      }
      if(demo){
        const top={post:s.postSpm.map(describe),degrees:s.degrees.map(describe)};
        if(comparisons.has(pattern))assert.deepEqual(top,comparisons.get(pattern));
        comparisons.set(pattern,top);
        const reference=explore.find(p=>p.offerings.every(o=>!o.prediction));
        console.log('DEMO '+JSON.stringify({field,mode,pattern,...top,careers:s.careers.length,
          reference:reference&&describe(reference)}));
      }
      if(mode==='CUSTOM'&&pattern==='AECCB'){
        // Check every general route including pages beyond the first three.
        const contexts=[];
        for(let n=0;n*3<s.coverage.postOptions;n++){
          const page=n?(await go({experimentalRanking:false,postPage:n})).snapshot:
            (await go({experimentalRanking:false})).snapshot;
          for(const p of page.postSpm)for(const r of p.national||p.general||[]){
            assert.equal(p.routeOnly,true);
            assert.ok(r.offerings.every(o=>!o.prediction));
            contexts.push(...r.offerings.map(o=>o.offeringId));
            levels.add(r.level);
          }
        }
        assert.deepEqual(contexts.sort(),offerings.filter(o=>o.status==='GENERAL_ROUTE'&&o.routes.includes(field)).map(o=>o.id).sort());
      }
      if(pattern!=='AECCB'&&pattern!=='EACCB')continue;
      let route=s.postSpm.find(p=>p.national);
      for(let i=1;!route&&i*3<s.coverage.postOptions;i++)
        route=(await go({postPage:i})).snapshot.postSpm.find(p=>p.national);
      assert.ok(route?.national.every(n=>n.provider.code==='KPM'&&n.offerings.every(o=>!o.prediction)));
      levels.add(route.level);
      console.log(field,mode,choices.length,offered.length,choices.filter(p=>p.experimental).map(p=>p.programmeId+':'+p.experimental.label).join(' '));
    }
  }
  console.log(coverage);
  assert.deepEqual(levels,new Set(['BACHELOR_DEGREE','DIPLOMA','FOUNDATION','MATRICULATION','STPM']));
  if(process.argv.includes('--export')){
    // Public aggregate and catalogue IDs only. No URLs from local DB, personal or research records.
    const inventory=programmes.map(({id,officialCode,provider,level,fields,scope,reason,admission,offers})=>
      ({id,officialCode,provider,level,fields,scope,reason,admission,
        candidates:offers.filter(o=>o.status==='CANDIDATE').map(o=>o.id),
        routes:offers.filter(o=>o.status==='GENERAL_ROUTE').map(o=>o.id),
        ml:offers.filter(o=>o.ml==='PROFILE_MATCH').map(o=>o.id),
        partial:offers.filter(o=>o.admission.status==='PARTIALLY_VERIFIED').map(o=>o.id),
        missingConditions:offers.filter(o=>o.missing.includes('requirements')).map(o=>o.id)}));
    writeFileSync(new URL('../tmp/final-roadmap-inventory.json',import.meta.url),
      '[\n'+inventory.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n',{flag:'wx'});
  }
}finally{await prisma.$disconnect();}
