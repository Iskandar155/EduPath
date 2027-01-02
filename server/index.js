import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import express from 'express';
import { secureHttp, productionFrontend } from './productionSecurity.js';
import {installBridge} from './roadmapBridge.js';
import jwt from 'jsonwebtoken';
import { authLimits, credentialTag, issueSession, sessionDigest, pruneRevocations } from './authSecurity.js';
import bcrypt from 'bcryptjs';
import { avatarReference, registerPhotos } from './profilePhotos.js';
import PDFDocument from 'pdfkit';
import {writeUnifiedReport} from './unifiedReport.js';
import { writeCourseRoadmapReport } from './roadmapReport.js';
import { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { classifyEducationPath, programmeEligibility, allowedUniversities } from './decisionTree.js';
import { emailSchema, passwordSchema, idSchema, adminSchemas, adminUpdateSchemas } from './validation.js';
import { randomUUID } from 'node:crypto';
import { registerAcademicRoutes, academicFreshness } from './academicResults.js';
import { registerAssessmentRoutes, latestAssessment, latestAssessmentProgress, assessmentRecommendation } from './assessmentRoutes.js';
import { registerCatalogueRoutes } from './catalogueRoutes.js';
import { verifiedOptions } from './catalogue.js';
import {STUDENT_SCOPE_VERSION,supportedSubfields} from '../shared/studentScope.js';
import {PACKAGE_FIELDS} from '../shared/roadmap.js';
import {campusReference} from '../shared/coverageEvidence.js';
import {storedFacts} from './courseDetails.js';
import { publishedUniversities } from './universityCatalogue.js';
import { orderedRecommendations, latestRecommendation } from './recommendationQueries.js';
import { registerRoadmapRoutes } from './roadmapRoutes.js';
import { registerCourseRecommendationRoutes, coursePreviewEnabled } from './courseRecommendationRoutes.js';
import {consentRegistry,consentKind,registrationGuardians,registrationConsent,localRegistrationConsent,localStudents} from './studentConsent.js';
import {guardianVersion,guardianPath,ollamaVersion} from './guardianNotice.js';
import {guardianWorker,workerPolicy} from './guardianNotice.js';
import {registerGuardianAdmin} from './guardianAdmin.js';
import {workerRegistrationConsent as workerSchema} from './studentConsent.js';
import { writeRoadmapReport } from './roadmapReport.js';
import {adminProgrammeRows} from './adminProgrammeCodes.js';
import {registerReportRoutes} from './reportRoutes.js';
import {studentDashboard, completedAssessmentWhere} from './studentDashboard.js';

import {registerReminders,startReminderWorker} from './reminders.js';
import {syncSystemReminders} from './systemReminders.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export function createApp(prisma, { jwtSecret = process.env.JWT_SECRET, uploadsDir = path.join(__dirname, 'uploads'), courseRecommendationPreviewEnabled = coursePreviewEnabled() } = {}) {
if (!jwtSecret) throw new Error('JWT_SECRET must be configured.');
const app = express();
const production = secureHttp(app, jwtSecret);
const limits = authLimits(app, jwtSecret);

fs.mkdirSync(uploadsDir, { recursive: true });
const passwordInput = z.string().min(1).max(72).refine(value => Buffer.byteLength(value) <= 72);

const bridge=installBridge(app,process.env);
app.use(express.json({ limit: '1mb' }));

const safeUser = (user, personal = false) => {
  const {id,name,email,phone,role,status,createdAt,studentProfile:p} = user;
  return {id,name,email,phone,role,status,createdAt,avatar:avatarReference(user),
    studentProfile:p && {studentId:p.studentId,formClass:p.formClass,...(personal && {
      icNumber:p.icNumber,dateOfBirth:p.dateOfBirth,gender:p.gender,race:p.race,nationality:p.nationality,bio:p.bio
    })}};
};
const checkSession = (forLogout = false) => async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Authentication required.' });
    const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    if (!idSchema.safeParse(payload.sub).success || !z.uuidv4().safeParse(payload.jti).success ||
        !Number.isSafeInteger(payload.exp) || !Number.isFinite(new Date(payload.exp*1000).getTime()))
      return res.status(401).json({ message: 'Invalid session.' });
    const digest = sessionDigest(payload.jti);
    const user = await prisma.user.findUnique({
      where: { id: Number(payload.sub) },
      include: { studentProfile:true, revokedSessions:{where:{digest},select:{userId:true}} }
    });
    // C5-01: after a transaction error a lookup can spuriously return null.
    // Confirm absence with a different query. Never authorize on this fallback.
    if (!user && await prisma.user.count({where:{id:Number(payload.sub)}}) !== 0)
      return res.status(503).json({message:'Service temporarily unavailable.'});
    if (!user || user.status !== 'ACTIVE') return res.status(401).json({ message: 'Your account is unavailable.' });
    if (!Number.isSafeInteger(payload.sessionVersion) || payload.sessionVersion < 0 ||
        payload.sessionVersion !== user.sessionVersion || !user.password ||
        payload.pwd !== credentialTag(user, jwtSecret)) return res.status(401).json({ message: 'Invalid session.' });
    if (!Array.isArray(user.revokedSessions)) throw new Error('Session lookup unavailable.');
    if (user.revokedSessions.length) {
      // An already completed sign-out is a no-op, never an authenticated request.
      if (forLogout) return res.status(204).end();
      return res.status(401).json({message:'Invalid session.'});
    }
    if (forLogout) req.revocation = {digest, userId:user.id, expiresAt:new Date(payload.exp*1000)};
    req.user = user;
    next();
  } catch (error) {
    if (['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(error.name)) return res.status(401).json({ message: 'Your session is invalid or has expired.' });
    next(error);
  }
};
const authenticate = checkSession();
const allow = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have permission to perform this action.' });
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const page = (value, fallback = 1) => z.coerce.number().int().min(1).max(100000).parse(value ?? fallback);
const take = (value, fallback = 10) => z.coerce.number().int().min(1).max(100).parse(value ?? fallback);

app.get('/api/health', asyncRoute(async (_req, res) => { await prisma.$queryRaw`SELECT 1`; res.json(production ? {status:'ok'} : { status: 'ok', service: 'EduPath API', database: 'connected' }); }));

const localAI=localStudents(process.env);
const guardians=registrationGuardians(process.env);
const hostedGuardian=guardianWorker(process.env);
const workerRegistrationConsent=workerSchema(process.env);
const workerGuardianVersion=workerPolicy(process.env).version;
app.get('/api/auth/guardian-policy',(_req,res)=>res.json({
  available:!!guardians,notice:hostedGuardian?workerGuardianVersion:localAI?ollamaVersion:guardianVersion,url:guardianPath,
  ...(hostedGuardian&&{worker:true}),
  ...(localAI?{ollama:true}:{minimumAge:guardians?Number(process.env.EDUPATH_MINOR_MIN_AGE):null})
}));
app.post('/api/auth/register', limits.register, asyncRoute(async (req, res) => {
  const schema = z.object({ name: z.string().trim().min(3).max(120), email: emailSchema, password: passwordSchema, confirmPassword: passwordInput, phone: z.string().trim().min(7).max(30), role: z.enum(['STUDENT', 'ADMIN']).default('STUDENT'), acceptedTerms: z.literal(true),
    dateOfBirth:z.iso.date().refine(v=>new Date(v)<new Date()).optional(),guardian:(hostedGuardian?workerRegistrationConsent:localAI?localRegistrationConsent:registrationConsent).optional() }).strict().refine((data) => data.password === data.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });
  const data = schema.parse(req.body);
  if (data.role === 'ADMIN') return res.status(403).json({ message: 'Administrator accounts can only be created by an administrator.' });
  const create={name:data.name,email:data.email,password:await bcrypt.hash(data.password,12),phone:data.phone,
    role:'STUDENT',studentProfile:{create:{studentId:'STU'+randomUUID().replaceAll('-','').slice(0,24),
      ...(data.dateOfBirth&&{dateOfBirth:new Date(data.dateOfBirth)})}}};
  try {
    if(data.guardian){
      const record=guardians?.claim(data.email,data.dateOfBirth,data.guardian);
      if(!record)return res.status(422).json({code:'GUARDIAN_INVALID',message:'Guardian confirmation unavailable.'});
      await prisma.$transaction(async tx=>{
        const [row]=await tx.$queryRaw`SELECT DATABASE() AS target`;
        if(!row.target||row.target!==process.env.DEEPSEEK_STUDENT_DATABASE)throw Error('Consent target mismatch');
        const user=await tx.user.create({data:create,select:{id:true,role:true,status:true,createdAt:true,
          sessionVersion:true,studentProfile:{select:{dateOfBirth:true}}}});
        record(user);
      });
    }else await prisma.user.create({data:create,select:{id:true}});
  } catch (error) {
    if (error.code !== 'P2002' || !String(error.meta?.target).toLowerCase().includes('email')) throw error;
  }
  res.status(202).json({ message: 'Registration request processed. Please sign in.' });
}));

