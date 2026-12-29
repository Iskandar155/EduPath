import { sourceUrlSchema } from './validation.js';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { hasProgrammeEvidence } from './recommendationEvidence.js';
import { requirementSchema } from './requirementSchema.js';
import { requirementPlanning } from '../shared/entryRequirements.js';
import { referenceOfferingWhere, referenceProgrammeWhere, legacyReference, isReferenceVisible, hiddenStates } from './catalogueVisibility.js';
import {studentVisibleOffering} from '../shared/catalogueCompleteness.js';
import {studentProgrammeAllowed,programmeSubfield,scopeParent} from '../shared/studentScope.js';
export { requirementSchema } from './requirementSchema.js';

export const PROVIDERS = {
  UiTM: 'Universiti Teknologi MARA', UPSI: 'Universiti Pendidikan Sultan Idris',
  UTHM: 'Universiti Tun Hussein Onn Malaysia', UTM: 'Universiti Teknologi Malaysia',
  KPM: 'Kementerian Pendidikan Malaysia'
};
export const CATEGORIES = ['TECHNOLOGY', 'HEALTH_SCIENCE', 'ENGINEERING', 'BUSINESS', 'CREATIVE', 'EDUCATION_SOCIAL'];
export const LEVELS = ['CERTIFICATE', 'PRE_DIPLOMA', 'FOUNDATION', 'MATRICULATION', 'STPM', 'DIPLOMA', 'BACHELOR_DEGREE'];
const domains = ['uitm.edu.my', 'upsi.edu.my', 'uthm.edu.my', 'utm.my', 'moe.gov.my', 'mohe.gov.my', 'malaysia.gov.my'];
export function officialUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.port && domains.some(d => u.hostname === d || u.hostname.endsWith('.' + d)); } catch { return false; }
}
export const hash = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const text = max => z.string().trim().min(1).max(max);
const nullable = max => text(max).nullable().default(null);
const sourceUrl = sourceUrlSchema.refine(officialUrl, 'Use an official supported institution/government HTTPS source.');
const date = z.string().datetime().refine(v => new Date(v) <= new Date(), 'Verification cannot be in the future.');
export const recordSchema = z.object({
  provider: z.enum(Object.keys(PROVIDERS)), sourceIdentity: text(500),
  nameBm: nullable(300), nameEn: nullable(300), officialCode: nullable(80),
  level: z.enum(LEVELS), faculty: nullable(200), fieldOfStudy: text(100).default('Pending classification'),
  categories: z.array(z.enum(CATEGORIES)).max(6).default([]), categoryEvidence: nullable(2000),
  duration: nullable(100), careers: z.array(text(200)).max(100).default([]),
  academicSession: nullable(80), intake: nullable(100), campus: nullable(200), studyMode: nullable(50),
  managingUnit: nullable(100), applicationRoute: nullable(150),
  verificationStatus: z.enum(['VERIFIED', 'PENDING_VERIFICATION']).default('PENDING_VERIFICATION'),
  source: z.object({ url: sourceUrl, title: text(300), retrievedAt: date, contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    scope: text(100), evidence: text(20000) }).strict(),
  requirements: z.array(requirementSchema).max(20).default([])
}).strict().superRefine((r, ctx) => {
  const error = message => ctx.addIssue({ code: 'custom', message });
  if (!r.nameBm && !r.nameEn) error('An official programme name is required.');
  if (r.verificationStatus === 'VERIFIED' && !r.academicSession) error('A verified offering needs an explicit academic session.');
  if (r.categories.length && !r.categoryEvidence) error('Classification needs evidence, not just a guessed title.');
  if ((r.provider === 'KPM') !== ['MATRICULATION','STPM'].includes(r.level)) error('KPM Matriculation/Form 6 must be a separate government provider.');
  const sourceHost = new URL(r.source.url).hostname;
  const providerDomain = { UiTM:'uitm.edu.my', UPSI:'upsi.edu.my', UTHM:'uthm.edu.my', UTM:'utm.my', KPM:'moe.gov.my' }[r.provider];
  if (![providerDomain,'mohe.gov.my','malaysia.gov.my'].some(d => sourceHost===d || sourceHost.endsWith('.'+d))) error('Source institution does not match the provider.');
  for (const q of r.requirements) if (q.academicSession !== r.academicSession) error('Requirement session must match the offering.');
});
export const manifestSchema = z.object({ version: z.literal(1), records: z.array(recordSchema).min(1).max(3000) }).strict().superRefine((m,ctx)=>{
  const names = new Map();
  for (const r of m.records) {
    const key=identity(r).programme, facts=JSON.stringify([r.nameBm,r.nameEn,r.faculty,r.duration,r.categories,r.fieldOfStudy]);
    if(names.has(key) && names.get(key)!==facts) ctx.addIssue({code:'custom',message:'Conflicting programme details within this manifest; review before import.'});
    names.set(key,facts);
  }
});
export function identity(r) {
  const programme = hash([r.provider, r.officialCode ? ['code', r.officialCode.toUpperCase()] : ['source', r.sourceIdentity], r.level]);
  return { programme, offering: hash([programme, r.campus, r.studyMode, r.academicSession, r.intake, r.managingUnit]) };
}
export function contentHash(r) {
  const { retrievedAt, contentHash: pageHash, ...source } = r.source;
  return hash({ ...r, source }); // Retrieval timestamps and unrelated page changes are not programme edits.
}
export async function previewImport(db, input) {
  const manifest = manifestSchema.parse(input), seen = new Set();
  const rows = [];
  for (const r of manifest.records) {
    const keys = identity(r), fingerprint = contentHash(r);
    // Enrichment may discover an official code later. Preserve the existing
    // identity only when the stored provider + reviewed source identity match.
    const sourceMatch = await db.degreeProgramme.findFirst({ where: { provider: { code: r.provider }, level: r.level,
      catalogueMetadata: { path: '$.sourceIdentity', equals: r.sourceIdentity } } });
    if (sourceMatch?.catalogueKey) {
      keys.programme = sourceMatch.catalogueKey;
      keys.offering = hash([keys.programme,r.campus,r.studyMode,r.academicSession,r.intake,r.managingUnit]);
    }
    let action = 'NEW', reason = null;
    if (seen.has(keys.offering)) action = 'DUPLICATE_IN_FILE';
    seen.add(keys.offering);
    const existing = await db.programmeOffering.findUnique({ where: { identityKey: keys.offering } });
    const programme = await db.degreeProgramme.findUnique({ where: { catalogueKey: keys.programme } });
    if (existing) action = existing.contentHash === fingerprint ? 'MATCH' : 'UPDATE_REQUIRES_APPROVAL';
    if (!existing && programme && (programme.name !== (r.nameBm || r.nameEn) || programme.officialCode !== r.officialCode)) {
      action = 'UPDATE_REQUIRES_APPROVAL'; reason = 'Programme identity matches but its details changed.';
    }
    // Names are only duplicate warnings; never an automatic identity match.
    const possible = await db.degreeProgramme.findMany({ where: { name: r.nameBm || r.nameEn,
      ...(r.provider === 'KPM' ? { universityId: null } : { university: { universityCode: r.provider } }),
      OR: [{ catalogueKey: null }, { NOT: { catalogueKey: keys.programme } }] }, select: { id: true, programmeCode: true } });
    rows.push({ provider: r.provider, name: r.nameBm || r.nameEn, level: r.level, action, reason,
      pending: r.verificationStatus !== 'VERIFIED', possibleDuplicates: possible, keys, fingerprint, record: r });
  }
  return { manifestHash: hash(manifest), counts: Object.fromEntries(['NEW','MATCH','UPDATE_REQUIRES_APPROVAL','DUPLICATE_IN_FILE'].map(a => [a, rows.filter(r => r.action === a).length])),
    pendingVerification: rows.filter(r => r.pending).length, possibleDuplicates: rows.filter(r => r.possibleDuplicates.length).length, rows };
}
export async function applyImport(db, input, expectedHash, actor) {
  return db.$transaction(async tx => {
    const preview = await previewImport(tx, input);
    if (preview.manifestHash !== expectedHash) throw Object.assign(new Error('Preview changed. Run preview again.'), { status: 409 });
    let inserted = 0;
    for (const row of preview.rows.filter(r => r.action === 'NEW' && !r.possibleDuplicates.length)) {
      const r = row.record;
      const provider = await tx.educationProvider.upsert({ where: { code: r.provider }, update: {},
        create: { code: r.provider, name: PROVIDERS[r.provider], type: r.provider === 'KPM' ? 'GOVERNMENT_PRE_UNIVERSITY' : 'UNIVERSITY' } });
      const university = r.provider === 'KPM' ? null : await tx.university.findUnique({ where: { universityCode: r.provider } });
      if (r.provider !== 'KPM' && !university) throw Object.assign(new Error('The provider needs an existing university record.'), { status: 422 });
      const programme = await tx.degreeProgramme.upsert({ where: { catalogueKey: row.keys.programme }, update: {},
        create: { catalogueKey: row.keys.programme, programmeCode: 'CAT-' + row.keys.programme.slice(0, 24),
          name: r.nameBm || r.nameEn, nameBm: r.nameBm, nameEn: r.nameEn, officialCode: r.officialCode,
          level: r.level, duration: r.duration, faculty: r.faculty, fieldOfStudy: r.fieldOfStudy, careers: r.careers,
          categories: r.categories, catalogueMetadata: { sourceIdentity: r.sourceIdentity, categoryEvidence: r.categoryEvidence },
          verificationStatus: 'VERIFIED', status: 'ACTIVE', providerId: provider.id, universityId: university?.id ?? null } });
      const { evidence, ...sourceData } = r.source;
      const source = await tx.programmeSource.upsert({ where: { identityKey: hash([sourceData.url, sourceData.contentHash]) }, update: {},
        create: { identityKey: hash([sourceData.url, sourceData.contentHash]), ...sourceData, retrievedAt: new Date(sourceData.retrievedAt) } });
      await tx.programmeOffering.create({ data: { identityKey: row.keys.offering, programmeId: programme.id, sourceId: source.id,
        academicSession: r.academicSession, intake: r.intake, campus: r.campus, studyMode: r.studyMode,
        managingUnit: r.managingUnit, applicationRoute: r.applicationRoute, applicationStatus: 'UNKNOWN',
        verificationStatus: r.verificationStatus, verifiedAt: r.verificationStatus === 'VERIFIED' ? new Date(r.source.retrievedAt) : null,
        contentHash: row.fingerprint, requirements: { create: r.requirements.map(q => ({ ...q, verifiedAt: q.verifiedAt ? new Date(q.verifiedAt) : null })) } } });
      inserted++;
    }
    const summary = { ...preview.counts, inserted, pendingVerification: preview.pendingVerification, possibleDuplicates: preview.possibleDuplicates };
    await tx.programmeImportLog.create({ data: { actor, mode: 'INSERT_ONLY', manifestHash: preview.manifestHash,
      summary: { ...summary, records: preview.rows.map(r => ({ keys: r.keys, action: r.action, source: r.record.source })) } } });
    return summary;
  }, { timeout: 120000, maxWait: 10000 });
}

