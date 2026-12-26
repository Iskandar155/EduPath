import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {verifiedOptions} from '../server/catalogue.js';
export async function referenceAdminIntegrationCases({request,db,token,adminToken}){
  const name='Rollback reference '+randomUUID();
  const body={confirm:true,universityCode:'UTHM',name,officialCode:null,level:'BACHELOR_DEGREE',fieldOfStudy:'Computing & IT',campus:'Test campus',duration:'8 semesters',hidden:false};
  await request('/admin/reference-programmes',{token,method:'POST',body,expected:403});
  await request('/admin/reference-programmes',{token:adminToken,method:'POST',body:{...body,name:''},expected:422});
  const created=await request('/admin/reference-programmes',{token:adminToken,method:'POST',body,expected:201});
  await request('/admin/reference-programmes',{token:adminToken,method:'POST',body,expected:409});
  await request('/courses/'+created.id,{token,expected:404});
  const initial=await request('/admin/course-details/'+created.id,{token:adminToken});
  assert.equal(initial.completeness.visibility,'INCOMPLETE');assert.deepEqual(initial.completeness.missing,['requirements']);
  let detail;
  const requirement={qualificationRoute:'STPM',scope:'PROGRAMME_SPECIFIC',verificationStatus:'PENDING_VERIFICATION',sourceUrl:'https://study.uthm.edu.my/',academicSession:null,conditions:{officialText:'Rollback-only reference wording, not official admission conditions.',sessionBasis:'UNDATED_OFFICIAL_POLICY',rules:{type:'ALL',children:[{type:'CGPA',qualification:'STPM',minimum:2},{type:'ANY',children:[{type:'GRADE',qualification:'STPM',subject:'Mathematics',minimum:'C'},{type:'MANUAL',text:'Alternative qualification'}]}]}}};
  // A homepage must not unlock display. Use a programme-specific source URL
  // for this isolated rollback fixture; it is never saved to the live catalogue.
  requirement.sourceUrl='https://study.uthm.edu.my/rollback-only-requirements';
  await request(`/admin/catalogue/offerings/${created.id}/requirements`,{token:adminToken,method:'PUT',body:{confirm:true,requirement}});
  // Completing metadata does not create a reviewed five-field mapping.
  await request('/courses/'+created.id,{token,expected:404});
  detail=(await request('/courses/'+created.id,{token:adminToken})).course;
  assert.equal(detail.requirements.length,1);assert.equal(detail.requirements[0].conditions.rules.children[1].type,'ANY');
  const options=await verifiedOptions(db,{programmeFields:['Computing & IT']},null);
  // Admin references remain discoverable, but a homepage is not evidence that
  // this fictional rollback course may be recommended to a real student.
  assert.ok(!options.some(o=>o.id===created.id));
  const admin=await request('/admin/course-details/'+created.id,{token:adminToken});
  const edit={...body,version:admin.version,campus:'Changed reference campus',duration:'4 years',hidden:true};
  await request('/admin/reference-programmes/'+created.id,{token,method:'PUT',body:edit,expected:403});
  await request('/admin/reference-programmes/'+created.id,{token:adminToken,method:'PUT',body:edit});
  await request('/admin/reference-programmes/'+created.id,{token:adminToken,method:'PUT',body:edit,expected:409});
  await request('/courses/'+created.id,{token,expected:404});
  for(const url of ['/courses?search=','/catalogue?search=','/student/entry-requirements?search='])assert.equal((await request(url+encodeURIComponent(name),{token})).total,0);
  assert.ok(!(await verifiedOptions(db,{programmeFields:['Computing & IT']},null)).some(o=>o.id===created.id));
  const next=await request('/admin/course-details/'+created.id,{token:adminToken});
  await request('/admin/reference-programmes/'+created.id,{token:adminToken,method:'PUT',body:{...edit,hidden:false,version:next.version}});
  await request('/courses/'+created.id,{token,expected:404});
  detail=(await request('/courses/'+created.id,{token:adminToken})).course;
  assert.equal(detail.facts.campus,edit.campus);assert.equal(detail.facts.duration,'4 years');assert.equal(detail.requirements.length,1);
  // Explicit offering archive must override programme visibility on every API.
  for(const state of ['INACTIVE','ARCHIVED','HIDDEN','DELETED','DISABLED']){
    await db.programmeOffering.update({where:{id:created.id},data:{verificationStatus:state}});
    await request('/courses/'+created.id,{token:adminToken,expected:404});
    await request('/courses/'+created.id,{token,expected:404});
    assert.equal((await request('/student/entry-requirements?search='+encodeURIComponent(name),{token})).total,0);
  }
  const saved=await db.programmeEntryRequirement.findMany({where:{offeringId:created.id}});assert.equal(saved.length,1);
  assert.ok(await db.programmeImportLog.findFirst({where:{mode:'REFERENCE_EDIT',summary:{path:'$.offeringId',equals:created.id}}}));
}