app.post('/api/auth/login', limits.login, asyncRoute(async (req, res) => {
  const data = z.object({ email: emailSchema, password: passwordInput }).strict().parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() }, include: { studentProfile: true } });
  const valid = user ? await bcrypt.compare(data.password, user.password) : await bcrypt.hash(data.password, 12).then(() => false);
  if (!valid || user.status !== 'ACTIVE') return res.status(401).json({ message: 'Invalid email address or password.' });
  res.json({ token: issueSession(user, jwtSecret), user: safeUser(user) });
}));
app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: safeUser(req.user) }));
app.post('/api/auth/logout', checkSession(true), asyncRoute(async (req,res) => {
  z.object({}).strict().parse(req.body ?? {});
  try {
    await prisma.revokedSession.create({data:req.revocation});
  } catch (error) {
    // The digest primary key is the only unique constraint. Concurrent
    // sign-outs of this same token may both have passed checkSession.
    if (error.code !== 'P2002') throw error;
  }
  res.status(204).end();
}));
app.post('/api/auth/logout-all', authenticate, asyncRoute(async (req, res) => {
  z.object({}).strict().parse(req.body ?? {});
  const { count } = await prisma.user.updateMany({
    where:{id:req.user.id, status:'ACTIVE', sessionVersion:req.user.sessionVersion},
    data:{sessionVersion:{increment:1}}
  });
  if (!count) return res.status(401).json({message:'Invalid session.'});
  res.json({message:'Signed out of all sessions.'});
}));
app.put('/api/auth/password', authenticate, limits.password, asyncRoute(async (req, res) => {
  const data = z.object({ currentPassword: passwordInput, password: passwordSchema, confirmPassword: passwordInput }).strict().refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] }).parse(req.body);
  if (!await bcrypt.compare(data.currentPassword, req.user.password)) return res.status(401).json({ code: 'CURRENT_PASSWORD_INCORRECT', message: 'Current password is incorrect.' });
  const password = await bcrypt.hash(data.password, 12);
  const { count } = await prisma.user.updateMany({
    where: { id: req.user.id, status: 'ACTIVE', password: req.user.password, sessionVersion:req.user.sessionVersion },
    data: { password, sessionVersion:{increment:1} }
  });
  if (!count) return res.status(401).json({ message: 'Invalid session.' });
  res.json({ message: 'Password changed successfully.', token: issueSession({
    ...req.user, password, sessionVersion:req.user.sessionVersion+1
  }, jwtSecret) });
}));

app.get('/api/student/profile', authenticate, allow('STUDENT'), (req, res) => res.json({ user: safeUser(req.user,true) }));
registerPhotos(app, prisma, {uploadsDir, authenticate, allow, asyncRoute, safeUser});
const emailFailure = res => res.status(409).json({code:'EMAIL_CHANGE_FAILED', message:'Unable to update the email address.'});
const reauthenticate = async (req, password) => Boolean(password) && bcrypt.compare(password, req.user.password);
registerGuardianAdmin(app,{prisma,authenticate,admin:allow('ADMIN'),asyncRoute,limit:limits.password,
  reauthenticate,passwordInput,env:process.env});

app.put('/api/student/profile', authenticate, allow('STUDENT'), limits.email, asyncRoute(async (req, res) => {
  const data = z.object({ currentPassword: passwordInput.optional(), name: z.string().trim().min(3).max(120), email: emailSchema, phone: z.string().trim().min(7).max(30), icNumber: z.string().max(30).nullable().optional(), dateOfBirth: z.string().refine((v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v && new Date(v) <= new Date()), 'Enter a valid date of birth in the past.').nullable().optional(), gender: z.string().max(20).nullable().optional(), race: z.string().max(50).nullable().optional(), nationality: z.string().max(50).nullable().optional(), bio: z.string().max(1000).nullable().optional() }).strict().parse(req.body);
  const changed = data.email !== req.user.email.trim().toLowerCase();
  if (changed && !await reauthenticate(req, data.currentPassword)) return emailFailure(res);
  const profile = {
    icNumber:data.icNumber || null, gender:data.gender || null, race:data.race || null,
    nationality:data.nationality || null, bio:data.bio || null,
    dateOfBirth:data.dateOfBirth ? new Date(data.dateOfBirth) : null
  };
  // A recorded minor cannot clear the date and then self-declare as an adult.
  // Genuine corrections across this boundary require independent review.
  const checkAge=localAI||process.env.EDUPATH_EXHIBITION==='true';
  if(checkAge&&consentKind(req.user)==='GUARDIAN'&&consentKind({studentProfile:profile})!=='GUARDIAN')
    return res.status(422).json({code:'BIRTH_REVIEW',message:'Contact the operator to correct your date of birth.'});
  try {
    const user = await prisma.user.update({
      where:{id:req.user.id, password:req.user.password, email:req.user.email, status:'ACTIVE',role:'STUDENT',sessionVersion:req.user.sessionVersion,
        ...(checkAge&&{studentProfile:{is:req.user.studentProfile?{dateOfBirth:req.user.studentProfile.dateOfBirth}:null}})},
      data:{
        name:data.name,phone:data.phone,
        ...(changed && {email:data.email,password:await bcrypt.hash(data.currentPassword,12),sessionVersion:{increment:1}}),
        studentProfile:{upsert:{create:{studentId:'STU'+randomUUID().replaceAll('-','').slice(0,24),...profile}, update:profile}}
      },
      include:{studentProfile:true}
    });
    res.json({user:safeUser(user,true),message:'Profile updated successfully.',...(changed && {token:issueSession(user,jwtSecret)})});
  } catch (error) {
    if (changed && ['P2002','P2025'].includes(error.code)) return emailFailure(res);
    throw error;
  }
}));

