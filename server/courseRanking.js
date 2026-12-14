// Isolated opt-in adapter. No DB writes, network calls, or student-grade logging.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { hash } from './catalogue.js';
import { GRADES } from '../shared/academics.js';

export const courseRankingEnabled = (env = process.env) => env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED === 'true' && ['phase4c', 'five-field-v1'].includes(env.COURSE_RECOMMENDATION_MODEL || 'phase4c');
const root = new URL('../machine_learning/course_ranking_v1/', import.meta.url);
export const rankingFingerprint = (course, offering) => hash({ ...course, offerings: [offering] });
const textOrder = (a,b) => String(a.officialCode || '').localeCompare(String(b.officialCode || ''), 'en') || a.name.localeCompare(b.name, 'en') || a.programmeId-b.programmeId;
const labels = ['PREPARATION_FOCUS', 'MIXED_FOUNDATION', 'HIGHER_RECORDED_FOUNDATION'];
let activeModelJobs = 0;
const modelSubjects = ['MATH','SCI','BI','BM','HIST','CS','DT','ADDMATH','GEO','ISL','PJPK','PSV'];

export function invokeCourseModel(items, script = new URL('predict.py', root)) {
  if (activeModelJobs >= 2) return Promise.reject(Error('MODEL_BUSY'));
  activeModelJobs++;
  const python = process.env.COURSE_RECOMMENDATION_PYTHON || fileURLToPath(new URL('../.venv/Scripts/python.exe', root));
  return new Promise((resolve, reject) => {
    const child = spawn(python, [fileURLToPath(script)], { windowsHide: true, stdio: ['pipe','pipe','pipe'] });
    let output = '', settled = false;
    const finish = (err, value) => { if (settled) return; settled=true; activeModelJobs--; clearTimeout(timer); if(err)child.kill(); err ? reject(err) : resolve(value); };
    const timer = setTimeout(() => { child.kill(); finish(Error('MODEL_TIMEOUT')); }, 15000);
    child.on('error', () => finish(Error('MODEL_UNAVAILABLE')));
    child.stdin.on('error', () => finish(Error('MODEL_INPUT_FAILED')));
    child.stderr.resume(); // Never forward raw model errors or grades to logs/API.
    child.stdout.on('data', chunk => { output += chunk; if (output.length > 1000000) { child.kill(); finish(Error('MODEL_OUTPUT_LIMIT')); } });
    child.on('close', code => {
      try { if (code !== 0) throw Error('MODEL_FAILED'); finish(null, JSON.parse(output)); }
      catch { finish(Error('MODEL_FAILED')); }
    });
    child.stdin.end(JSON.stringify({ items }));
  });
}

