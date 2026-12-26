import {readCoverage} from './coverageReview.js';
import { z } from 'zod';
import { idSchema } from './validation.js';
import { CATEGORIES, LEVELS, PROVIDERS, officialUrl, previewImport, applyImport, offeringInclude, requirementSchema, hash } from './catalogue.js';
import { registerRequirementRoutes } from './requirementRoutes.js';
import { registerCourseRoutes } from './courseDetails.js';
import { registerApprovalRoutes, approvalState, approvalValidation } from './catalogueApproval.js';
import { referenceProgrammeWhere, hiddenStates, isReferenceVisible } from './catalogueVisibility.js';
import { registerReferenceAdmin } from './referenceAdmin.js';
import {discoverable} from './recommendationEvidence.js';
import {programmeFields,ACTIVE_STUDENT_FIELDS,studentProgrammeAllowed,programmeSubfield} from '../shared/studentScope.js';
import {programmeCompleteness,studentVisibleOffering,displayRequirements} from '../shared/catalogueCompleteness.js';
const error = (message, status = 422) => Object.assign(new Error(message), { status });
const verification = z.enum(['VERIFIED', 'PENDING_VERIFICATION', 'INACTIVE', 'UNKNOWN']);
export function registerCatalogueRoutes(app, db, authenticate, allow, asyncRoute) {
  registerReferenceAdmin(app,db,authenticate,allow,asyncRoute);
  registerApprovalRoutes(app, db, authenticate, allow, asyncRoute);
  registerRequirementRoutes(app, db, authenticate, allow, asyncRoute);
  registerCourseRoutes(app, db, authenticate, allow, asyncRoute);
  const admin = [authenticate, allow('ADMIN')];
  app.get('/api/admin/catalogue/coverage',...admin,asyncRoute(async (_req,res)=>{
    res.set('Cache-Control','private, no-store');
    res.json(await readCoverage(db));
  }));
  async function list(req, res, student = false) {
    const q = z.object({ search: z.string().trim().max(200).default(''), provider: z.enum(Object.keys(PROVIDERS)).optional(),
      level: z.enum(LEVELS).optional(), category: z.enum(student?ACTIVE_STUDENT_FIELDS:CATEGORIES).optional(), faculty: z.string().max(200).optional(),
      visibility:z.enum(['VISIBLE','INCOMPLETE','HIDDEN','ARCHIVED']).optional(), status: verification.optional(), approval: z.enum(['APPROVED','PENDING_REVIEW','INCOMPLETE']).optional(), page: z.coerce.number().int().min(1).max(10000).default(1) }).parse(req.query);
    const where = { ...(student ? { verificationStatus: {notIn:hiddenStates} } : q.status ? { verificationStatus: q.status } : {}),
      programme: { ...(student ? { status:'ACTIVE', verificationStatus:{notIn:hiddenStates}, AND:[{OR:referenceProgrammeWhere.OR}] } : {}),
        ...(q.provider ? { provider: { code: q.provider } } : {}), ...(q.level ? { level: q.level } : {}),
        ...(q.faculty ? { faculty: q.faculty } : {}), ...(!student&&q.category ? { categories: { array_contains: q.category } } : {}),
        ...(q.search ? { OR: [{ name: { contains: q.search } }, { officialCode: { contains: q.search } }, { nameEn: { contains: q.search } }] } : {}) } };
    const [all, providers, groups, faculties] = await Promise.all([
      db.programmeOffering.findMany({ where, include: offeringInclude, orderBy: { id: 'asc' } }),
      db.educationProvider.findMany({ orderBy: { code: 'asc' } }),
      db.degreeProgramme.groupBy({ by: ['providerId', 'level', 'verificationStatus'], _count: { _all: true }, where: { catalogueKey: { not: null } } }),
      db.degreeProgramme.findMany({ where: { catalogueKey: { not: null }, faculty: { not: null } }, distinct: ['faculty'], select: { faculty: true } })
    ]);
    const rows=all.map(o=>({...o,scopeField:programmeSubfield(o.programme),completeness:programmeCompleteness(o),nextSteps:(o.nextSteps||[]).filter(r=>!student||studentVisibleOffering(r.toOffering)&&studentProgrammeAllowed(r.toOffering?.programme)),approvalStatus:approvalState(o),approvalValidation:approvalValidation(o)})).filter(o=>(!student||discoverable(o)&&studentProgrammeAllowed(o.programme)&&(!q.category||programmeFields(o.programme).includes(q.category)))&&
      (!q.visibility||o.completeness.visibility===q.visibility)&&
      (student||!q.approval||(q.approval==='INCOMPLETE'?o.approvalValidation.missing.length>0:o.approvalStatus===q.approval)));
    const total=rows.length,offerings=rows.slice((q.page-1)*30,q.page*30).map(o=>student?{...o,requirements:displayRequirements(o)}:o);
    res.json({ offerings, total, page: q.page, pages: Math.ceil(total / 30), providers, counts: groups, faculties: faculties.map(r => r.faculty),
      notice: 'Programme existence is separate from offering-session verification. Application status is UNKNOWN unless independently confirmed. Form 3 is future planning only.' });
  }
  app.get('/api/catalogue', authenticate, asyncRoute((req,res) => list(req,res,true)));
  app.get('/api/admin/catalogue/offerings', ...admin, asyncRoute((req,res) => list(req,res)));
  app.post('/api/admin/catalogue/preview', ...admin, asyncRoute(async (req,res) => {
    const p = await previewImport(db, req.body); res.json(p);
  }));
  app.post('/api/admin/catalogue/import', ...admin, asyncRoute(async (req,res) => {
    const b = z.object({ manifest: z.unknown().optional(), previewHash: z.string().regex(/^[a-f0-9]{64}$/), confirmInsertOnly: z.literal(true) }).strict().parse(req.body);
    res.status(201).json(await applyImport(db, b.manifest, b.previewHash, 'admin:' + req.user.id));
  }));
  app.get('/api/admin/catalogue/logs', ...admin, asyncRoute(async (req,res) => res.json({ logs: await db.programmeImportLog.findMany({ take: 30, orderBy: { id: 'desc' }, select: { id:true, actor:true, mode:true, createdAt:true, manifestHash:true } }) })));
  app.put('/api/admin/catalogue/offerings/:id', ...admin, asyncRoute(async (req,res) => {
    const b = z.object({ updatedAt: z.string().datetime(), confirm: z.literal(true), categories: z.array(z.enum(CATEGORIES)).max(6),
      categoryEvidence: z.string().trim().min(10).max(2000), fieldOfStudy: z.string().trim().min(1).max(100),
      nameBm: z.string().trim().min(1).max(300).nullable().optional(), nameEn: z.string().trim().min(1).max(300).nullable().optional(),
      faculty: z.string().trim().min(1).max(200).nullable().optional(), duration: z.string().trim().min(1).max(100).nullable().optional(),
      verificationStatus: verification, academicSession: z.string().trim().min(1).max(80).nullable(),
      evidence: z.string().trim().min(10).max(20000) }).strict().parse(req.body);
    await db.$transaction(async tx => {
      const old = await tx.programmeOffering.findUnique({ where: { id: idSchema.parse(req.params.id) }, include: { programme: true, source: true } });
      if (!old) throw error('Offering not found.',404);
      if (b.academicSession !== old.academicSession) throw error('A new academic session is a separate offering. Use import preview to add it without overwriting the old session.',409);
      const nameBm = b.nameBm === undefined ? old.programme.nameBm : b.nameBm;
      const nameEn = b.nameEn === undefined ? old.programme.nameEn : b.nameEn;
      if (!nameBm && !nameEn) throw error('At least one official name is required.');
      if (b.verificationStatus === 'VERIFIED' && !b.academicSession) throw error('Verified offering requires a session supported by its official source.');
      const changed = await tx.programmeOffering.updateMany({ where: { id: old.id, updatedAt: new Date(b.updatedAt) },
        data: { academicSession: b.academicSession, verificationStatus: b.verificationStatus, verifiedAt: b.verificationStatus === 'VERIFIED' ? new Date() : null,
          contentHash: hash([old.contentHash, b]) } });
      if (!changed.count) throw error('This record changed. Reload before editing.',409);
      await tx.degreeProgramme.update({ where: { id: old.programmeId }, data: { nameBm, nameEn, name: nameBm || nameEn, faculty: b.faculty, duration: b.duration, categories: b.categories, fieldOfStudy: b.fieldOfStudy,
        catalogueMetadata: { ...old.programme.catalogueMetadata, categoryEvidence: b.categoryEvidence } } });
      await tx.programmeImportLog.create({ data: { actor:'admin:'+req.user.id, mode:'REVIEW', manifestHash:hash(b), summary:{ offeringId:old.id, before:JSON.parse(JSON.stringify(old)), after:b } } });
    });
    res.json({ message:'Review saved. Existing recommendation snapshots were not changed.' });
  }));
  app.post('/api/admin/catalogue/progression', ...admin, asyncRoute(async (req,res) => {
    const b = z.object({ fromOfferingId: idSchema, toOfferingId: idSchema, sourceUrl: z.string().refine(officialUrl),
      academicSession: z.string().min(1).max(80), conditions: z.object({ officialText:z.string().min(10).max(20000) }).strict(), confirm:z.literal(true) }).strict().parse(req.body);
    if (b.fromOfferingId === b.toOfferingId) throw error('A programme cannot progress to itself.');
    await db.$transaction(async tx => {
      const rows = await tx.programmeOffering.findMany({ where:{ id:{in:[b.fromOfferingId,b.toOfferingId]}, verificationStatus:'VERIFIED' },include:{programme:true,requirements:true} });
      const from = rows.find(r=>r.id===b.fromOfferingId), to = rows.find(r=>r.id===b.toOfferingId);
      const degreeProgression=from&&to&&to.programme.level==='BACHELOR_DEGREE'&&['FOUNDATION','DIPLOMA','MATRICULATION','STPM'].includes(from.programme.level);
      const diplomaProgression=from&&to&&to.programme.level==='DIPLOMA'&&['CERTIFICATE','PRE_DIPLOMA'].includes(from.programme.level);
      if(!degreeProgression&&!diplomaProgression)throw error('Select verified pre-university/diploma to degree, or certificate/pre-diploma to diploma offerings.');
      const route=diplomaProgression?'OTHER':from.programme.level;
      if (to.academicSession !== b.academicSession || !to.requirements.some(r=>r.qualificationRoute===route && r.verificationStatus==='VERIFIED' && r.scope==='PROGRAMME_SPECIFIC')) throw error('A matching verified destination prerequisite is required before adding this progression.');
      if(diplomaProgression&&(!from.programme.officialCode||!b.conditions.officialText.includes(from.programme.officialCode)))throw error('The progression evidence must identify the exact certificate/pre-diploma code; a generic OTHER route is insufficient.');
      const {confirm,...data}=b;
      await tx.pathwayProgrammeRelation.create({ data:{...data,verifiedAt:new Date(),verificationStatus:'VERIFIED'} });
      await tx.programmeImportLog.create({data:{actor:'admin:'+req.user.id,mode:'PROGRESSION',manifestHash:hash(b),summary:data}});
    });
    res.status(201).json({message:'Verified progression saved.'});
  }));
}