const syncReminders=(userId,snapshot,options)=>syncSystemReminders(prisma,userId,snapshot,options);
// A reminder outage must not turn a committed grade/assessment change into a failed submission.
async function activity(userId,snapshot){
  try{await syncReminders(userId,snapshot);}
  catch(error){console.error('Reminder activity unavailable:',error.code||error.name);}
}
registerAcademicRoutes(app, prisma, authenticate, allow, asyncRoute, activity);
registerAssessmentRoutes(app, prisma, authenticate, allow, asyncRoute, activity);
registerCatalogueRoutes(app, prisma, authenticate, allow, asyncRoute);
registerRoadmapRoutes(app, prisma, authenticate, allow, asyncRoute, activity);
if(localAI||process.env.DEEPSEEK_STUDENT_ENABLED==='true'){
  const consent=consentRegistry(process.env);
  const exhibition=process.env.EDUPATH_EXHIBITION==='true';
  const path='/api/student/roadmap-consent';
  const target=async()=>{
    const [row]=await prisma.$queryRaw`SELECT DATABASE() AS target`;
    if(row.target!==process.env.DEEPSEEK_STUDENT_DATABASE)throw Error('Consent target mismatch');
  };
  app.get(path,authenticate,allow('STUDENT'),asyncRoute(async(req,res)=>{
    await target();
    res.json({notice:consent.notice,url:consent.url,...consent.status(req.user)});
  }));
  app.post(path,authenticate,allow('STUDENT'),(req,res,next)=>
    req.body?.action==='withdraw'?next():limits.password(req,res,next),asyncRoute(async(req,res)=>{
    await target();
    const current=consent.status(req.user);
    if(current.workerGuardian&&current.state==='GUARDIAN_REQUIRED'&&req.body?.action==='guardian'){
      const {guardian}=z.strictObject({action:z.literal('guardian'),guardian:workerRegistrationConsent}).parse(req.body);
      const record=guardians.claim(req.user.email,req.user.studentProfile.dateOfBirth.toISOString().slice(0,10),guardian);
      if(!record)return res.status(422).json({code:'GUARDIAN_INVALID'});
      record(req.user);
      return res.json(consent.status(req.user));
    }
    const choice=z.discriminatedUnion('action',[
      localAI&&current.state==='CONFIRM'
        ? z.strictObject({action:z.literal('declare'),adultConfirmed:z.literal(true),localConsent:z.literal(true),notice:z.string(),currentPassword:passwordInput})
        : current.externalGuardian
        ? z.strictObject({action:z.literal('accept'),id:z.uuidv4(),notice:z.string(),currentPassword:passwordInput,overseasConsent:z.literal(true)})
        : current.workerGuardian
        ? z.strictObject({action:z.literal('accept'),id:z.uuidv4(),notice:z.literal(workerGuardianVersion),workerConsent:z.literal(true),currentPassword:passwordInput})
        : current.worker
        ? z.strictObject({action:z.literal('declare'),adultConfirmed:z.literal(true),workerConsent:z.literal(true),notice:z.string(),currentPassword:passwordInput})
        : exhibition&&!current.localOnly
        ? z.strictObject({action:z.literal('declare'),adultConfirmed:z.literal(true),overseasConsent:z.literal(true),notice:z.string(),currentPassword:passwordInput})
        : z.strictObject({action:z.literal('accept'),id:z.uuidv4(),notice:z.string(),currentPassword:passwordInput}),
      z.strictObject({action:z.literal('withdraw'),id:z.uuidv4()})
    ]).parse(req.body);
    if(choice.action!=='withdraw'&&(choice.notice!==(current.notice??consent.notice)||
      !await reauthenticate(req,choice.currentPassword)))return res.status(403).json({code:'CONSENT_NOT_CONFIRMED'});
    res.json({notice:consent.notice,url:consent.url,...consent.choose(req.user,choice.id,choice.action)});
  }));
}else{
  app.get('/api/student/roadmap-consent',authenticate,allow('STUDENT'),(_req,res)=>res.json({state:'OFF'}));
}
registerCourseRecommendationRoutes(app, prisma, authenticate, allow, asyncRoute, { enabled: courseRecommendationPreviewEnabled, activity,bridge });

// Retired question bank is retained in MySQL for historical compatibility only.
const retiredAssessment=(_req,res)=>res.status(410).json({code:'ASSESSMENT_RETIRED',message:'Open Career Assessment to use the current questions.'});
app.get('/api/student/career-assessment',authenticate,allow('STUDENT'),retiredAssessment);
app.put('/api/student/career-assessment/:questionId',authenticate,allow('STUDENT'),retiredAssessment);