export const offeringInclude = { source: true, requirements: { orderBy: { id: 'asc' } }, programme: { include: { provider: true, university: true } },
  nextSteps: { where: { verificationStatus: { notIn: hiddenStates }, toOffering: referenceOfferingWhere },
    orderBy: { id: 'asc' }, include: { toOffering: { include: { source:true,requirements:{orderBy:{id:'asc'}},programme: { include: { provider: true,university:true } } } } } } };
export async function verifiedOptions(db, outcome, analysis, academicResults = []) {
  const rows = await db.programmeOffering.findMany({ where: referenceOfferingWhere, include: offeringInclude, orderBy: { id: 'asc' } });
  const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,offerings:{none:{}}},include:{provider:true,university:true},orderBy:{id:'asc'}});
  rows.push(...legacy.map(legacyReference));
  return rows.filter(o => studentProgrammeAllowed(o.programme) && studentVisibleOffering(o) && hasProgrammeEvidence(o) && (analysis?.primary ? scopeParent(programmeSubfield(o.programme))===analysis.primary : outcome.programmeFields.includes(o.programme.fieldOfStudy)))
    .map(o => ({ ...o, nextSteps:(o.nextSteps||[]).filter(r=>studentProgrammeAllowed(r.toOffering?.programme)&&studentVisibleOffering(r.toOffering)&&hasProgrammeEvidence(r.toOffering)), preparation: requirementPlanning(o.requirements,academicResults), admission: { status: 'FUTURE_PLANNING_ONLY', currentEligible: null,
      requirementsVerified: o.requirements.some(r => r.verificationStatus === 'VERIFIED' && r.scope === 'PROGRAMME_SPECIFIC'),
      explanation: 'Form 3 grades are planning inputs, not SPM/STPM/Matriculation/Foundation/Diploma qualifications.' } }));
}
