import { createHash } from 'node:crypto';
import { z } from 'zod';
import { idSchema } from './validation.js';
import { GRADES, cleanSubjectName, subjectNameKey } from '../shared/academics.js';
import { latestRecommendation } from './recommendationQueries.js';
import { canonicalAcademicItems, createAcademicSnapshotIfChanged, validateSnapshotItems } from './academicResultSnapshots.js';

// Selectable labels, not student results. Missing references are created only
// when a student explicitly adds that subject; no startup seed is required.
export const COMMON_SUBJECTS = [
  ['BM', 'Bahasa Melayu', ['Bahasa Malaysia']], ['BI', 'English', ['Bahasa Inggeris']],
  ['MATH', 'Mathematics', ['Matematik']], ['SCI', 'Science', ['Sains']],
  ['HIST', 'History', ['Sejarah']], ['GEO', 'Geography', ['Geografi']],
  ['DT', 'Design and Technology', ['Reka Bentuk dan Teknologi', 'RBT']],
  ['CS', 'Computer Science', ['Asas Sains Komputer', 'ASK']],
  ['PISLAM', 'Pendidikan Islam', ['Islamic Education']],
  ['MORAL', 'Pendidikan Moral', ['Moral Education']],
  ['PSV', 'Pendidikan Seni Visual', ['Visual Arts']],
  ['PJPK', 'Pendidikan Jasmani dan Pendidikan Kesihatan', ['Physical and Health Education']],
  ['BC', 'Bahasa Cina', ['Chinese Language']], ['BT', 'Bahasa Tamil', ['Tamil Language']],
  ['BA', 'Bahasa Arab', ['Arabic Language']], ['MUZ', 'Pendidikan Muzik', ['Music']]
].map(([code, name, aliases]) => ({ code, name, aliases }));
const customCategory = 'Student custom';
const gradeSchema = z.enum(GRADES);
const subjectName = z.string().transform(cleanSubjectName).pipe(z.string().min(1).max(100).refine((v) => !/[\p{Cc}\p{Cf}]/u.test(v), 'Use a printable subject name.'));
const fail = (status, message) => Object.assign(new Error(message), { status });
const subjectMatch = (name) => COMMON_SUBJECTS.find((s) => [s.name, ...s.aliases, s.code].some((n) => subjectNameKey(n) === subjectNameKey(name)));
async function serializableMutation(prisma, operation, retries = 3) {
  for (let attempt = 0; ; attempt++) {
    try { return await prisma.$transaction(operation, { isolationLevel: 'Serializable' }); }
    catch (error) {
      if (error.code !== 'P2034' || attempt >= retries) throw error;
    }
  }
}

export function academicFreshness(recommendation, results) {
  if (!recommendation) return { recommendationNeedsRegeneration: false, academicWarning: null };
  const previous = recommendation.decisionTrace?.inputSnapshot?.academicResults;
  if (!Array.isArray(previous)) return { recommendationNeedsRegeneration: true, academicWarning: 'This recommendation has no academic input snapshot. Regenerate it using your currently saved subjects and grades.' };
  // Course-anchored immutable snapshots use subjectCode; legacy snapshots use code/subject.code.
  const signature = (rows) => JSON.stringify(rows.map((r) => [r.subject?.code || r.code || r.subjectCode, r.grade]).sort(([a], [b]) => String(a).localeCompare(String(b))));
  const changed = signature(previous) !== signature(results);
  return { recommendationNeedsRegeneration: changed, academicWarning: changed ? 'Your saved subjects or grades have changed. Regenerate your recommendation to use the latest results. Your previous recommendation history is preserved.' : null };
}