const recommendationInclude = { subjectPackage: true, pathway: true, programme: { include: { university: true, pathway: true } } };
async function generateRecommendation(userId) {
  const attempt = await latestAssessment(prisma, userId);
  if (attempt) return assessmentRecommendation(prisma, userId, attempt);
  const [results, answers, questions, profile] = await Promise.all([
    prisma.academicResult.findMany({ where: { userId }, include: { subject: true } }),
    prisma.careerAnswer.findMany({ where: { userId }, include: { question: true } }),
    prisma.careerQuestion.findMany(), prisma.studentProfile.findUnique({ where: { userId } })
  ]);
  if (results.length < 3) throw Object.assign(new Error('Enter at least three academic results before generating recommendations.'), { status: 422 });
  const complete = questions.length && questions.every((q) => {
    const selected = answers.find((a) => a.questionId === q.id)?.selections;
    const choices = Array.isArray(q.choices) ? q.choices.map((c) => c.label || c) : [];
    return Array.isArray(selected) && selected.length && selected.every((label) => choices.includes(label));
  });
  if (!complete) throw Object.assign(new Error('Complete all career assessment questions before generating recommendations.'), { status: 422 });
  const outcome = classifyEducationPath(results, answers, profile || {});
  const legacyParent={Technology:'TECHNOLOGY',Business:'BUSINESS',Engineering:'ENGINEERING'}[outcome.interestAreas[0]];
  if(!supportedSubfields(legacyParent).length)throw Object.assign(new Error('This result is outside the current supported-field scope. Your answers are preserved; explore a supported field in Education Roadmap.'),{status:422});
  if (outcome.decisionTrace.missingAcademicData.length) throw Object.assign(new Error(outcome.decisionTrace.missingAcademicData.join(' ')), { status: 422 });
  const [subjectPackage, treePathway, candidates] = await Promise.all([
    outcome.subjectPackageCode ? prisma.subjectPackage.findFirst({ where: { packageId: outcome.subjectPackageCode, status: 'ACTIVE' } }) : null,
    outcome.pathwayCode ? prisma.educationPathway.findFirst({ where: { pathwayId: outcome.pathwayCode, status: 'ACTIVE' } }) : null,
    prisma.degreeProgramme.findMany({ where: { fieldOfStudy: { in: outcome.programmeFields }, status: 'ACTIVE', level: { in: ['Degree', 'Diploma', 'Bachelor', 'Bachelor Degree'] }, university: { status: 'ACTIVE', universityCode: { in: allowedUniversities } }, pathway: { status: 'ACTIVE' } }, include: { university: true, pathway: true }, orderBy: { programmeCode: 'asc' } })
  ]);
  // Use the tree's pathway when a corresponding programme exists, then field preference.
  candidates.sort((a, b) => Number(b.pathwayId === treePathway?.id) - Number(a.pathwayId === treePathway?.id) || outcome.programmeFields.indexOf(a.fieldOfStudy) - outcome.programmeFields.indexOf(b.fieldOfStudy) || a.programmeCode.localeCompare(b.programmeCode));
  const verifiedOfferings = await verifiedOptions(prisma, outcome, {primary:legacyParent}, results);
  const programme = verifiedOfferings[0]?.programme || null;
  const pathway = programme?.pathway || treePathway;
  const warnings = ['Catalogue records are supplied by this project; programme/university mappings and prerequisites require administrator verification.'];
  if (!subjectPackage) warnings.push('No active subject package matches this classification. Ask your school counsellor or administrator to review it.');
  if (!programme) warnings.push('No matching active diploma or degree programme is available in the project catalogue.');
  if (programme && treePathway?.id !== pathway?.id) warnings.push('The pathway shown uses the selected programme’s stored pathway link; the tree’s preferred route is not linked to a matching programme.');
  const eligibility = programme ? programmeEligibility(programme, results) : null;
  const careers = Array.isArray(programme?.careers) ? programme.careers : [];
  const decisionTrace = { ...outcome.decisionTrace, scopeVersion:STUDENT_SCOPE_VERSION, subfieldNotPredicted:true, warnings, eligibility, preferredPathway: outcome.pathwayCode,
    inputSnapshot: { profile: { bio: profile?.bio || '' }, academicResults: results.map((r) => ({ subject: r.subject.name, code: r.subject.code, grade: r.grade })), assessment: answers.map((a) => ({ question: a.question.question, selections: a.selections })) },
    catalogueSnapshot: { subjectPackage, pathway, programme }, verifiedOfferings, catalogueVersion: 1 };
  return prisma.recommendation.create({ data: { userId, subjectPackageId: subjectPackage?.id ?? null, pathwayId: pathway?.id ?? null, programmeId: programme?.id ?? null, matchPercentage: outcome.matchPercentage, academicPerformance: outcome.academicPerformance, interestAreas: outcome.interestAreas, careers, decisionTrace }, include: recommendationInclude });
}
app.post('/api/student/recommendations/generate', authenticate, allow('STUDENT'), (_req,res)=>res.status(409).json({code:'ROADMAP_REQUIRED',message:'Open Education Roadmap to explore and save a pathway using your current academic results.'}));
app.get('/api/student/recommendations/latest', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  const recommendation = await latestRecommendation(prisma,{where:{userId:req.user.id},include:recommendationInclude});
  const currentResults = await prisma.academicResult.findMany({ where: { userId: req.user.id }, include: { subject: true } });
  res.json({ ...academicFreshness(recommendation, currentResults), recommendation, universities: recommendation?.programme?.university ? [recommendation.programme.university] : [] });
}));
app.get('/api/student/recommendations', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  res.json({recommendations:await orderedRecommendations(prisma,{where:{userId:req.user.id},include:recommendationInclude})});
}));
app.get('/api/student/recommendations/:id', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  const recommendation = await prisma.recommendation.findFirst({ where: { id: idSchema.parse(req.params.id), userId: req.user.id }, include: recommendationInclude });
  if (!recommendation) return res.status(404).json({ message: 'Recommendation not found.' });
  const currentResults = await prisma.academicResult.findMany({ where: { userId: req.user.id }, include: { subject: true } });
  res.json({ ...academicFreshness(recommendation, currentResults), recommendation });
}));
app.get('/api/student/recommendations/:id/download', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  const recommendation = await prisma.recommendation.findFirst({ where: { id: idSchema.parse(req.params.id), userId: req.user.id }, include: recommendationInclude });
  if (!recommendation) return res.status(404).json({ message: 'Recommendation not found.' });
  res.type('pdf').attachment('edupath-recommendation-' + recommendation.id + '.pdf');
  const doc = new PDFDocument({ margin: 50 }); doc.pipe(res);
  doc.fontSize(22).text('EduPath Recommendation'); doc.moveDown();
  doc.fontSize(11).text('Student: ' + req.user.name).text('Student ID: ' + (req.user.studentProfile?.studentId || 'Not recorded')).text('Generated: ' + recommendation.createdAt.toISOString());
  if (recommendation.decisionTrace?.unifiedRoadmap) {
    writeUnifiedReport(doc,recommendation.decisionTrace.unifiedRoadmap,req.query.lang==='bm'?'bm':'en');
    doc.end(); return;
  }
  if (recommendation.decisionTrace?.courseRoadmap) {
    writeCourseRoadmapReport(doc, recommendation.decisionTrace.courseRoadmap); doc.end(); return;
  }
  if (recommendation.decisionTrace?.roadmapSnapshot) {
    writeRoadmapReport(doc,recommendation.decisionTrace.roadmapSnapshot);doc.end();return;
  }
  doc.text('Recorded interests/aspirations: ' + (recommendation.decisionTrace?.inputSnapshot?.profile?.bio || 'No profile snapshot recorded.'));
  const snapshot = recommendation.decisionTrace?.catalogueSnapshot || recommendation;
  for (const [label, value] of [['Subject package', snapshot.subjectPackage?.name], ['Post-SPM pathway', snapshot.pathway?.name], ['Programme', snapshot.programme?.name], ['University', snapshot.programme?.university?.name], ['Careers', Array.isArray(recommendation.careers) ? recommendation.careers.join(', ') : '']]) doc.moveDown().text(label + ': ' + (value || 'No matching catalogue record'));
  doc.moveDown().text(recommendation.decisionTrace?.reason || 'Historical recommendation; no detailed trace recorded.');
  doc.text('Future planning guidance only; current university eligibility is not established from Form 3 grades.');
  doc.text(recommendation.decisionTrace?.eligibility?.projected || 'Verified programme-specific prerequisites are unavailable.');
  for (const row of recommendation.decisionTrace?.inputSnapshot?.academicResults || []) doc.text(row.subject + ': ' + row.grade);
  for (const row of recommendation.decisionTrace?.inputSnapshot?.assessment || []) doc.moveDown().text(row.question + ': ' + row.selections.join(', '));
  doc.end();
}));

