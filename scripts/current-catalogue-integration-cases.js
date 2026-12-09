import assert from 'node:assert/strict';
import {offeringInclude} from '../server/catalogue.js';
import {referenceProgrammeWhere,isReferenceVisible,legacyReference} from '../server/catalogueVisibility.js';
import {studentVisibleOffering,displayRequirements} from '../shared/catalogueCompleteness.js';

// Exhaustive real MySQL -> student HTTP comparison inside the test rollback.
export async function currentCatalogueIntegrationCases({request,db,token}){
  const all=await db.programmeOffering.findMany({include:offeringInclude});
  const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,offerings:{none:{}}},include:{provider:true,university:true}});
  all.push(...legacy.map(legacyReference));
  const sort=ids=>ids.map(String).sort(),summary={};
  const {universities}=await request('/universities',{token});assert.equal(universities.length,4);
  for(const provider of ['UiTM','UPSI','UTHM','UTM']){
    const expected=all.filter(o=>o.programme.university?.universityCode===provider&&studentVisibleOffering(o));
    const first=await request('/courses?provider='+provider,{token}),seen=[];
    assert.equal(first.total,expected.length);
    assert.ok(first.pendingReview>=0);
    assert.equal((await request('/courses?view=planning&provider='+provider,{token})).total,first.total);
    for(let page=1;page<=first.pages;page++){
      const data=page===1?first:await request(`/courses?provider=${provider}&page=${page}`,{token});
      for(const course of data.courses){
        seen.push(course.id);const raw=expected.find(o=>o.id===course.id);
        assert.deepEqual(sort(course.requirements.map(r=>r.id)),sort(displayRequirements(raw).map(r=>r.id)));
        assert.equal(course.completeness.visibility,'VISIBLE');assert.deepEqual(course.completeness.missing,[]);
        const detail=await request(`/courses/${course.id}?view=planning`,{token});
        assert.deepEqual(detail.course,course,'Universities and roadmap share identical data');
        assert.equal(course.preparation.currentEligible,null);
        for(const r of course.requirements)assert.deepEqual(r.conditions,raw.requirements.find(s=>s.id===r.id).conditions,'Preserve original AND/OR values');
      }
    }
    assert.deepEqual(sort(seen),sort(expected.map(o=>o.id)));
    const u=universities.find(u=>u.universityCode===provider);
    assert.deepEqual(sort(u.programmes.map(p=>p.id)),sort([...new Set(expected.map(o=>o.programmeId))]));
    assert.deepEqual((await request('/universities/'+provider,{token})).university.programmes,u.programmes);
    await request('/student/favorites/'+u.id,{token,method:'POST',expected:201});
    summary[provider]={programmes:first.programmeTotal,references:first.total,pendingVisible:expected.filter(o=>o.verificationStatus==='PENDING_VERIFICATION').length};
  }
  for(const o of all.filter(o=>!studentVisibleOffering(o)))await request('/courses/'+o.id,{token,expected:404});
  const target=await request('/courses?provider=UTHM&search=UB6345004',{token});
  assert.ok(target.courses.length);
  for(const course of target.courses){
    // Additional supported routes must not break a test that assumed exactly
    // four rows. Compare all live rows above, and preserve the original routes.
    for(const route of ['STPM','MATRICULATION','FOUNDATION','DIPLOMA'])assert.ok(course.requirements.some(r=>r.qualificationRoute===route));
  }
  assert.ok(target.courses.some(c=>c.requirements.some(r=>r.qualificationRoute==='STAM')),'Reviewed STAM route must reach the student API');
  const {favorites}=await request('/student/favorites',{token});assert.equal(favorites.length,4);
  for(const f of favorites)await request('/student/favorites/'+f.universityId,{token,method:'POST'});
  await request('/courses',{expected:401});await request('/courses?view=invalid',{token,expected:422});
  console.log('Educational catalogue, every reference: '+JSON.stringify(summary));
}
