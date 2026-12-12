import { z } from 'zod';
import { coursePreviewInput, previewCourseRecommendations } from './courseRecommendation.js';
import { hash, offeringInclude } from './catalogue.js';
import { publicCourse } from './courseDetails.js';
import { roadmapOfferingVisible, progressionEdges } from './roadmapEngine.js';

export const COURSE_ROADMAP_VERSION = 'course-anchored-v1';
const selection = z.object({ request: coursePreviewInput, programmeId: z.number().int().positive(), offeringId: z.number().int().positive(), revision: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
const conflict = () => Object.assign(new Error('Evidence or selection changed. Refresh course options and generate again.'), { status: 409 });
export function courseCareers(destination) {
  const enrichment = destination.programme.catalogueMetadata?.roadmapEnrichment;
  const source = enrichment?.sourceUrl;
  const official = url => { try { const u = new URL(url); return u.protocol === 'https:' && /(^|\.)(utm\.my|uitm\.edu\.my|upsi\.edu\.my|uthm\.edu\.my)$/.test(u.hostname); } catch { return false; } };
  return enrichment?.fields?.includes('careers') && official(source) && Array.isArray(destination.programme.careers) ? destination.programme.careers.filter(c => typeof c === 'string').map(name => ({ name, sourceUrl: source })) : [];
}
export async function generateCourseRoadmap(db, userId, input, saving = false) {
  const data = selection.parse(input);
  const preview = await previewCourseRecommendations(db, userId, data.request);
  const programme = [...preview.courses, ...(preview.browseCourses || [])].find(p => p.programmeId === data.programmeId);
  const offering = programme?.offerings.find(o => o.offeringId === data.offeringId);
  if (!offering || (!saving && preview.revision !== data.revision)) throw conflict();
  const rows = await db.programmeOffering.findMany({ where: { OR: [{ id: offering.offeringId }, { nextSteps: { some: { toOfferingId: offering.offeringId } } }] }, include: offeringInclude, orderBy: { id: 'asc' } });
  const destination = rows.find(o => o.id === offering.offeringId && o.programmeId === programme.programmeId);
  if (!destination) throw conflict();
  const routeOption = o => ({ id: o.id, level: o.programme.level, acceptedRoutes: publicCourse(o).requirements.map(r => r.qualificationRoute) });
  const predecessors = rows.filter(o => o.id !== offering.offeringId && roadmapOfferingVisible(o));
  const datedRows = rows.map(o => ({ ...o, nextSteps: (o.nextSteps || []).filter(e => e.academicSession && e.academicSession === destination.academicSession && (!o.academicSession || o.academicSession === e.academicSession)) }));
  const edges = progressionEdges(predecessors.map(routeOption), [routeOption(destination)], datedRows);
  const pathways = predecessors.filter(o => edges.some(e => e.from === o.id)).map(o => ({ offeringId: o.id, programmeId: o.programmeId, name: o.programme.name, course: publicCourse(o), connection: edges.find(e => e.from === o.id) }));
  const careers = courseCareers(destination);
  const subjects = new Set();
  function collect(rule) { if (!rule) return; if (rule.qualification === 'SPM' && rule.type === 'GRADE' && rule.subject) subjects.add(rule.subject); for (const child of rule.children || []) collect(child); }
  for (const r of [...offering.requirements, ...pathways.flatMap(p => p.course.requirements)]) collect(r.conditions?.rules);
  const snapshot = JSON.parse(JSON.stringify({ version: COURSE_ROADMAP_VERSION, selection: preview.selection, request: data.request, previewRevision: preview.revision,
    programme: { ...programme, offerings: undefined }, offering, academicEvidence: preview.academicEvidence,
    preparationSubjects: [...subjects], pathways, careers, method: preview.method, currentEligible: null,
    ...(preview.ranking ? { experimentalRanking: { ...preview.ranking,
      selectedOfferingHasPrediction: programme.experimental?.recommendedOfferingId === offering.offeringId,
      warning: 'Provisional synthetic model; draft curricular mapping. Not admission eligibility or validated educational suitability.' } } : {}) }));
  snapshot.revision = hash(snapshot);
  if (saving && snapshot.revision !== data.revision) throw conflict();
  return snapshot;
}

export async function saveCourseRoadmap(db, userId, input) {
  const data = selection.parse(input);
  return withCourseSave(db,userId,data.revision,async(tx,previous)=>{
    if (previous) {
      const s = previous.decisionTrace.courseRoadmap;
      if (!s || s.programme.programmeId !== data.programmeId || s.offering.offeringId !== data.offeringId || hash(s.request) !== hash(data.request)) throw conflict();
      return { id: previous.id, snapshot: s, reused: true };
    }
    const snapshot = await generateCourseRoadmap(tx, userId, data, true);
    const saved = await tx.recommendation.create({ data: { userId, programmeId: data.programmeId, matchPercentage: 0,
      academicPerformance: 'Recorded Form 3 grades; no readiness score', interestAreas: [snapshot.selection.field], careers: snapshot.careers.map(c => c.name),
      decisionTrace: { courseSaveKey: snapshot.revision, courseRoadmap: snapshot, catalogueSnapshot: { programme: { name: snapshot.programme.name, university: snapshot.programme.university } },
        inputSnapshot: { academicResults: snapshot.academicEvidence.results }, scoreMeaning: 'No suitability or admission percentage calculated.' } } });
    return { id: saved.id, snapshot, reused: false };
  });
}

export function withCourseSave(db,userId,revision,operation) {
  // Serialize this workflow per owner across processes, not just button clicks.
  // Existing User row provides the lock; no schema or identifier changes.
  return db.$transaction(async tx => {
    const owner = await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
    if (!owner.length) throw Object.assign(new Error('Account unavailable.'), { status: 401 });
    const previous = await tx.recommendation.findFirst({ where: { userId, decisionTrace: { path: '$.courseSaveKey', equals: revision } } });
    return operation(tx,previous);
  }, { isolationLevel: 'Serializable', timeout: 60000 });
}
