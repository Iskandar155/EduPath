import {V2_VERSION} from '../shared/assessmentV2.js';
import {questionnaire,validateVersionAnswers,scoreVersion} from './assessmentVersions.js';
import { z } from 'zod';
import { ASSESSMENT_VERSION, QUESTIONS } from '../shared/assessment.js';
import { assessmentError, scoreAssessment } from './assessmentScoring.js';
import { allowedUniversities, classifyEducationPath, programmeEligibility } from './decisionTree.js';
import { academicFreshness } from './academicResults.js';
import { historicalAssessment } from './assessmentHistory.js';
import { verifiedOptions } from './catalogue.js';
import { orderedRecommendations } from './recommendationQueries.js';
import {supportedSubfields,STUDENT_SCOPE_VERSION} from '../shared/studentScope.js';

export async function latestAssessment(db, userId) {
  // Keep the existing application operational while the additive migration
  // awaits approval. Other Prisma failures must not be hidden.
  if (!db.assessmentAttempt) return null;
  try {
    return await db.assessmentAttempt.findFirst({ where: { userId, completedAt: { not: null } }, orderBy: [{ completedAt: 'desc' }, { id: 'desc' }] });
  } catch (error) { if (error.code === 'P2021') return null; throw error; }
}
export async function latestAssessmentProgress(db, userId) {
  if (!db.assessmentAttempt) return null;
  try {
    return await db.assessmentAttempt.findFirst({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, answers: true, completedAt: true } });
  } catch (error) { if (error.code === 'P2021') return null; throw error; }
}
export async function assessmentRecommendation(db, userId, attempt) {
  if (!attempt?.completedAt || attempt.userId !== userId) throw assessmentError('NOT_FOUND', 404);
  if(attempt.questionnaireVersion===V2_VERSION)throw Object.assign(assessmentError('ROADMAP_REQUIRED',409),{message:'V2 interests are saved separately. Open Education Roadmap to explore and save your chosen pathway.'});
  // Recalculate from canonical answer IDs rather than accepting cached/client scores.
  const analysis = scoreAssessment(attempt.answers);
  if(!supportedSubfields(analysis.primary).length)throw assessmentError('OUTSIDE_SCOPE');
  const results = await db.academicResult.findMany({ where: { userId }, include: { subject: true } });
  const outcome = classifyEducationPath(results, [], {}, analysis);
  if (outcome.decisionTrace.missingAcademicData.length) throw Object.assign(assessmentError('ACADEMICS_REQUIRED'),
    { message: outcome.decisionTrace.missingAcademicData.join(' ') });
  const [subjectPackage, preferredPathway, candidates, pathways] = await Promise.all([
    outcome.subjectPackageCode ? db.subjectPackage.findFirst({ where: { packageId: outcome.subjectPackageCode, status: 'ACTIVE' } }) : null,
    outcome.pathwayCode ? db.educationPathway.findFirst({ where: { pathwayId: outcome.pathwayCode, status: 'ACTIVE' } }) : null,
    db.degreeProgramme.findMany({ where: { status: 'ACTIVE', fieldOfStudy: { in: outcome.programmeFields },
      university: { status: 'ACTIVE', universityCode: { in: allowedUniversities } }, pathway: { status: 'ACTIVE' } },
      include: { university: true, pathway: true }, orderBy: { programmeCode: 'asc' } }),
    db.educationPathway.findMany({ where: { status: 'ACTIVE' }, orderBy: { pathwayId: 'asc' } })
  ]);
  candidates.sort((a, b) => Number(b.pathwayId === preferredPathway?.id) - Number(a.pathwayId === preferredPathway?.id) ||
    outcome.programmeFields.indexOf(a.fieldOfStudy) - outcome.programmeFields.indexOf(b.fieldOfStudy) || a.programmeCode.localeCompare(b.programmeCode));
  const verifiedOfferings = await verifiedOptions(db, outcome, analysis, results);
  const programme = verifiedOfferings.find(o => o.programme.level === 'BACHELOR_DEGREE')?.programme || verifiedOfferings[0]?.programme || null;
  const pathway = programme?.pathway || preferredPathway;
  const eligibility = programme ? programmeEligibility(programme, results) : null;
  const warningCodes = ['CATALOGUE_UNVERIFIED', ...(!subjectPackage ? ['NO_PACKAGE'] : []), ...(!programme ? ['NO_PROGRAMME'] : []),
    ...(programme && pathway?.id !== preferredPathway?.id ? ['LINKED_PATHWAY'] : [])];
  const decisionTrace = { ...outcome.decisionTrace, scopeVersion:STUDENT_SCOPE_VERSION,subfieldNotPredicted:true,assessmentAttemptId: attempt.id, warningCodes,
    warnings: ['Future planning guidance only. Form 3 grades cannot establish university admission eligibility.'],
    eligibility, preferredPathway: outcome.pathwayCode,
    inputSnapshot: { academicResults: results.map((r) => ({ subject: r.subject.name, code: r.subject.code, grade: r.grade })),
      assessment: QUESTIONS.map((q) => ({ questionId: q.id, question: q.text.en, selections: attempt.answers[q.id] })), analysis },
    catalogueSnapshot: { subjectPackage, pathway, programme },
    // Only matched programmes are personalised. Other routes are explicitly
    // general catalogue options, never fabricated personalised recommendations.
    programmeOptions: [], verifiedOfferings, catalogueVersion: 1,
    generalPathways: pathways.filter(p=>p.pathwayId===outcome.pathwayCode)
  };
  return db.recommendation.create({ data: { userId, subjectPackageId: subjectPackage?.id ?? null, pathwayId: pathway?.id ?? null,
    programmeId: programme?.id ?? null, matchPercentage: outcome.matchPercentage, academicPerformance: outcome.academicPerformance,
    interestAreas: outcome.interestAreas, careers: Array.isArray(programme?.careers) ? programme.careers : [], decisionTrace },
    include: { subjectPackage: true, pathway: true, programme: { include: { university: true, pathway: true } } } });
}