export async function rankCourseOptions(courses, academicEvidence, options = {}) {
  // Server-owned model selector: never accept a client-supplied artifact path.
  if (!options.registry && process.env.COURSE_RECOMMENDATION_MODEL === 'five-field-v1') {
    const { fiveFieldConfiguration } = await import('./fiveFieldCourseModel.js');
    try { options = await fiveFieldConfiguration(invokeCourseModel); }
    catch { options = { registry: { mappings: [] }, metadata: { modelVersion: 'five-field-v1', artifactStatus: 'UNAVAILABLE' } }; }
  }
  let { registry, invoke = invokeCourseModel } = options;
  const predictionLabels = options.labels || labels;
  const browsing = structuredClone(courses);
  const result = (ranked, status, invoked=false, modelSha256=null) => ({ courses: ranked.slice(0,3),
    browseCourses: browsing.filter(c => !ranked.slice(0,3).some(r => r.programmeId === c.programmeId)),
    ranking: { status, modelInvoked: invoked, modelSha256, provenance: 'SYNTHETIC_PROVISIONAL_NOT_EXPERT_VALIDATED', ...options.metadata,
      mappingStatus: options.metadata?.mappingStatus || 'DRAFT_PENDING_HUMAN_REVIEW', candidateProgrammes: courses.length, rankableProgrammes: ranked.length,
      equalClassesAreTies: true, admissionEligibility: null,
      withinFieldDifferentiation: new Set(ranked.map(c=>c.experimental.label)).size > 1,
      top3BoundaryTie: ranked.length>3 && ranked[2].experimental.label===ranked[3].experimental.label,
      ordering: { primary:'TRAINED_MODEL_PROVISIONAL_CLASS', withinClass:'STABLE_DISPLAY_ONLY_NOT_ACADEMIC', identityTieBreak:'OFFICIAL_CODE_NAME_ID' } } });
  try {
    if (!registry) {
      const version=process.env.COURSE_RECOMMENDATION_FEATURE_REGISTRY_VERSION || 'v1';
      if(!['v1','v2'].includes(version))throw Error('Unsupported feature registry');
      registry=JSON.parse(await readFile(new URL(version==='v2'?'../course_coverage_v2/review-v2/registry-v2.json':'registry-v1.json',root),'utf8'));
    }
  }
  catch { return result([], 'MAPPING_UNAVAILABLE'); }
  const grades = {}, duplicates = new Set(), seen = new Set();
  for (const row of academicEvidence?.results || []) {
    if (seen.has(row.subjectCode)) duplicates.add(row.subjectCode);
    seen.add(row.subjectCode);
    grades[row.subjectCode] = GRADES.includes(row.grade) ? row.grade : null;
  }
  for (const s of duplicates) grades[s] = null;
  const pending = [], lookup = new Map();
  for (const course of browsing) {
    course.experimental = { status:'NO_COURSE_ACADEMIC_FEATURES', ranked:false };
    for (const offering of course.offerings) {
      const key = `${course.programmeId}:${offering.offeringId}`, m = registry.mappings?.find(m => m.key === key);
      if (!m || (m.field && m.field !== course.field)) continue;
      if (m.fingerprint !== (options.fingerprint || rankingFingerprint)(courses.find(c => c.programmeId === course.programmeId), offering)) {
        course.experimental.status = 'COURSE_EVIDENCE_CHANGED'; continue;
      }
      if (!m.subjects?.length || m.blocker) { course.experimental.status = m.blocker || 'NO_COURSE_ACADEMIC_FEATURES'; continue; }
      if (new Set(m.subjects).size !== m.subjects.length || m.subjects.length > (options.maxSubjects || 2) || m.subjects.some(s=>!(options.allowedSubjects || (m.subjects.length===1?modelSubjects:modelSubjects.slice(0,6))).includes(s))) {
        course.experimental.status = 'UNSUPPORTED_MODEL_FEATURES'; continue;
      }
      if (m.subjects.some(s => grades[s] == null)) { course.experimental.status = 'MISSING_MAPPED_GRADES'; continue; }
      // Only relevant subjects go to Python. No IDs, interests, names or mode as predictors.
      pending.push(options.fiveSubjectInput
        ? { key, fingerprint:m.fingerprint, grades:Object.fromEntries(options.allowedSubjects.map(s => [s,grades[s] ?? null])) }
        : { key, subjects:m.subjects, grades:Object.fromEntries(m.subjects.map(s => [s,grades[s]])) });
      lookup.set(key, { course, offering, mapping:m });
    }
  }
  if (!pending.length) return result([], 'NO_RANKABLE_EVIDENCE');
  let prediction;
  try {
    prediction = await invoke(pending);
    if (prediction.version !== (options.protocol || 'synthetic-course-alignment-v1') || prediction.invoked !== true ||
        (options.expectedModelSha256 && prediction.modelSha256 !== options.expectedModelSha256) ||
        !/^[a-f0-9]{64}$/.test(prediction.modelSha256) || prediction.predictions.length !== pending.length ||
        new Set(prediction.predictions.map(p=>p.key)).size !== pending.length) throw Error('MODEL_CONTRACT');
    for (const p of prediction.predictions) if (!lookup.has(p.key) || !predictionLabels.includes(p.label) || p.priority !== predictionLabels.indexOf(p.label) || p.status !== 'PREDICTED') throw Error('MODEL_CONTRACT');
  } catch { for (const c of browsing) if ([...lookup.values()].some(v=>v.course===c)) c.experimental.status='MODEL_UNAVAILABLE'; return result([], 'MODEL_UNAVAILABLE'); }
  const grouped = new Map(), exact = new Map();
  for (const p of prediction.predictions) {
    const {course,offering,mapping} = lookup.get(p.key);
    const candidate = { ...course, experimental: { status:'PREDICTED', ranked:true, label:p.label,
      provisionalPriority:p.priority, recommendedOfferingId:offering.offeringId,
      relevantRecordedGrades:mapping.subjects.map(subject=>({subject,grade:grades[subject]})),
      sources:mapping.sources, limitations:mapping.limitations, mappingStatus: mapping.profileReviewStatus || 'DRAFT_PENDING_HUMAN_REVIEW',
      ...(mapping.profileRevision ? { profileRevision:mapping.profileRevision, profileId:mapping.profileId, assumptionStatus:'RESEARCH_ASSUMPTION' } : {}) } };
    if(['catalogue-tree-v1','catalogue-tree-v2'].includes(options.protocol)){
      if(mapping.topic)candidate.experimental.topic=mapping.topic;
      if(mapping.assumptionStatus)candidate.experimental.assumptionStatus=mapping.assumptionStatus;
      exact.set(offering.offeringId,candidate.experimental);
    }
    const prev = grouped.get(course.programmeId);
    if (!prev || prev.experimental.provisionalPriority < p.priority || prev.experimental.provisionalPriority === p.priority && offering.offeringId < prev.experimental.recommendedOfferingId) grouped.set(course.programmeId,candidate);
  }
  const ranked = [...grouped.values()].sort((a,b)=>b.experimental.provisionalPriority-a.experimental.provisionalPriority || textOrder(a,b));
  const priorities=[...new Set(ranked.map(c=>c.experimental.provisionalPriority))];
  for(const course of ranked){
    course.experimental.modelTierRank=priorities.indexOf(course.experimental.provisionalPriority)+1;
    course.experimental.equalPredictionCount=ranked.filter(c=>c.experimental.label===course.experimental.label).length;
    course.experimental.orderWithinTier='DISPLAY_ONLY_NOT_ACADEMIC';
    if(exact.size){
      course.offerings=course.offerings.map(o=>{
        const prediction=exact.get(o.offeringId);
        if(!prediction)return o;
        return {...o,prediction:{...prediction,
          equalPredictionCount:ranked.filter(c=>c.experimental.label===prediction.label).length}};
      });
    }
  }
  // Non-top-3 predictions remain selectable. Never label other campuses with this prediction.
  for (let i=0;i<browsing.length;i++) if (grouped.has(browsing[i].programmeId)) browsing[i]=grouped.get(browsing[i].programmeId);
  return result(ranked, 'EXPERIMENTAL_PREDICTIONS', true, prediction.modelSha256);
}
