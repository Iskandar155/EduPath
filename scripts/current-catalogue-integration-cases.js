import assert from 'node:assert/strict';
import {offeringInclude} from '../server/catalogue.js';
import {referenceProgrammeWhere,legacyReference} from '../server/catalogueVisibility.js';
import {programmeCompleteness,studentVisibleOffering,displayRequirements} from '../shared/catalogueCompleteness.js';
import scopeReferences from '../shared/studentProgrammeScope.json' with {type:'json'};
import coverageEvidence from '../shared/coverageEvidence.json' with {type:'json'};
import planningFields from '../shared/planningFields.json' with {type:'json'};
import phase5hReview from '../shared/phase5hReview.json' with {type:'json'};
import phase5iReview from '../shared/phase5iReview.json' with {type:'json'};

const activeFields=new Set(['COMPUTING','ICT','BUSINESS_STUDIES','ACCOUNTING','ENGINEERING']);
const hiddenReferenceStates=new Set(['INACTIVE','HIDDEN','ARCHIVED','DELETED','DISABLED']);
const reviewedScope=[...scopeReferences,...coverageEvidence.mappings.filter(r=>r.field)];
const identityText=value=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();

function publicReference(o){
  const p=o?.programme;
  return Boolean(p&&p.status==='ACTIVE'&&!hiddenReferenceStates.has(p.verificationStatus)&&
    !hiddenReferenceStates.has(o.verificationStatus)&&
    (p.university?.status==='ACTIVE'&&['UiTM','UPSI','UTHM','UTM'].includes(p.university.universityCode)||
      p.universityId==null&&p.provider?.code==='KPM'));
}

function matchesReviewedScope(p,ref){
  const provider=p.provider?.code||p.university?.universityCode;
  return ref&&ref.id===p.id&&identityText(p.name)===identityText(ref.name)&&
    (!ref.level||!p.level||ref.level===p.level)&&
    (!p.university?.universityCode||identityText(p.university.universityCode)===identityText(ref.provider))&&
    (!provider||identityText(provider)===identityText(ref.provider))&&
    (!p.officialCode||p.officialCode===ref.officialCode)&&
    (!p.fieldOfStudy||p.fieldOfStudy===ref.fieldOfStudy);
}

function matchesExactScopeLink(p,ref){
  const provider=p.provider?.code||p.university?.universityCode;
  return ref&&ref.id===p.id&&ref.level===p.level&&ref.name===p.name&&
    ref.officialCode===p.officialCode&&ref.provider===provider&&
    (!p.university?.universityCode||p.university.universityCode===ref.provider)&&
    (p.fieldOfStudy===undefined||p.fieldOfStudy===ref.fieldOfStudy);
}

function inActiveStudentScope(p){
  const reviewed=reviewedScope.find(r=>r.id===p?.id);
  if(reviewed){
    if(reviewed.sources){
      const evidence=coverageEvidence.mappings.find(r=>r.id===p.id);
      return Boolean(evidence&&activeFields.has(evidence.field)&&matchesExactScopeLink(p,evidence));
    }
    return activeFields.has(reviewed.field)&&matchesReviewedScope(p,reviewed);
  }
  const links=[
    planningFields.find(r=>r.id===p?.id),
    phase5iReview.find(r=>r.id===p?.id),
    phase5hReview.find(r=>r.id===p?.id)
  ];
  const link=links.find(r=>matchesExactScopeLink(p,r));
  return Boolean(link&&activeFields.has(link.field)&&(!link.decision||link.decision==='IN_SCOPE'));
}

function hasOfficialCatalogueIdentity(o){
  const p=o.programme,provider=p.provider?.code||p.university?.universityCode;
  if(p.provider?.code&&p.university?.universityCode&&p.provider.code!==p.university.universityCode)return false;
  const domain={UiTM:'uitm.edu.my',UPSI:'upsi.edu.my',UTHM:'uthm.edu.my',UTM:'utm.my',KPM:'moe.gov.my'}[provider];
  const official=url=>{
    try{
      const u=new URL(url);
      return u.protocol==='https:'&&!!domain&&(u.hostname===domain||u.hostname.endsWith('.'+domain));
    }catch{return false;}
  };
  const proof=p.catalogueMetadata?.officialIdentityEvidence;
  return Boolean(p.catalogueMetadata?.sourceIdentity&&o.source?.contentHash&&official(o.source?.url)||
    proof&&official(proof.url||proof.sourceUrl)&&(proof.sourceHash||proof.hash));
}