export function registerAssessmentRoutes(app, db, authenticate, allow, asyncRoute, activity) {
  const base = '/api/student/assessments';
  const guards = [authenticate, allow('STUDENT')];
  const id = z.guid();
  async function owned(userId, attemptId, client = db) {
    const attempt = await client.assessmentAttempt.findFirst({ where: { id: id.parse(attemptId), userId } });
    if (!attempt) throw assessmentError('NOT_FOUND', 404);
    questionnaire(attempt.questionnaireVersion);
    return attempt;
  }
  async function view(userId, attemptId) {
    const attempt = await owned(userId, attemptId);
    if(!attempt.completedAt && attempt.questionnaireVersion!==V2_VERSION)throw assessmentError('ASSESSMENT_RETIRED',410);
    const [recommendations, results] = await Promise.all([
      orderedRecommendations(db,{where:{userId,decisionTrace:{path:'$.assessmentAttemptId',equals:attempt.id}}}),
      db.academicResult.findMany({ where: { userId }, include: { subject: true } })
    ]);
    const analysis = attempt.analysis;
    const missing = analysis && attempt.questionnaireVersion===ASSESSMENT_VERSION ? classifyEducationPath(results, [], {}, analysis).decisionTrace.missingAcademicData : [];
    return { attempt, recommendations, missingAcademics: missing.length > 0,
      needsStemSubjects: analysis && attempt.questionnaireVersion===ASSESSMENT_VERSION ? ['TECHNOLOGY', 'HEALTH_SCIENCE', 'ENGINEERING'].includes(analysis.primary) : false,
      ...academicFreshness(recommendations[0], results) };
  }
  // Localised errors stay within this module; auth middleware retains global behavior.
  app.use(base, (req, res, next) => {
    if (!db.assessmentAttempt) return res.status(503).json({ code: 'SETUP_REQUIRED', message: 'Assessment storage migration is pending.' });
    next();
  });
  app.get(base, ...guards, asyncRoute(async (req, res) => {
    const attempts = await db.assessmentAttempt.findMany({ where: { userId: req.user.id, OR: [{completedAt:{not:null}},{completedAt:null,questionnaireVersion:V2_VERSION,activeUserId:req.user.id}] }, orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, createdAt: true, completedAt: true, position: true, analysis: true, questionnaireVersion:true } });
    const completed=attempts.filter(a=>a.completedAt);
    res.json({ attempts: attempts.map(attempt => ({ ...attempt, attemptNumber: attempt.completedAt?completed.length-completed.findIndex(a=>a.id===attempt.id):null })) });
  }));
  app.post(base, ...guards, asyncRoute(async (req, res) => {
    z.object({}).strict().parse(req.body ?? {});
    // A nullable unique activeUserId makes start/resume idempotent, including
    // requests from two tabs. Completing an attempt releases the draft slot.
    let attempt;
    try {
      attempt = await db.$transaction(async tx=>{
        // Release only the obsolete active slot. Preserve the record, answers,
        // version, ownership and all historical dependencies in the same transaction.
        await tx.assessmentAttempt.updateMany({where:{userId:req.user.id,activeUserId:req.user.id,completedAt:null,questionnaireVersion:{not:V2_VERSION}},data:{activeUserId:null,revision:{increment:1}}});
        return tx.assessmentAttempt.upsert({where:{activeUserId:req.user.id},update:{},create:{userId:req.user.id,activeUserId:req.user.id,questionnaireVersion:V2_VERSION,answers:{}}});
      });
    } catch (error) {
      // MySQL may race two emulated upserts. Reuse the winning draft rather
      // than returning an unrelated "email already in use" global error.
      if (error.code !== 'P2002') throw error;
      attempt = await db.assessmentAttempt.findUnique({ where: { activeUserId: req.user.id } });
      if (!attempt || attempt.questionnaireVersion!==V2_VERSION) throw error;
    }
    res.status(201).json(await view(req.user.id, attempt.id));
  }));
  app.get(`${base}/:id/history`, ...guards, asyncRoute(async (req, res) => {
    const attempt = await db.assessmentAttempt.findFirst({ where: { id: id.parse(req.params.id), userId: req.user.id, completedAt: { not: null } } });
    if (!attempt) throw assessmentError('NOT_FOUND', 404);
    const attemptNumber = await db.assessmentAttempt.count({ where: { userId: req.user.id, completedAt:{not:null},
      OR: [{ completedAt: { lt: attempt.completedAt } }, { completedAt: attempt.completedAt, id: { lte: attempt.id } }] } });
    res.json({ historyResult: historicalAssessment(attempt, attemptNumber) });
  }));
  app.get(`${base}/:id`, ...guards, asyncRoute(async (req, res) => res.json(await view(req.user.id, req.params.id))));
  app.put(`${base}/:id`, ...guards, asyncRoute(async (req, res) => {
    const attempt=await owned(req.user.id,req.params.id);
    if(attempt.questionnaireVersion!==V2_VERSION)throw assessmentError('ASSESSMENT_RETIRED',410);
    const body = z.object({ answers: z.unknown().optional(), position: z.number().int().min(0).max(questionnaire(attempt.questionnaireVersion).questions.length), revision: z.number().int().nonnegative() }).strict().parse(req.body);
    const answers = validateVersionAnswers(attempt.questionnaireVersion,body.answers);
    const changed = await db.assessmentAttempt.updateMany({ where: { id: req.params.id, userId: req.user.id, completedAt: null, revision: body.revision },
      data: { answers, position: body.position, revision: { increment: 1 } } });
    if (!changed.count) throw assessmentError('STALE_ATTEMPT', 409);
    res.json(await view(req.user.id, req.params.id));
  }));
  app.post(`${base}/:id/submit`, ...guards, asyncRoute(async (req, res) => {
    const body = z.object({ revision: z.number().int().nonnegative() }).strict().parse(req.body);
    await db.$transaction(async (tx) => {
      const current = await owned(req.user.id, req.params.id, tx);
      if(current.questionnaireVersion!==V2_VERSION)throw assessmentError('ASSESSMENT_RETIRED',410);
      if (current.completedAt) return; // Retry after a lost response never creates another recommendation.
      const analysis = scoreVersion(current.questionnaireVersion,current.answers);
      const completedAt = new Date();
      const changed = await tx.assessmentAttempt.updateMany({ where: { id: current.id, userId: req.user.id, completedAt: null, revision: body.revision },
        data: { analysis: { ...analysis, questionnaireSnapshot: questionnaire(current.questionnaireVersion) }, completedAt, activeUserId: null, position: questionnaire(current.questionnaireVersion).questions.length, revision: { increment: 1 } } });
      if (!changed.count) throw assessmentError('STALE_ATTEMPT', 409);

    });
    await activity?.(req.user.id);
    res.json(await view(req.user.id, req.params.id));
  }));
  app.post(`${base}/:id/recommendations`, ...guards, asyncRoute(async (req, res) => {
    z.object({}).strict().parse(req.body ?? {});
    await owned(req.user.id, req.params.id);
    throw assessmentError('ROADMAP_REQUIRED',409);
  }));
  app.use(base, (error, req, res, next) => {
    if (error.assessmentCode || error instanceof z.ZodError || error.code === 'P2021') {
      return res.status(error.status || (error.code === 'P2021' ? 503 : 422)).json({
        code: error.assessmentCode || (error.code === 'P2021' ? 'SETUP_REQUIRED' : 'INVALID_ANSWERS'),
        message: 'The assessment request could not be completed.'
      });
    }
    next(error);
  });
}
