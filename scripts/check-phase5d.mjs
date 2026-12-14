// Private opt-in integration check. All "student" inputs are in-memory fixtures.
// Expose only the two catalogue reads; no real accounts or persistence methods.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {generateUnifiedRoadmap} from '../server/unifiedRoadmap.js';
import {ACTIVE_STUDENT_FIELDS,historyOutsideScope} from '../shared/studentScope.js';
import {mockRepository,mockAttempt} from '../tests/fixtures/courseRecommendation.js';
import {readFileSync} from 'node:fs';

const v2=process.argv.includes('--phase5f');
process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION=v2?'v2':'v1';
const version=process.argv.includes('--phase5d')?'phase5d':'phase5e';
const audit=name=>JSON.parse(readFileSync(new URL('../docs/'+version+'/'+name+'.json',import.meta.url)));
const programmes=audit('programmes'),offerings=audit('offerings');
if(v2){
  const profiles=JSON.parse(readFileSync(new URL('../machine_learning/catalogue_tree_v2/profiles.json',import.meta.url)));
  for(const p of profiles){
    const o=offerings.find(row=>p.key===row.programmeId+':'+row.id);
    assert.equal(o.ml,'NO_EXACT_PROFILE');
    o.ml='PROFILE_MATCH';
  }
  assert.equal(offerings.filter(o=>o.ml==='PROFILE_MATCH').length,62);
}
Object.assign(process.env,{COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED:'true',
  COURSE_RECOMMENDATION_MODEL:'five-field-v1',COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED:'true'});
const prisma=new PrismaClient();
const attempts=[],grades=['MATH','SCI','BI','BM','HIST'].map((code,i)=>({
  id:i+1,subjectId:i+1,userId:101,subject:{code,name:code},updatedAt:'2026-12-13T00:00:00.000Z'
}));
const {db:fixture}=mockRepository({attempts,grades});
const db={academicResult:fixture.academicResult,assessmentAttempt:fixture.assessmentAttempt,
  programmeOffering:{findMany:q=>prisma.programmeOffering.findMany(q)},
  degreeProgramme:{findMany:q=>prisma.degreeProgramme.findMany(q)}};
const levels=new Set();
try{
  for(const field of ACTIVE_STUDENT_FIELDS){
    attempts[0]=mockAttempt(field);
    const audited=programmes.filter(p=>p.field===field&&p.status==='CANDIDATE');
    const exact=offerings.filter(o=>audited.some(p=>p.id===o.programmeId)&&o.status==='CANDIDATE');
    for(const [mode,pattern] of [['CUSTOM','AECCB'],['ASSESSMENT','EACCB']]){
      grades.forEach((g,i)=>g.grade=pattern[i]);
      const go=extra=>generateUnifiedRoadmap(db,101,{format:'unified-v1',request:{
        mode,...(mode==='CUSTOM'?{selectedField:field}:{}),experimentalRanking:true,...extra}});
      const {snapshot:s,explore}=await go();
      assert.equal(s.selection.field,field);
      if(v2)assert.equal(s.ranking.modelVersion,'catalogue-tree-v2');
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
          assert.equal(!!o.prediction,row.ml==='PROFILE_MATCH');
        }
      }
      if(version==='phase5e'){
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
      let route=s.postSpm.find(p=>p.national);
      for(let i=1;!route&&i*3<s.coverage.postOptions;i++)
        route=(await go({postPage:i})).snapshot.postSpm.find(p=>p.national);
      assert.ok(route?.national.every(n=>n.provider.code==='KPM'&&n.offerings.every(o=>!o.prediction)));
      levels.add(route.level);
      console.log(field,mode,choices.length,offered.length,choices.filter(p=>p.experimental).map(p=>p.programmeId+':'+p.experimental.label).join(' '));
    }
  }
  assert.deepEqual(levels,new Set(['BACHELOR_DEGREE','DIPLOMA','FOUNDATION','MATRICULATION','STPM']));
}finally{await prisma.$disconnect();}