app.get('/api/student/dashboard', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  res.json(await studentDashboard(prisma,req.user,recommendationInclude));
}));

app.get('/api/universities', authenticate, asyncRoute(async (req, res) => {
  const where = { universityCode: { in: allowedUniversities }, ...(req.user.role === 'STUDENT' ? { status: 'ACTIVE' } : {}), ...(req.query.search ? { OR: [{ name: { contains: String(req.query.search) } }, { universityCode: { contains: String(req.query.search) } }] } : {}), ...(req.query.state ? { state: String(req.query.state) } : {}), ...(req.user.role === 'ADMIN' && req.query.status ? { status: String(req.query.status).toUpperCase() } : {}) };
  const universities = await prisma.university.findMany({ where, include: { programmes: { where: { status: 'ACTIVE' } } }, orderBy: { universityCode: 'asc' } });
  res.json({ universities: req.user.role === 'STUDENT' ? await publishedUniversities(prisma, universities) : universities });
}));
app.get('/api/universities/:code', authenticate, asyncRoute(async (req, res) => {
  const university = await prisma.university.findUnique({ where: { universityCode: req.params.code.toUpperCase() }, include: { programmes: { where: { status: 'ACTIVE' }, include: { pathway: true } } } });
  if (!university || !allowedUniversities.map((c) => c.toUpperCase()).includes(university.universityCode.toUpperCase()) || (req.user.role === 'STUDENT' && university.status !== 'ACTIVE')) return res.status(404).json({ message: 'University not found.' });
  const favorite = req.user.role === 'STUDENT' ? await prisma.favorite.findUnique({ where: { userId_universityId: { userId: req.user.id, universityId: university.id } } }) : null;
  res.json({ university: req.user.role === 'STUDENT' ? (await publishedUniversities(prisma, [university]))[0] : university, favorite: Boolean(favorite) });
}));
app.post('/api/student/favorites/:universityId', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  const universityId = idSchema.parse(req.params.universityId);
  const existing = await prisma.favorite.findUnique({ where: { userId_universityId: { userId: req.user.id, universityId } } });
  if (existing) { await prisma.favorite.delete({ where: { id: existing.id } }); return res.json({ favorite: false, message: 'Removed from favorites.' }); }
  const university = await prisma.university.findFirst({ where: { id: universityId, status: 'ACTIVE', universityCode: { in: allowedUniversities } } });
  if (!university) return res.status(404).json({ message: 'University not found.' });
  if (!(await publishedUniversities(prisma,[university]))[0].programmeCount) return res.status(409).json({message:'This university has no complete programme information available for new favorites yet. Existing favorites are preserved.'});
  await prisma.favorite.create({ data: { userId: req.user.id, universityId } });
  res.status(201).json({ favorite: true, message: 'Added to favorites.' });
}));
app.delete('/api/student/favorites/:universityId', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  await prisma.favorite.deleteMany({where:{userId:req.user.id,universityId:idSchema.parse(req.params.universityId)}});
  res.json({favorite:false});
}));
app.get('/api/student/favorites', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
  const favorites = await prisma.favorite.findMany({ where: { userId: req.user.id }, include: { university: true }, orderBy: { createdAt: 'desc' } });
  const universities = await publishedUniversities(prisma, favorites.map(f=>f.university));
  res.json({ favorites: favorites.map(f=>({...f,university:universities.find(u=>u.id===f.universityId)})) });
}));

