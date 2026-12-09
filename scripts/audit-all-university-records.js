// Exhaustive, read-only audit including legacy/unlinked/inactive programmes.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { hash, offeringInclude } from '../server/catalogue.js';
import { approvalState, approvalValidation } from '../server/catalogueApproval.js';
import { publicCourse } from '../server/courseDetails.js';
import { durationInYears } from '../src/studentProgramme.js';

const db = new PrismaClient(), providers = ['UiTM', 'UPSI', 'UTHM', 'UTM'];
const tally = (rows, field) => Object.fromEntries(Object.entries(Object.groupBy(rows, r => r[field] ?? 'NULL')).map(([k, v]) => [k, v.length]));
try {
  const programmes = await db.degreeProgramme.findMany({
    where: { OR: [{ provider: { code: { in: providers } } }, { university: { universityCode: { in: providers } } }] },
    include: { provider: true, university: true }, orderBy: { id: 'asc' }
  });
  const offerings = await db.programmeOffering.findMany({ where: { programmeId: { in: programmes.map(p => p.id) } }, include: offeringInclude, orderBy: { id: 'asc' } });
  const rows = offerings.map(o => {
    const c = publicCourse(o), validation = approvalValidation(o);
    const campusVerified = Boolean(c.facts.campus && (c.provenance.campus?.status === 'VERIFIED' ||
      (o.campus && o.source?.contentHash && o.programme.verificationStatus === 'VERIFIED')));
    const years = durationInYears(c), reqs = c.requirements;
    const missing = [];
    if (!campusVerified) missing.push({ field: 'campus', reason: c.facts.campus ? 'Campus text lacks verified source evidence.' : 'No exact-offering campus is recorded; university address is not programme campus evidence.' });
    if (!years) missing.push({ field: 'durationYears', reason: c.facts.duration ? 'Stored duration has no verified explicit years; semester conversion is not assumed.' : 'No verified duration is recorded for this offering.' });
    if (!reqs.length) missing.push({ field: 'entryRequirements', reason: 'No verified requirement rows are recorded for this exact offering.' });
    else if (!reqs.some(r => r.scope === 'PROGRAMME_SPECIFIC')) missing.push({ field: 'programmeSpecificRequirements', reason: 'Only general/subject-selection requirements are recorded.' });
    if (!reqs.length || reqs.some(r => r.conditions?.completeness !== 'COMPLETE')) missing.push({ field: 'completeAdmissionCoverage', reason: 'Recorded evidence does not establish complete conditions for every accepted route.' });
    return { offeringId: o.id, programmeId: o.programmeId, provider: o.programme.provider?.code || o.programme.university?.universityCode,
      name: o.programme.name, code: o.programme.officialCode, level: o.programme.level, academicSession: o.academicSession,
      status: o.verificationStatus, approval: approvalState(o), savedApproval: o.programme.catalogueMetadata?.offeringApprovals?.[o.identityKey]?.status || null,
      sourceUrl: o.source?.url, sourceTitle: o.source?.title, sourceHash: o.source?.contentHash, sourceRetrievedAt: o.source?.retrievedAt,
      verifiedAt: o.verifiedAt, facts: { campus: c.facts.campus, campusVerified, storedDuration: c.facts.duration, verifiedYears: years, studyMode: c.facts.studyMode },
      fieldEvidence: c.provenance, requirementRows: reqs.map(r => ({ id: r.id, route: r.qualificationRoute, scope: r.scope, completeness: r.conditions?.completeness,
        source: r.sourceUrl, session: r.academicSession, verifiedAt: r.verifiedAt })),
      unverifiedRequirementRows: c.unverifiedRequirements, missing, approvalBlockers: validation.reasons,
      readyForApprovalStructurally: validation.eligible, officialContentReviewComplete: false };
  });
  const programmeRows = programmes.map(p => {
    const os = rows.filter(o => o.programmeId === p.id), missing = [];
    if (!os.length) missing.push({ field: 'offering', reason: 'Legacy or unmatched programme has no source-backed offering. Preserve IDs and recommendation references; reconcile identity before linking.' });
    if (p.verificationStatus !== 'VERIFIED') missing.push({ field: 'identity', reason: 'Programme identity not verified.' });
    if (!p.officialCode) missing.push({ field: 'officialCode', reason: 'No verified official programme code recorded.' });
    if (!p.faculty) missing.push({ field: 'faculty', reason: 'No verified faculty recorded.' });
    if (p.provider?.code && p.university?.universityCode && p.provider.code !== p.university.universityCode) missing.push({ field: 'universityRelationship', reason: 'Provider and linked university disagree; manual reconciliation required.' });
    return { programmeId: p.id, provider: p.provider?.code || p.university?.universityCode, name: p.name, officialCode: p.officialCode,
      internalCode: p.programmeCode, level: p.level, status: p.status, verificationStatus: p.verificationStatus, faculty: p.faculty,
      sourceIdentity: p.catalogueMetadata?.sourceIdentity || null, offeringIds: os.map(o => o.offeringId), missing,
      offeringGaps: os.filter(o => o.missing.length).map(o => ({ offeringId: o.offeringId, missing: o.missing })),
      localRecordAudited: true, officialContentReviewComplete: false };
  });
  const byUniversity = Object.fromEntries(providers.map(code => {
    const ps = programmeRows.filter(p => p.provider === code), os = rows.filter(o => o.provider === code);
    const complete = predicate => ps.filter(p => p.offeringIds.length && os.filter(o => o.programmeId === p.programmeId).every(predicate)).length;
    return [code, { localProgrammesAudited: ps.length, localOfferingsAudited: os.length, legacyWithoutOfferings: ps.filter(p => !p.offeringIds.length).length,
      programmeStatuses: tally(ps, 'status'), identityStatuses: tally(ps, 'verificationStatus'), offeringStatuses: tally(os, 'status'), approvalStatuses: tally(os, 'approval'), levels: tally(ps, 'level'),
      approvedProgrammes: new Set(os.filter(o => o.approval === 'APPROVED').map(o => o.programmeId)).size,
      pendingProgrammes: ps.filter(p => !os.some(o => o.programmeId === p.programmeId && o.approval === 'APPROVED')).length,
      programmesAllOfferingsWithCampus: complete(o => o.facts.campusVerified), programmesMissingCampus: ps.length - complete(o => o.facts.campusVerified),
      programmesAllOfferingsWithYears: complete(o => Boolean(o.facts.verifiedYears)), programmesMissingYears: ps.length - complete(o => Boolean(o.facts.verifiedYears)),
      programmesAnyVerifiedRequirements: ps.filter(p => os.some(o => o.programmeId === p.programmeId && o.requirementRows.length)).length,
      programmesMissingRequirementsOnAnyOffering: ps.length - complete(o => Boolean(o.requirementRows.length)),
      offeringsWithCampus: os.filter(o => o.facts.campusVerified).length, offeringsWithYears: os.filter(o => o.facts.verifiedYears).length,
      offeringsWithVerifiedRequirements: os.filter(o => o.requirementRows.length).length,
      verifiedRequirementRows: os.reduce((n, o) => n + o.requirementRows.length, 0),
      officialCatalogueCoverageProvenComplete: false, newProgrammesImportedThisRun: 0 }];
  }));
  const duplicates = Object.values(Object.groupBy(programmeRows.filter(p => p.officialCode), p => `${p.provider}|${p.level}|${p.officialCode.toUpperCase()}`)).filter(g => g.length > 1).map(g => g.map(p => p.programmeId));
  const protectedRows = {};
  for (const model of ['user', 'studentProfile', 'academicResult', 'careerAnswer', 'assessmentAttempt', 'recommendation', 'favorite', 'report']) protectedRows[model] = await db[model].findMany({ orderBy: { id: 'asc' } });
  const report = { auditedAt: new Date().toISOString(), databaseWrites: 0, allStatusesIncluded: true,
    note: 'Exhaustive local structural audit, NOT a completed official-content review. Programme completeness requires every offering. No-offering records count as missing. Current availability and admission coverage are separate from identity verification.',
    byUniversity, totals: { programmes: programmeRows.length, offerings: rows.length }, duplicateOfficialCodeGroups: duplicates,
    protectedFingerprint: hash(protectedRows), protectedCounts: Object.fromEntries(Object.entries(protectedRows).map(([k, v]) => [k, v.length])),
    programmes: programmeRows, offerings: rows };
  await fs.writeFile('docs/all-university-records-audit.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ totals: report.totals, byUniversity, duplicateOfficialCodeGroups: duplicates, databaseWrites: 0 }, null, 2));
} finally { await db.$disconnect(); }
