// Called only inside test-integration.js's rollback-only MySQL transaction.
import assert from 'node:assert/strict';
import { QUESTIONS, ASSESSMENT_VERSION } from '../shared/assessment.js';
import { scoreAssessment } from '../server/assessmentScoring.js';
import { latestCompleted } from '../src/roadmapModel.js';
import { V2_VERSION, V2_QUESTIONS } from '../shared/assessmentV2.js';
import { questionnaire, scoreVersion } from '../server/assessmentVersions.js';
export async function assessmentIntegrationCases({ request, db, student, other, adminToken, password }) {
  const base = '/student/assessments';
  const token = student.token;
  // The preceding legacy tests intentionally removed this fixture's Math row.
  await request('/student/academic-results', { token, method: 'POST', expected: 201, body: { name: 'Mathematics', grade: 'A' } });
  await request(base, { expected: 401 });
  await request(base, { token: adminToken, expected: 403 });
  const [current] = (await request(base,{token})).attempts;
  assert.equal(current.questionnaireVersion,V2_VERSION);
  assert.ok(current.completedAt);
  // Only completed V1 attempts remain readable. Exercise archived answers and
  // snapshot fidelity without trying to submit a retired questionnaire.
  const answers = Object.fromEntries(QUESTIONS.map(q=>[q.id,[q.options.find(o=>o.category==='TECHNOLOGY').id]]));
  const stored = await db.assessmentAttempt.create({data:{
    userId:student.user.id, questionnaireVersion:ASSESSMENT_VERSION, answers,
    completedAt:new Date(Date.parse(current.completedAt)-60000),
    analysis:{...scoreAssessment(answers),questionnaireSnapshot:questionnaire(ASSESSMENT_VERSION)}
  }});
  const url = base+'/'+stored.id;
  const retired = await db.assessmentAttempt.create({data:{userId:student.user.id,activeUserId:student.user.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{}}});
  await request(base+'/'+retired.id,{token,expected:410});
  await request(base+'/'+retired.id+'/submit',{token,method:'POST',body:{revision:0},expected:410});
  const start = auth => request(base,{token:auth,method:'POST',body:{},expected:201});
  const retake = await start(token);
  assert.equal(retake.attempt.questionnaireVersion,V2_VERSION);
  assert.deepEqual(retake.attempt.answers,{});
  assert.equal((await start(token)).attempt.id,retake.attempt.id);
  assert.equal((await db.assessmentAttempt.findUnique({where:{id:retired.id}})).activeUserId,null);
  const login = await request('/auth/login',{method:'POST',body:{email:student.user.email,password}});
  assert.deepEqual((await request(url,{token:login.token})).attempt.answers,answers);
  assert.deepEqual((await request(url,{token:login.token})).attempt.analysis,stored.analysis);

  // New submissions store interests only. Personalised plans require a separate save.
  assert.deepEqual((await request(base,{token:other.token})).attempts,[]);
  const second = await start(other.token);
  const otherUrl = base+'/'+second.attempt.id;
  for (const [suffix,method,body] of [['','GET'],['','PUT',{answers:{},position:0,revision:0}],['/submit','POST',{revision:0}],['/recommendations','POST',{}]]) {
    await request(otherUrl+suffix,{token,method,body,expected:404});
  }
  const update = (body,expected=200)=>request(otherUrl,{token:other.token,method:'PUT',body,expected});
  const submit = (body,expected=200)=>request(otherUrl+'/submit',{token:other.token,method:'POST',body,expected});
  await submit({revision:0},422);
  for(const value of [0,6,'5',[1,2],null])await update({answers:{V2_Q1:value},position:1,revision:0},422);
  await update({answers:{},position:0,revision:0,userId:student.user.id},422);
  let draft = await update({answers:{V2_Q1:4},position:1,revision:0});
  await update({answers:{},position:0,revision:0},409);
  assert.deepEqual((await request(otherUrl,{token:other.token})).attempt.answers,{V2_Q1:4});
  draft = await update({answers:{},position:0,revision:draft.attempt.revision});
  assert.deepEqual(draft.attempt.answers,{});
  for(const [i,q] of V2_QUESTIONS.entries()) {
    draft=await update({answers:{...draft.attempt.answers,[q.id]:q.field==='BUSINESS_STUDIES'?5:1},position:i+1,revision:draft.attempt.revision});
  }
  const revision=draft.attempt.revision;
  await submit({revision,scores:{COMPUTING:999}},422);
  const completed=await submit({revision});
  assert.ok(completed.attempt.completedAt);
  assert.deepEqual(completed.attempt.analysis,{...scoreVersion(V2_VERSION,draft.attempt.answers),questionnaireSnapshot:questionnaire(V2_VERSION)});
  assert.equal(completed.attempt.analysis.primary,'BUSINESS_STUDIES');
  assert.deepEqual(completed.recommendations,[]);
  assert.deepEqual((await submit({revision})).attempt,completed.attempt);
  await update({answers:{},position:0,revision:completed.attempt.revision},409);
  const rejected=await request(otherUrl+'/recommendations',{token:other.token,method:'POST',body:{},expected:409});
  assert.equal(rejected.code,'ROADMAP_REQUIRED');
  await request('/admin/students/'+other.user.id,{token:adminToken,method:'DELETE',expected:409});
  const explore=async()=> (await request('/student/roadmaps/explore',{token:other.token,method:'POST',body:{field:'BUSINESS_STUDIES'}})).roadmaps;
  const save=(plan,expected)=>request('/student/roadmaps',{token:other.token,method:'POST',expected,body:{field:plan.interest.field,revision:plan.revision}});
  const incomplete=await explore();
  assert.equal(incomplete.hybrid.status,'NEEDS_ACADEMICS');
  await save(incomplete,422);
  assert.equal(await db.recommendation.count({where:{userId:other.user.id}}),0);
  for(const name of ['Mathematics','Science','Bahasa Melayu']){
    await request('/student/academic-results',{token:other.token,method:'POST',expected:201,body:{name,grade:'C'}});
  }
  const generated=await save(await explore(),201);
  assert.equal(generated.roadmaps.careerAssessment.attemptId,second.attempt.id);
  assert.equal(generated.roadmaps.academics.length,3);
  assert.deepEqual(generated.roadmaps.careerAssessment.primaryTies,['BUSINESS_STUDIES']);
  assert.deepEqual((await request(otherUrl,{token:other.token})).attempt.analysis,completed.attempt.analysis);
  assert.equal(await db.recommendation.count({where:{userId:other.user.id}}),1);
  // Historical reading must not classify, recalculate, mutate, or expose recommendations.
  const beforeHistory = await db.assessmentAttempt.findUnique({ where: { id: stored.id } });
  const recommendationsBefore = await db.recommendation.findMany({ where: { userId: student.user.id }, orderBy: { id: 'asc' } });
  const historical = (await request(url + '/history', { token })).historyResult;
  assert.equal(historical.id, stored.id);
  assert.equal(historical.attemptNumber, 1);
  assert.equal(historical.primary, stored.analysis.primary);
  assert.equal(historical.secondary, stored.analysis.secondary);
  assert.equal(historical.questionSource, 'snapshot');
  assert.equal(historical.questions.length, 10);
  for (const q of historical.questions) assert.deepEqual(q.selectedIds, stored.answers[q.id]);
  for (const row of historical.distribution) assert.equal(row.percentage, stored.analysis.ranking.find((r) => r.category === row.category).percentage);
  assert.deepEqual(historical.skills.map((s) => s.answerId), stored.analysis.skills.map((s) => s.answerId));
  assert.ok(!('recommendations' in historical) && !('decisionTrace' in historical));
  await request(url + '/history', { token: other.token, expected: 404 });
  await request(url + '/history', { expected: 401 });
  await request(url + '/history', { token: adminToken, expected: 403 });
  await request(base + '/' + retake.attempt.id + '/history', { token, expected: 404 });
  assert.deepEqual((await request(url + '/history', { token: login.token })).historyResult, historical, 'Refresh/new session returns original historical values');
  const listed = (await request(base, { token })).attempts;
  assert.equal(listed.find((a) => a.id === stored.id).attemptNumber, historical.attemptNumber);
  assert.equal(listed.length,3);
  assert.equal(listed.find(a=>a.id===retake.attempt.id).attemptNumber,null);
  // Education Roadmap reuses these existing, ownership-protected APIs.
  const latestPlan = await request('/student/recommendations/latest', { token });
  const planId = latestPlan.recommendation.id;
  const selectedPlan = await request('/student/recommendations/' + planId, { token });
  const refreshedPlan = await request('/student/recommendations/' + planId, { token: login.token });
  assert.deepEqual(refreshedPlan, selectedPlan, 'A new login reads the same persisted roadmap');
  assert.equal(latestCompleted(listed).id,current.id);
  const trace=selectedPlan.recommendation.decisionTrace;
  assert.deepEqual(trace.roadmapSnapshot.academics,trace.inputSnapshot.academicResults);
  assert.equal(trace.roadmapSnapshot.careerAssessment.attemptId,current.id);
  assert.notDeepEqual(generated.roadmaps.careerAssessment.primaryTies,trace.roadmapSnapshot.careerAssessment.primaryTies);
  await request('/student/recommendations/' + planId, { token: other.token, expected: 404 });
  await request('/student/recommendations/' + planId, { token: adminToken, expected: 403 });
  await request('/student/recommendations/' + planId, { expected: 401 });
  await request('/admin/dashboard', { token: adminToken });
  assert.deepEqual(await db.assessmentAttempt.findUnique({ where: { id: stored.id } }), beforeHistory);
  assert.deepEqual(await db.recommendation.findMany({ where: { userId: student.user.id }, orderBy: { id: 'asc' } }), recommendationsBefore);
}