const adminModels = {
  students: { model: 'user', where: { role: 'STUDENT' }, include: { studentProfile: true }, fields: ['name', 'email', 'phone', 'status'] },
  'subject-packages': { model: 'subjectPackage', fields: ['packageId', 'name', 'description', 'formLevel', 'subjects', 'status'] },
  pathways: { model: 'educationPathway', fields: ['pathwayId', 'name', 'type', 'description', 'status'] },
  programmes: { model: 'degreeProgramme', include: { university: true, pathway: true }, fields: ['programmeCode', 'name', 'fieldOfStudy', 'level', 'duration', 'careers', 'status', 'universityId', 'pathwayId'] },
  universities: { model: 'university', include: { programmes: true }, fields: ['universityCode', 'name', 'state', 'location', 'type', 'website', 'established', 'about', 'entryRequirements', 'careerOpportunities', 'image', 'status'] }
};
function adminRepo(resource) { const config = adminModels[resource]; if (!config) throw Object.assign(new Error('Unknown administration resource.'), { status: 404 }); return { config, db: prisma[config.model] }; }
app.get('/api/admin/dashboard', authenticate, allow('ADMIN'), asyncRoute(async (_req, res) => {
  const [totalStudents, activeStudents, inactiveStudents, newRegistrations, academicRecords, assessments, recommendationCount, universityCount, latest] = await Promise.all([prisma.user.count({ where: { role: 'STUDENT' } }), prisma.user.count({ where: { role: 'STUDENT', status: 'ACTIVE' } }), prisma.user.count({ where: { role: 'STUDENT', status: 'INACTIVE' } }), prisma.user.count({ where: { role: 'STUDENT', createdAt: { gte: new Date(Date.now() - 30 * 86400000) } } }), prisma.academicResult.count(), prisma.assessmentAttempt.count({ where: completedAssessmentWhere() }), prisma.recommendation.count(), prisma.university.count(), prisma.user.findMany({ where: { role: 'STUDENT' }, take: 5, orderBy: { createdAt: 'desc' }, include: { studentProfile: true } })]);
  const registrations = await prisma.user.findMany({ where: { role: 'STUDENT', createdAt: { gte: new Date(Date.now() - 7 * 86400000) } }, select: { createdAt: true, status: true } });
  const dayKey = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(date);
  const trends = Array.from({ length: 7 }, (_, i) => { const date = dayKey(new Date(Date.now() - (6 - i) * 86400000)); const rows = registrations.filter((r) => dayKey(r.createdAt) === date); return { date, students: rows.length, active: rows.filter((r) => r.status === 'ACTIVE').length }; });
  const referenceCounts = {};
  for (const resource of ['subject-packages', 'pathways', 'programmes', 'universities']) { const { db } = adminRepo(resource); referenceCounts[resource] = { total: await db.count(), active: await db.count({ where: { status: 'ACTIVE' } }) }; }
  // Count stored journeys, not legacy recommendation-only records.
  const recentChanges={take:3,orderBy:[{updatedAt:'desc'},{id:'desc'}],select:{updatedAt:true}};
  const [roadmapCount,results,programmes]=await Promise.all([
    prisma.recommendation.count({where:{user:{role:'STUDENT'},OR:
      ['unifiedRoadmap','courseRoadmap','roadmapSnapshot'].map(key=>({decisionTrace:{path:'$.'+key,not:Prisma.AnyNull}}))}}),
    prisma.academicResult.findMany(recentChanges),
    prisma.degreeProgramme.findMany(recentChanges)
  ]);
  const recentEvents=[
    ...latest.map(r=>({kind:'registration',time:r.createdAt})),
    ...results.map(r=>({kind:'academic',time:r.updatedAt})),
    ...programmes.map(r=>({kind:'programme',time:r.updatedAt}))
  ].sort((a,b)=>b.time-a.time).slice(0,3);
  res.json({ recentEvents, referenceCounts, metrics: { roadmapCount, totalStudents, activeStudents, inactiveStudents, newRegistrations, academicRecords, assessments, recommendationCount, universityCount }, trends, activities: latest.map((item) => ({ activity: 'New student registered', user: item.name, time: item.createdAt, details: item.studentProfile?.formClass || 'Form 3 Student' })) });
}));
app.get('/api/admin/:resource', authenticate, allow('ADMIN'), asyncRoute(async (req, res, next) => {
  if (!adminModels[req.params.resource]) return next();
  const { config, db } = adminRepo(req.params.resource); const currentPage = page(req.query.page); const size = take(req.query.limit); const search = String(req.query.search || '').trim();
  if (req.params.resource === 'students' && req.query.directory === 'true') {
    const complete = completedAssessmentWhere();
    const draft = { questionnaireVersion: complete.questionnaireVersion, completedAt: null, activeUserId: { not: null } };
    const where = { role: 'STUDENT' };
    if (search) where.OR = [{name:{contains:search}}, {email:{contains:search}}];
    if (['ACTIVE','INACTIVE'].includes(req.query.status)) where.status = req.query.status;
    if (req.query.assessment === 'completed') where.assessmentAttempts = {some:complete};
    if (req.query.assessment === 'draft') where.assessmentAttempts = {none:complete,some:draft};
    if (req.query.assessment === 'none') where.assessmentAttempts = {none:{OR:[complete,draft]}};
    const orderBy = req.query.sort === 'name' ? {name:'asc'} : {createdAt:req.query.sort === 'oldest' ? 'asc' : 'desc'};
    const [total,rows] = await Promise.all([db.count({where}),db.findMany({
      where, orderBy:[orderBy,{id:'desc'}], skip:(currentPage-1)*size, take:size,
      select:{id:true,name:true,email:true,phone:true,status:true,createdAt:true,
        studentProfile:{select:{studentId:true,formClass:true}},
        _count:{select:{academicResults:true,assessmentAttempts:{where:complete}}},
        assessmentAttempts:{where:draft,select:{id:true},take:1}}
    })]);
    return res.json({
      data:rows.map(({_count,assessmentAttempts,...student})=>({...student,
        subjectCount:_count.academicResults,
        assessment:_count.assessmentAttempts?'completed':assessmentAttempts.length?'draft':'none'})),
      pagination:{page:currentPage,limit:size,total,pages:Math.max(1,Math.ceil(total/size))}
    });
  }
  if(req.params.resource==='programmes'){
    if(req.query.directory==='true'){
      // Keep the register small. Full facts and evidence are fetched by offering ID.
      const rows=await db.findMany({orderBy:{id:'asc'},include:{
        university:{select:{universityCode:true}},provider:{select:{code:true}},pathway:{select:{name:true}},
        offerings:{orderBy:{id:'asc'},select:{id:true,identityKey:true,programmeId:true,campus:true,studyMode:true,
          academicSession:true,intake:true,verificationStatus:true,source:{select:{contentHash:true}}}}
      }});
      const {data}=adminProgrammeRows(rows,{limit:rows.length});
      return res.json({data:data.map(({catalogueMetadata,offerings,...p})=>({...p,offerings:offerings.map(o=>{
        const record={...o,programme:{...p,catalogueMetadata}};
        const facts=storedFacts(record);
        return {id:o.id,academicSession:o.academicSession,verificationStatus:o.verificationStatus,
          campus:campusReference(record)?.value??(facts.campus?facts.campus.value:o.campus),
          studyMode:facts.studyMode?facts.studyMode.value:o.studyMode,
          duration:facts.duration?facts.duration.value:p.duration,intake:facts.intake?facts.intake.value:o.intake};
      })}))});
    }
    const all=await db.findMany({include:config.include,orderBy:[{updatedAt:'desc'},{id:'desc'}]});
    const result=adminProgrammeRows(all,{search,status:req.query.status?String(req.query.status).toUpperCase():'',page:currentPage,limit:size});
    return res.json({...result,statistics:[all.length,all.filter(p=>p.status==='ACTIVE').length,all.filter(p=>p.status==='INACTIVE').length,new Set(all.map(p=>p.universityId).filter(Boolean)).size],pagination:{page:currentPage,limit:size,total:result.total,pages:Math.max(1,Math.ceil(result.total/size))}});
  }
  const where = { ...(config.where || {}), ...(req.query.status ? { status: String(req.query.status).toUpperCase() } : {}), ...(search ? { OR: config.fields.slice(0, 4).filter((field) => !['subjects', 'careers'].includes(field)).map((field) => ({ [field]: { contains: search } })) } : {}) };
  const orderBy = ['subjectPackage','educationPathway'].includes(config.model) ? [{updatedAt:'desc'},{id:'desc'}] : {updatedAt:'desc'};
  const [total, data] = await Promise.all([db.count({ where }), db.findMany({ where, include: config.include, orderBy, skip: (currentPage - 1) * size, take: size })]);
  const all = await db.findMany({ where: config.where || {}, include: config.include });
  const extra = req.params.resource === 'students' ? all.filter((r) => r.createdAt >= new Date(Date.now() - 30 * 86400000)).length
    : req.params.resource === 'subject-packages' ? new Set(all.flatMap((r) => Array.isArray(r.subjects) ? r.subjects : [])).size
    : req.params.resource === 'programmes' ? new Set(all.map((r) => r.universityId).filter(Boolean)).size
    : req.params.resource === 'pathways' ? await prisma.degreeProgramme.count({ where: { pathwayId: { not: null } } }) : await prisma.degreeProgramme.count();
  res.json({ data: config.model === 'user' ? data.map(row => safeUser(row)) : data, statistics: [all.length, all.filter((r) => r.status === 'ACTIVE').length, all.filter((r) => r.status === 'INACTIVE').length, extra], pagination: { page: currentPage, limit: size, total, pages: Math.max(1, Math.ceil(total / size)) } });
}));
app.post('/api/admin/:resource', authenticate, allow('ADMIN'), asyncRoute(async (req, res, next) => {
  if (!adminModels[req.params.resource]) return next();
  const { config, db } = adminRepo(req.params.resource);
  const data = adminSchemas[req.params.resource].parse(req.body);
  if (config.model === 'user') {
    if (!data.password) return res.status(422).json({ message: 'A password of at least eight characters is required for the new student.' });
    data.password = await bcrypt.hash(data.password, 12);
    const record = await db.create({ data: { ...data, role: 'STUDENT', studentProfile: { create: { studentId: 'STU' + randomUUID().replaceAll('-', '').slice(0,24) } } }, include: config.include });
    return res.status(201).json({ data: safeUser(record) });
  }
  const record = await db.create({ data, include: config.include }); res.status(201).json({ data: record });
}));
app.put('/api/admin/:resource/:id', authenticate, allow('ADMIN'), limits.adminReset, asyncRoute(async (req, res, next) => {
  if (!adminModels[req.params.resource]) return next();
  const { config, db } = adminRepo(req.params.resource);
  const id = idSchema.parse(req.params.id);
  const existing = await db.findFirst({ where: { id, ...(config.where || {}) } });
  if (!existing) return res.status(404).json({ message: 'Record not found.' });
  if (config.model === 'degreeProgramme' && (existing.catalogueKey || await prisma.programmeOffering.count({where:{programmeId:id}}))) return res.status(409).json({ message: 'Use Verified Programme Catalogue to review this sourced record; legacy editing/deletion is blocked.' });
  const data = adminUpdateSchemas[req.params.resource].parse(req.body);
  const changingEmail = config.model === 'user' && data.email && data.email !== existing.email;
  if (changingEmail && !await reauthenticate(req, passwordInput.optional().parse(req.body.currentPassword))) return emailFailure(res);
  if(config.model==='university' && data.universityCode && data.universityCode!==existing.universityCode)
    return res.status(409).json({message:'The university code is a permanent reference.'});
  if (config.model==='educationPathway' && data.pathwayId && data.pathwayId!==existing.pathwayId) {
    return res.status(409).json({message:'The pathway code is a permanent reference.'});
  }
  if (config.model === 'subjectPackage' && data.packageId && data.packageId !== existing.packageId &&
      Object.hasOwn(PACKAGE_FIELDS,existing.packageId)) {
    return res.status(409).json({message:'The roadmap package code cannot be changed.'});
  }
  if(config.model==='degreeProgramme'&&data.programmeCode&&data.programmeCode!==existing.programmeCode)return res.status(409).json({message:'The internal catalogue identifier cannot be changed.'});
  if (data.password) data.password = await bcrypt.hash(data.password, 12);
  const isStudent = config.model === 'user';
  if (isStudent && (changingEmail || data.password || (data.status === 'INACTIVE' && existing.status !== 'INACTIVE'))) {
    // One increment per successful mutation, even when more than one field changes.
    data.sessionVersion = {increment:1};
  }
  const record = await db.update({
    where: {id, ...(isStudent && {role:'STUDENT',email:existing.email,status:existing.status,sessionVersion:existing.sessionVersion})},
    data, include:config.include
  });
  res.json({ data: config.model === 'user' ? safeUser(record) : record });
}));
app.delete('/api/admin/:resource/:id', authenticate, allow('ADMIN'), asyncRoute(async (req, res, next) => {
  if (!adminModels[req.params.resource]) return next();
  const { config, db } = adminRepo(req.params.resource);
  const id = idSchema.parse(req.params.id);
  if (config.model === 'user') {
    // MySQL FK inserts take a shared parent lock. Lock the student first so
    // a concurrent child insert either commits before our checks or cannot
    // complete after deletion. Read committed sees any writer we waited for.
    const status = await prisma.$transaction(async tx => {
      const locked = await tx.$queryRaw`SELECT id FROM \`User\` WHERE id = ${id} AND role = 'STUDENT' FOR UPDATE`;
      if (!locked.length) return 404;
      for (const model of ['academicResultSnapshot','academicResult','careerAnswer','recommendation','favorite','studentBookmark']) {
        if (await tx[model].findFirst({where:{userId:id},select:{id:true}})) return 409;
      }
      if (await latestAssessmentProgress(tx, id)) return 409;
      await tx.user.delete({where:{id}});
      return 204;
    }, {isolationLevel:'ReadCommitted'}).catch(error => {
      if (error.code === 'P2034') return 409;
      throw error;
    });
    if (status === 404) return res.status(404).json({message:'Record not found.'});
    if (status === 409) return res.status(409).json({message:'This student has saved records. Set the account to INACTIVE to preserve their data.'});
    return res.status(204).end();
  }
  const existing = await db.findFirst({ where: { id, ...(config.where || {}) } });
  if (!existing) return res.status(404).json({ message: 'Record not found.' });
  if (config.model === 'degreeProgramme') {
    // An offering may itself be bookmarked or cited by an immutable roadmap.
    const status=await prisma.$transaction(async tx=>{
      const [row]=await tx.$queryRaw`SELECT catalogueKey, programmeCode FROM DegreeProgramme WHERE id = ${id} FOR UPDATE`;
      if(!row)return 404;
      if(row.catalogueKey || await tx.programmeOffering.count({where:{programmeId:id}}) ||
         await tx.studentBookmark.count({where:{programmeId:id}}) ||
         await tx.recommendation.count({where:{programmeId:id}}))return 409;
      const code=row.programmeCode.replace(/[!%_]/g,'!$&');
      const history=await tx.$queryRaw`SELECT id FROM Recommendation WHERE
        JSON_CONTAINS(JSON_EXTRACT(decisionTrace,'$**.programmeId','$**.programme.id'),${String(id)})
        OR JSON_SEARCH(decisionTrace,'one',${code},'!','$**.programmeCode') IS NOT NULL LIMIT 1`;
      if(history.length)return 409;
      await tx.degreeProgramme.delete({where:{id}});
      return 204;
    },{isolationLevel:'ReadCommitted'});
    if(status===409)return res.status(status).json({message:'Programme has catalogue, offering or saved references. Deletion blocked.'});
    if(status===404)return res.status(status).json({message:'Record not found.'});
    return res.status(204).end();
  }
  if (config.model === 'subjectPackage') {
    // Roadmaps also store mapped package codes in JSON without an FK.
    // Keep these definitions and lock the parent before checking direct references.
    const status = await prisma.$transaction(async tx => {
      const [row] = await tx.$queryRaw`SELECT packageId FROM SubjectPackage WHERE id = ${id} FOR UPDATE`;
      if (!row) return 404;
      if (Object.hasOwn(PACKAGE_FIELDS,row.packageId) ||
          await tx.recommendation.count({where:{subjectPackageId:id}})) return 409;
      await tx.subjectPackage.delete({where:{id}});
      return 204;
    },{isolationLevel:'ReadCommitted'});
    if (status===409) return res.status(status).json({message:'Package used by roadmap mappings or recommendations. Set it to INACTIVE instead.'});
    if (status===404) return res.status(status).json({message:'Record not found.'});
    return res.status(status).end();
  }
  if (config.model==='educationPathway') {
    // Lock before checking references: programme and recommendation FKs use SET NULL.
    const status=await prisma.$transaction(async tx=>{
      const [row]=await tx.$queryRaw`SELECT pathwayId FROM EducationPathway WHERE id = ${id} FOR UPDATE`;
      if (!row) return 404;
      // The original pathway codes also identify routes outside relational FKs.
      if (/^PW00[1-6]$/i.test(row.pathwayId) ||
          await tx.degreeProgramme.count({where:{pathwayId:id}}) ||
          await tx.studentBookmark.count({where:{pathwayId:id}}) ||
          await tx.recommendation.count({where:{pathwayId:id}})) return 409;
      const code=row.pathwayId.replace(/[!%_]/g,'!$&');
      const historical=await tx.$queryRaw`SELECT id FROM Recommendation
        WHERE JSON_SEARCH(decisionTrace,'one',${code},'!','$**.pathwayId','$**.pathwayCode','$**.preferredPathway') IS NOT NULL LIMIT 1`;
      if (historical.length) return 409;
      await tx.educationPathway.delete({where:{id}});
      return 204;
    },{isolationLevel:'ReadCommitted'});
    if (status===409) return res.status(status).json({message:'Protected or linked pathway. Set it to INACTIVE instead.'});
    if (status===404) return res.status(status).json({message:'Record not found.'});
    return res.status(status).end();
  }
  if(config.model==='university'){
    const status=await prisma.$transaction(async tx=>{
      const [row]=await tx.$queryRaw`SELECT universityCode, JSON_LENGTH(entryRequirements) AS conditionsCount FROM University WHERE id = ${id} FOR UPDATE`;
      if(!row)return 404;
      // Offerings and their admission evidence belong to programmes. Some use a provider code.
      if(row.conditionsCount || await tx.degreeProgramme.count({where:{OR:[{universityId:id},{provider:{code:row.universityCode}}]}}) ||
         await tx.favorite.count({where:{universityId:id}}))return 409;
      const code=row.universityCode.replace(/[!%_]/g,'!$&');
      const history=await tx.$queryRaw`SELECT id FROM Recommendation WHERE
        JSON_SEARCH(decisionTrace,'one',${code},'!') IS NOT NULL OR
        JSON_CONTAINS(JSON_EXTRACT(decisionTrace,'$**.universityId'),${String(id)}) LIMIT 1`;
      if(history.length)return 409;
      await tx.university.delete({where:{id}});
      return 204;
    },{isolationLevel:'ReadCommitted'});
    if(status===409)return res.status(status).json({message:'This record is in use. Set it to INACTIVE to preserve existing relationships.'});
    if(status===404)return res.status(status).json({message:'Record not found.'});
    return res.status(status).end();
  }
  await db.delete({ where: { id } }); res.status(204).end();
}));

