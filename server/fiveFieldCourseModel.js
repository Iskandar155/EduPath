// Phase 4E: trusted, frozen local artifact. No catalogue/grade writes or training.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../machine_learning/five_field_experiment_v1/', import.meta.url);
const subjects = ['MATH', 'SCI', 'BI', 'BM', 'HIST'];
// Phase 4D.2/4D.4 snapshots use sorted-key JSON, unlike Phase 4C's insertion-order hash.
const canonical = v => Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canonical(v[k])])) : v;
export const fiveFieldFingerprint = (course, offering) => createHash('sha256')
  // Prisma returns Date instances; the frozen training evidence is JSON. Honour
  // JSON serialization BEFORE sorting keys, otherwise Dates collapse to {}.
  .update(JSON.stringify(canonical(JSON.parse(JSON.stringify({ ...course, offerings: [offering] }))))).digest('hex');
export async function fiveFieldConfiguration(invoke) {
  const manifest = JSON.parse(await readFile(new URL('run-v1/manifest.json', root), 'utf8'));
  const bytes = await readFile(new URL('run-v1/source.json', root));
  if (manifest.version !== 'five-field-experiment-v1' || manifest.productionEnabled !== false ||
      createHash('sha256').update(bytes).digest('hex') !== manifest.sourceSha256) throw Error('MODEL_SOURCE_INTEGRITY');
  const source = JSON.parse(bytes);
  if (source.version !== 'five-field-experiment-source-v1' || source.profiles.length !== 13 ||
      JSON.stringify(source.subjects) !== JSON.stringify(subjects)) throw Error('MODEL_SOURCE_CONTRACT');
  const mappings = source.profiles.map(p => ({
    key: `${p.recordedFacts.programmeId}:${p.recordedFacts.offeringId}`,
    fingerprint: p.recordedFacts.catalogueSnapshotHash,
    subjects: subjects.filter(s => p.academicProfile[s].emphasis !== 'NOT_EMPHASISED'),
    profileId: p.profileId, profileRevision: p.revision, profileReviewStatus: p.review.status,
    sources: [], // Offering requirement sources are preserved separately, not promoted to curriculum evidence.
    limitations: ['Subject emphasis is a research assumption, not an official admission requirement.', ...p.unknownInformation]
  }));
  if (new Set(mappings.map(m => m.key)).size !== 13) throw Error('DUPLICATE_PROFILE');
  return { registry: { mappings }, fingerprint: fiveFieldFingerprint, maxSubjects: 5, allowedSubjects: subjects, fiveSubjectInput: true,
    labels: ['PREPARATION_PRIORITY', 'DEVELOPING_FOUNDATION', 'STRONG_FOUNDATION'],
    protocol: 'five-field-web-v1', expectedModelSha256: manifest.models.combined,
    metadata: { modelVersion: 'five-field-v1', labelOrigin: 'SYNTHETIC_POLICY_GENERATED',
      mappingStatus: 'RESEARCH_ASSUMPTION', pilotProgrammeCount: 13, sourceSha256: manifest.sourceSha256 },
    invoke: items => invoke(items, new URL('predict_web.py', root)) };
}
