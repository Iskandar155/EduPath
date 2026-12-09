// Read-only catalogue audit; no student queries, mutation delegates, migration or seed.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { courseCandidateCatalogue } from '../server/courseRecommendation.js';
import { offeringInclude } from '../server/catalogue.js';
import { referenceOfferingWhere } from '../server/catalogueVisibility.js';
import { fiveFieldFingerprint } from '../server/fiveFieldCourseModel.js';
const db = new PrismaClient();
const frozen = process.argv.includes('--snapshot');
try {
  const source = JSON.parse(await readFile(new URL('../machine_learning/five_field_experiment_v1/run-v1/source.json', import.meta.url), 'utf8'));
  const rows = frozen ? JSON.parse(await readFile(new URL('../machine_learning/course_coverage_v2/catalogue-2026-12-08/catalogue-rows.json', import.meta.url), 'utf8'))
    : await db.programmeOffering.findMany({ where: referenceOfferingWhere, include: offeringInclude, orderBy: { id: 'asc' } });
  const report = { auditedAt: new Date().toISOString(), operation: 'READ_ONLY_CATALOGUE_NO_STUDENT_DATA',
    dataOrigin: frozen ? 'FROZEN_CATALOGUE_2026-12-08_NOT_LIVE' : 'LIVE_MYSQL_CATALOGUE', levels: [], pilot: [] };
  for (const level of ['BACHELOR_DEGREE', 'DIPLOMA']) for (const field of ['COMPUTING', 'ICT', 'BUSINESS_STUDIES', 'ACCOUNTING', 'ENGINEERING']) {
    const courses = courseCandidateCatalogue(rows, { targetQualificationLevel: level }, field, true).courses;
    let matching = 0;
    for (const p of source.profiles.filter(p => p.recordedFacts.field === field && p.recordedFacts.level === level)) {
      const f = p.recordedFacts, c = courses.find(c => c.programmeId === f.programmeId), o = c?.offerings.find(o => o.offeringId === f.offeringId);
      const status = !o ? 'EXACT_OFFERING_NOT_VISIBLE' : fiveFieldFingerprint(c, o) !== f.catalogueSnapshotHash ? 'COURSE_EVIDENCE_CHANGED' : 'EXACT_PROFILE_MATCH';
      if (status === 'EXACT_PROFILE_MATCH') matching++;
      report.pilot.push({ programmeId: f.programmeId, offeringId: f.offeringId, officialCode: f.officialCode, field, status,
        serializedEvidenceMatches: Boolean(o && fiveFieldFingerprint(JSON.parse(JSON.stringify(c)), JSON.parse(JSON.stringify(o))) === f.catalogueSnapshotHash) });
    }
    report.levels.push({ level, field, visibleProgrammes: courses.length, matchedPilotProgrammes: matching, outsideMatchedPilot: courses.length - matching });
  }
  report.visibleProgrammes = report.levels.reduce((n, r) => n + r.visibleProgrammes, 0);
  report.matchedPilotProgrammes = report.levels.reduce((n, r) => n + r.matchedPilotProgrammes, 0);
  await mkdir(new URL('../docs/course-recommendation-phase4e/', import.meta.url), { recursive: true });
  await writeFile(new URL('../docs/course-recommendation-phase4e/' + (frozen ? 'frozen-coverage.json' : 'live-coverage.json'), import.meta.url), JSON.stringify(report, null, 2) + '\n');
  if (!frozen) await writeFile(new URL('../docs/course-recommendation-phase4e/live-audit-status.json', import.meta.url), JSON.stringify({
    auditedAt: report.auditedAt, status: 'LIVE_AUDIT_COMPLETE', visibleProgrammes: report.visibleProgrammes,
    matchedPilotProgrammes: report.matchedPilotProgrammes, totalPilotProgrammes: source.profiles.length,
    databaseMutations: 0, report: 'live-coverage.json'
  }, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  const status = { auditedAt: new Date().toISOString(), status: 'LIVE_AUDIT_UNAVAILABLE',
    errorType: error.name, errorCode: error.code || error.errorCode || null,
    note: 'Could not read the live catalogue. Check the configured MySQL service; no credentials or student data are logged. Frozen-catalogue tests do not establish live coverage.' };
  await mkdir(new URL('../docs/course-recommendation-phase4e/', import.meta.url), { recursive: true });
  await writeFile(new URL('../docs/course-recommendation-phase4e/live-audit-status.json', import.meta.url), JSON.stringify(status, null, 2) + '\n');
  console.error(JSON.stringify(status)); process.exitCode = 1;
} finally { await db.$disconnect(); }