export function registerAcademicRoutes(app, prisma, authenticate, allow, asyncRoute, activity) {
  const guards = [authenticate, allow('STUDENT')];
  async function view(userId) {
    const [catalogue, rows, recommendation] = await Promise.all([
      prisma.subject.findMany({ where: { OR: [{ category: null }, { category: { not: customCategory } }] }, orderBy: { name: 'asc' } }),
      prisma.academicResult.findMany({ where: { userId }, include: { subject: true }, orderBy: { subject: { name: 'asc' } } }),
      latestRecommendation(prisma,{where:{userId}})
    ]);
    const catalog = [...catalogue];
    for (const item of COMMON_SUBJECTS) if (!catalog.some((s) => s.code === item.code || subjectNameKey(s.name) === subjectNameKey(item.name))) catalog.push({ code: item.code, name: item.name });
    catalog.sort((a, b) => a.name.localeCompare(b.name));
    return {
      subjects: rows.map((r) => ({ ...r.subject, resultId: r.id, grade: r.grade, updatedAt: r.updatedAt })),
      catalog, grades: GRADES,
      updatedAt: rows.length ? new Date(Math.max(...rows.map((r) => r.updatedAt.getTime()))) : null,
      ...academicFreshness(recommendation, rows)
    };
  }
  app.get('/api/student/academic-results', ...guards, asyncRoute(async (req, res) => res.json(await view(req.user.id))));
  app.get('/api/student/academic-results/history', ...guards, asyncRoute(async (req, res) => {
    const query=z.object({limit:z.coerce.number().int().min(1).max(100).default(50),cursor:idSchema.optional()}).strict().parse(req.query);
    const rows=await prisma.academicResultSnapshot.findMany({
      where:{userId:req.user.id},orderBy:[{createdAt:'desc'},{id:'desc'}],take:query.limit+1,
      ...(query.cursor?{cursor:{id:query.cursor},skip:1}:{}),
      select:{id:true,userId:true,createdAt:true,formLevel:true,items:true}
    });
    const hasMore=rows.length>query.limit, page=rows.slice(0,query.limit);
    res.json({snapshots:page.map(s=>({id:s.id,createdAt:s.createdAt,formLevel:s.formLevel,items:validateSnapshotItems(s.items)})),
      nextCursor:hasMore?page.at(-1)?.id??null:null});
  }));
  app.get('/api/student/academic-results/history/:id', ...guards, asyncRoute(async (req,res)=>{
    const id=idSchema.parse(req.params.id);
    const s=await prisma.academicResultSnapshot.findFirst({where:{id,userId:req.user.id},select:{id:true,createdAt:true,formLevel:true,items:true}});
    if(!s)throw fail(404,'Academic result snapshot not found.');
    res.json({snapshot:{...s,items:validateSnapshotItems(s.items)}});
  }));
  app.post('/api/student/academic-results', ...guards, asyncRoute(async (req, res) => {
    const data = z.object({ subjectId: idSchema.optional(), name: subjectName.optional(), grade: gradeSchema }).strict()
      .refine((d) => Boolean(d.subjectId) !== Boolean(d.name), 'Select a subject OR enter a custom subject name.').parse(req.body);
    // Retry reference-creation races. The transaction rolls back the new reference
    // too if enrolling fails; an existing reference is never renamed or deleted.
    for (let attempt = 0; ; attempt++) {
      try {
        await prisma.$transaction(async (tx) => {
          let subject;
          if (data.subjectId) subject = await tx.subject.findUnique({ where: { id: data.subjectId } });
          else {
            const common = subjectMatch(data.name);
            const all = await tx.subject.findMany();
            subject = all.find((s) => (common && s.code === common.code) || subjectNameKey(s.name) === subjectNameKey(data.name));
            if (!subject) {
              const name = common?.name || data.name;
              const code = common?.code || 'CUST_' + createHash('sha256').update(subjectNameKey(name)).digest('hex').slice(0, 24);
              subject = await tx.subject.upsert({ where: { code }, update: {}, create: { code, name, category: common ? 'Common' : customCategory } });
            }
          }
          if (!subject) throw fail(422, 'That subject is unavailable. Refresh the subject list and try again.');
          if (await tx.academicResult.findUnique({ where: { userId_subjectId: { userId: req.user.id, subjectId: subject.id } } })) throw fail(409, 'This subject is already in your results. Edit its grade instead.');
          await tx.academicResult.create({ data: { userId: req.user.id, subjectId: subject.id, grade: data.grade } });
          const rows=await tx.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}});
          await createAcademicSnapshotIfChanged(tx,req.user.id,canonicalAcademicItems(rows));
        },{isolationLevel:'Serializable'});
        break;
      } catch (error) {
        if (['P2002', 'P2034'].includes(error.code) && attempt < 2) continue;
        if (error.code === 'P2002') throw fail(409, 'This subject is already recorded. Refresh your results before trying again.');
        throw error;
      }
    }
    await activity?.(req.user.id);
    res.status(201).json({ ...await view(req.user.id), message: 'Subject and grade added successfully.' });
  }));
  app.put('/api/student/academic-results', ...guards, asyncRoute(async (req, res) => {
    const data = z.object({ results: z.array(z.object({ subjectId: idSchema, grade: gradeSchema }).strict()).min(1).max(100) }).strict().parse(req.body);
    if (new Set(data.results.map((r) => r.subjectId)).size !== data.results.length) throw fail(422, 'Each subject can appear only once.');
    await serializableMutation(prisma, async (tx) => {
      const before=await tx.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}});
      const owned = await tx.academicResult.count({ where: { userId: req.user.id, subjectId: { in: data.results.map((r) => r.subjectId) } } });
      if (owned !== data.results.length) throw fail(409, 'A subject is no longer in your results. Reload the page before saving.');
      for (const item of data.results) {
        // Update-only prevents stale forms from silently re-adding deleted rows.
        const updated = await tx.academicResult.updateMany({ where: { userId: req.user.id, subjectId: item.subjectId }, data: { grade: item.grade } });
        if (!updated.count) throw fail(409, 'A subject is no longer in your results. Reload the page before saving.');
      }
      const after=await tx.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}});
      if(JSON.stringify(canonicalAcademicItems(before))!==JSON.stringify(canonicalAcademicItems(after)))
        await createAcademicSnapshotIfChanged(tx,req.user.id,canonicalAcademicItems(after));
    });
    await activity?.(req.user.id);
    res.json({ ...await view(req.user.id), message: 'Academic results saved successfully.' });
  }));
  app.delete('/api/student/academic-results/:subjectId', ...guards, asyncRoute(async (req, res) => {
    await serializableMutation(prisma, async tx=>{
      const removed=await tx.academicResult.deleteMany({where:{userId:req.user.id,subjectId:idSchema.parse(req.params.subjectId)}});
      if(!removed.count)throw fail(404,'Subject not found in your academic results.');
      const rows=await tx.academicResult.findMany({where:{userId:req.user.id},include:{subject:true}});
      await createAcademicSnapshotIfChanged(tx,req.user.id,canonicalAcademicItems(rows));
    });
    await activity?.(req.user.id);
    res.json({ ...await view(req.user.id), message: 'Subject removed from your results. The subject catalogue and other students are unchanged.' });
  }));
}