registerReportRoutes(app,prisma,authenticate,allow,asyncRoute);
registerReminders(app,prisma,authenticate,allow,asyncRoute,syncReminders);

app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
if (production||localAI) productionFrontend(app);
app.use((err, _req, res, _next) => {
  if (res.headersSent) return res.end();
  if (err instanceof z.ZodError) {
    const issues = err.issues.slice(0,20).map(issue => ({
      ...issue, message: issue.code === 'unrecognized_keys' ? 'Unexpected fields.' : issue.message.slice(0,300)
    }));
    return res.status(422).json({
      message: issues.map(issue => (issue.path.join('.') || 'Input') + ': ' + issue.message).join(' '),
      errors: z.flattenError(new z.ZodError(issues))
    });
  }
  const codes = { P2002: [409, 'This email or reference code is already in use.'], P2003: [422, 'The linked record does not exist or is still in use.'], P2025: [404, 'Record not found.'], P1001: [503, 'Database unavailable. Check that MySQL is running.'], P1002: [503, 'Database connection timed out.'] };
  if (['P1017','P2023','P2024','P2028'].includes(err.code)) {
    console.error('Database operation unavailable:',err.code);
    return res.status(503).json({message:'Service temporarily unavailable.'});
  }
  if (Object.hasOwn(codes,err.code)) {
    const [status,message] = codes[err.code];
    return res.status(status).json({message: production && status >= 500 ? 'Service temporarily unavailable.' : message});
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status <= 599 ? err.status : 500;
  // Never log request bodies, Prisma queries, credentials, or tokens.
  if (status >= 500) console.error('API error:', err.code || err.name || 'Error');
  res.status(status).json({ message: status >= 500 ? 'An unexpected server error occurred. Please try again.' :
    status === 413 ? 'Request is too large.' : 'Invalid request.' });
});
return app;
}
export function startApi(host) {
  const prisma = new PrismaClient();
  const app = createApp(prisma);
  const server = app.listen(Number(process.env.PORT || 4000), host || '127.0.0.1', () => console.log('EduPath API listening on port ' + (process.env.PORT || 4000)));
  server.once('close',startReminderWorker(prisma));
  const prune = () => pruneRevocations(prisma).catch(() => console.error('Session cleanup unavailable.'));
  const cleanup = setInterval(prune, 3600000);
  cleanup.unref();
  server.once('close', () => clearInterval(cleanup));
  const close = () => server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
  process.once('SIGTERM', close); process.once('SIGINT', close);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startApi();
}