export function expectedDiscoverableReference(o){
  if(!inActiveStudentScope(o.programme)||!publicReference(o))return false;
  if(studentVisibleOffering(o))return true;
  const state=programmeCompleteness(o),browseOnlyFacts=new Set(['campus','duration','requirements']);
  return state.visibility==='INCOMPLETE'&&state.missing.length>0&&
    state.missing.every(field=>browseOnlyFacts.has(field))&&hasOfficialCatalogueIdentity(o);
}

// Exhaustive real MySQL -> student HTTP comparison inside the test rollback.
export async function currentCatalogueIntegrationCases({request,db,token}){
  const all=await db.programmeOffering.findMany({include:offeringInclude});
  const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,offerings:{none:{}}},include:{provider:true,university:true}});
  all.push(...legacy.map(legacyReference));
  const sort=ids=>ids.map(String).sort(),summary={};
  const expectedAll=all.filter(expectedDiscoverableReference);
  const expectedIds=new Set(expectedAll.map(o=>String(o.id)));
  const browseOnly=expectedAll.filter(o=>!studentVisibleOffering(o));
  assert.ok(browseOnly.some(o=>o.programme.university?.universityCode==='UiTM'&&programmeCompleteness(o).missing.includes('campus')),
    'The live catalogue must exercise eligible incomplete-campus discoverability');
  const {universities}=await request('/universities',{token});assert.equal(universities.length,4);
  for(const provider of ['UiTM','UPSI','UTHM','UTM']){
    const expected=expectedAll.filter(o=>o.programme.university?.universityCode===provider);
    const first=await request('/courses?provider='+provider,{token}),seen=[];
    assert.equal(first.total,expected.length);
    assert.ok(first.pendingReview>=0);
    assert.equal((await request('/courses?view=planning&provider='+provider,{token})).total,first.total);
    for(let page=1;page<=first.pages;page++){
      const data=page===1?first:await request(`/courses?provider=${provider}&page=${page}`,{token});
      for(const course of data.courses){
        seen.push(course.id);const raw=expected.find(o=>String(o.id)===String(course.id));
        assert.ok(raw,`Unexpected ${provider} offering reference ${course.id}`);
        assert.deepEqual(sort(course.requirements.map(r=>r.id)),sort(displayRequirements(raw).map(r=>r.id)));
        const completeness=programmeCompleteness(raw);
        assert.equal(course.completeness.visibility,completeness.visibility);
        assert.deepEqual(course.completeness.missing,completeness.missing);
        assert.ok(Array.isArray(course.scopeFields)&&course.scopeFields.every(field=>activeFields.has(field)),
          'List-only scope metadata must remain inside the active student fields');
        const detail=await request(`/courses/${course.id}?view=planning`,{token});
        const {scopeFields,...sharedCourse}=course;
        assert.deepEqual(detail.course,sharedCourse,'List and detail routes must share all course data');
        assert.equal(course.preparation.currentEligible,null);
        for(const r of course.requirements)assert.deepEqual(r.conditions,raw.requirements.find(s=>s.id===r.id).conditions,'Preserve original AND/OR values');
      }
    }
    assert.deepEqual(sort(seen),sort(expected.map(o=>o.id)));
    const providerBrowseOnly=browseOnly.filter(o=>o.programme.university?.universityCode===provider);
    assert.deepEqual(sort(seen.filter(id=>providerBrowseOnly.some(o=>String(o.id)===String(id)))),
      sort(providerBrowseOnly.map(o=>o.id)),'Eligible incomplete references must remain discoverable');
    const providerOutOfScope=new Set(all.filter(o=>o.programme.university?.universityCode===provider&&
      publicReference(o)&&!inActiveStudentScope(o.programme)).map(o=>String(o.id)));
    assert.deepEqual(seen.filter(id=>providerOutOfScope.has(String(id))),[],
      'Out-of-scope offerings must not appear in the student catalogue');
    const providerHiddenOrArchived=new Set(all.filter(o=>o.programme.university?.universityCode===provider&&
      !publicReference(o)).map(o=>String(o.id)));
    assert.deepEqual(seen.filter(id=>providerHiddenOrArchived.has(String(id))),[],
      'Hidden or archived offerings must not appear in the student catalogue');
    const u=universities.find(u=>u.universityCode===provider);
    assert.deepEqual(sort(u.programmes.map(p=>p.id)),sort([...new Set(expected.map(o=>o.programmeId))]));
    assert.deepEqual((await request('/universities/'+provider,{token})).university.programmes,u.programmes);
    await request('/student/favorites/'+u.id,{token,method:'POST',expected:201});
    summary[provider]={programmes:first.programmeTotal,references:first.total,pendingVisible:expected.filter(o=>o.verificationStatus==='PENDING_VERIFICATION').length};
  }
  for(const o of all.filter(o=>!expectedIds.has(String(o.id))))await request('/courses/'+o.id,{token,expected:404});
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
