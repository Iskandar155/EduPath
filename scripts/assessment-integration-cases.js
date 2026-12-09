// Called only inside test-integration.js's rollback-only MySQL transaction.
import assert from 'node:assert/strict';
import { QUESTIONS, ASSESSMENT_VERSION } from '../shared/assessment.js';
import { scoreAssessment } from '../server/assessmentScoring.js';
import { latestCompleted, roadmapModel } from '../src/roadmapModel.js';
export async function assessmentIntegrationCases({ request, db, student, other, adminToken, password }) {
  const base = '/student/assessments';
  const token = student.token;
  // The preceding legacy tests intentionally removed this fixture's Math row.
  await request('/student/academic-results', { token, method: 'POST', expected: 201, body: { name: 'Mathematics', grade: 'A' } });
  await request(base, { expected: 401 });
  await request(base, { token: adminToken, expected: 403 });
  assert.deepEqual((await request(base, { token })).attempts, []);
  // This suite exercises preserved V1 drafts. New production starts use V2;
  // V2 defaults and five-field scoring have their own rollback integration suite.
  await db.assessmentAttempt.create({data:{userId:student.user.id,activeUserId:student.user.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{}}});
  let data = await request(base, { token, method: 'POST', expected: 201 });
  const url = base + '/' + data.attempt.id;
  assert.equal((await request(base, { token, method: 'POST', expected: 201 })).attempt.id, data.attempt.id);
  await request(url, { token: other.token, expected: 404 });
  await request(url, { token: other.token, method: 'PUT', body: { answers: {}, position: 0, revision: 0 }, expected: 404 });
  await request(url + '/submit', { token: other.token, method: 'POST', body: { revision: 0 }, expected: 404 });
  await request(url + '/recommendations', { token: other.token, method: 'POST', expected: 404 });
  await request(url + '/submit', { token, method: 'POST', body: { revision: 0 }, expected: 422 });
  for (const answers of [{ Q1: ['Q1_A', 'Q1_B', 'Q1_C'] }, { Q1: ['Q1_A', 'Q1_A'] }, { Q1: ['Q2_A'] }, { Q1: ['Exploring new applications, computers, or technologies.'] }]) {
    await request(url, { token, method: 'PUT', body: { answers, position: 0, revision: 0 }, expected: 422 });
  }
  await request(url, { token, method: 'PUT', body: { answers: {}, position: 0, revision: 0, userId: other.user.id }, expected: 422 });
  data = await request(url, { token, method: 'PUT', body: { answers: { Q1: ['Q1_A', 'Q1_C'] }, position: 1, revision: 0 } });
  assert.equal(data.attempt.position, 1);
  await request(url, { token, method: 'PUT', body: { answers: {}, position: 0, revision: 0 }, expected: 409 });
  assert.deepEqual((await request(url, { token })).attempt.answers.Q1, ['Q1_A', 'Q1_C']);
  // Change, deselect, and resume previous answers; progress is persisted, not localStorage.
  data = await request(url, { token, method: 'PUT', body: { answers: { Q1: [] }, position: 0, revision: data.attempt.revision } });
  assert.deepEqual(data.attempt.answers, {});
  const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, [q.options.find((o) => o.category === 'TECHNOLOGY').id]]));
  for (const [index, q] of QUESTIONS.entries()) {
    data = await request(url, { token, method: 'PUT', body: {
      answers: { ...data.attempt.answers, [q.id]: answers[q.id] }, position: index + 1, revision: data.attempt.revision
    } });
  }
  const revision = data.attempt.revision;
  await request(url + '/submit', { token, method: 'POST', body: { revision, scores: { TECHNOLOGY: 999 } }, expected: 422 });
  data = await request(url + '/submit', { token, method: 'POST', body: { revision } });
  const { questionnaireSnapshot, ...savedAnalysis } = data.attempt.analysis;
  assert.deepEqual(savedAnalysis, scoreAssessment(answers));
  assert.deepEqual(questionnaireSnapshot.questions, QUESTIONS);
  assert.ok(data.attempt.completedAt);
  assert.equal(data.recommendations.length, 1);
  assert.equal(data.recommendations[0].decisionTrace.assessmentAttemptId, data.attempt.id);
  assert.equal(data.recommendations[0].decisionTrace.assessmentInputs.primary, 'TECHNOLOGY');
  assert.equal(data.recommendations[0].decisionTrace.inputSnapshot.academicResults.length,
    await db.academicResult.count({ where: { userId: student.user.id } }));
  assert.equal((await request(url + '/submit', { token, method: 'POST', body: { revision } })).recommendations.length, 1, 'Duplicate submit is idempotent');
  await request(url, { token, method: 'PUT', body: { answers, position: 0, revision: data.attempt.revision }, expected: 409 });
  const stored = await db.assessmentAttempt.findUnique({ where: { id: data.attempt.id } });
  const login = await request('/auth/login', { method: 'POST', body: { email: student.user.email, password } });
  assert.deepEqual((await request(url, { token: login.token })).attempt.analysis, stored.analysis);
  assert.deepEqual((await request(url, { token: login.token })).attempt.answers, stored.answers);
  const retake = await request(base, { token, method: 'POST', expected: 201 });
  assert.notEqual(retake.attempt.id, data.attempt.id);
  assert.deepEqual(retake.attempt.answers, {});
  assert.equal((await request(base, { token })).attempts.length, 2);
  assert.deepEqual((await request(url, { token })).attempt.analysis, stored.analysis);
  // A different student can finish without academics; no fabricated recommendation.
  await db.assessmentAttempt.create({data:{userId:other.user.id,activeUserId:other.user.id,questionnaireVersion:ASSESSMENT_VERSION,answers:{}}});
  const second = await request(base, { token: other.token, method: 'POST', expected: 201 });
  const otherUrl = base + '/' + second.attempt.id;
  const business = Object.fromEntries(QUESTIONS.map((q) => [q.id, [q.options.find((o) => o.category === 'BUSINESS').id]]));
  const saved = await request(otherUrl, { token: other.token, method: 'PUT', body: { answers: business, position: 10, revision: 0 } });
  const completed = await request(otherUrl + '/submit', { token: other.token, method: 'POST', body: { revision: saved.attempt.revision } });
  assert.equal(completed.attempt.analysis.primary, 'BUSINESS');
  assert.equal(completed.missingAcademics, true);
  assert.deepEqual(completed.recommendations, []);
  await request(otherUrl + '/recommendations', { token: other.token, method: 'POST', expected: 422 });
  await request('/admin/students/' + other.user.id, { token: adminToken, method: 'DELETE', expected: 409 });
  // Completing academics later creates a separate recommendation without replacing the attempt.
  for (const name of ['Mathematics', 'Science', 'Bahasa Melayu']) {
    await request('/student/academic-results', { token: other.token, method: 'POST', expected: 201, body: { name, grade: 'C' } });
  }
  const generated = await request(otherUrl + '/recommendations', { token: other.token, method: 'POST', expected: 201 });
  assert.equal(generated.recommendations[0].decisionTrace.profile, 'BUSINESS');
  assert.equal(generated.recommendations.length, 1);
  assert.deepEqual(generated.attempt.analysis, completed.attempt.analysis);
  // The existing generate endpoint must use the newest completed bilingual attempt.
  const global = await request('/student/recommendations/generate', { token: other.token, method: 'POST', expected: 201 });
  assert.equal(global.recommendation.decisionTrace.assessmentAttemptId, second.attempt.id);
  assert.equal((await request(otherUrl, { token: other.token })).recommendations.length, 2);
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
  assert.equal(listed.find((a) => a.id === retake.attempt.id).attemptNumber, 2);
  // Education Roadmap reuses these existing, ownership-protected APIs.
  const latestPlan = await request('/student/recommendations/latest', { token });
  const planId = latestPlan.recommendation.id;
  const selectedPlan = await request('/student/recommendations/' + planId, { token });
  const refreshedPlan = await request('/student/recommendations/' + planId, { token: login.token });
  assert.deepEqual(refreshedPlan, selectedPlan, 'A new login reads the same persisted roadmap');
  assert.equal(latestCompleted(listed).id, stored.id, 'An incomplete retake must not replace the profile summary');
  const roadmap = roadmapModel(selectedPlan.recommendation);
  assert.deepEqual(roadmap.academics, selectedPlan.recommendation.decisionTrace.inputSnapshot.academicResults);
  assert.equal(roadmap.analysis.primary, stored.analysis.primary);
  assert.ok(roadmap.programmes.every(({ programme }) => ['UiTM', 'UTM', 'UTHM', 'UPSI'].includes(programme.university.universityCode)));
  const otherPlan = await request('/student/recommendations/latest', { token: other.token });
  assert.notEqual(roadmapModel(otherPlan.recommendation).analysis.primary, roadmap.analysis.primary, 'Different saved interests remain personalised');
  await request('/student/recommendations/' + planId, { token: other.token, expected: 404 });
  await request('/student/recommendations/' + planId, { token: adminToken, expected: 403 });
  await request('/student/recommendations/' + planId, { expected: 401 });
  await request('/admin/dashboard', { token: adminToken });
  assert.deepEqual(await db.assessmentAttempt.findUnique({ where: { id: stored.id } }), beforeHistory);
  assert.deepEqual(await db.recommendation.findMany({ where: { userId: student.user.id }, orderBy: { id: 'asc' } }), recommendationsBefore);
}
