// Read-only audit of the approved enrichment and base-manifest idempotency.
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { previewImport } from '../server/catalogue.js';
const db = new PrismaClient();
try {
  const approved = JSON.parse(await fs.readFile('docs/utm-enrichment-preview.json', 'utf8'));
  const log = await db.programmeImportLog.findFirst({where:{mode:'ENRICH_UTM_56'},orderBy:{id:'desc'}});
  assert.ok(log, 'Approved enrichment audit log must exist');
  assert.equal(log.summary.updated, 56);
  assert.equal(log.summary.changes.length, 56);
  for (const row of approved.rows) {
    const records = await db.degreeProgramme.findMany({where:{provider:{code:'UTM'},level:'BACHELOR_DEGREE',
      catalogueMetadata:{path:'$.sourceIdentity',equals:row.sourceIdentity}}});
    assert.equal(records.length, 1);
    const programme = records[0];
    const change = log.summary.changes.find(c => c.code === row.proposedOfficialCode);
    assert.equal(programme.id, change.id, 'Programme ID must be preserved');
    assert.equal(programme.officialCode, row.proposedOfficialCode);
    assert.equal(programme.nameBm, row.officialName);
    assert.equal(programme.catalogueMetadata.officialIdentityEvidence.url, approved.source);
  }
  const manifest = JSON.parse(await fs.readFile('prisma/data/programmes-official-2026.json','utf8'));
  const preview = await previewImport(db, manifest);
  assert.equal(preview.counts.NEW, 0);
  assert.equal(preview.counts.MATCH, 422);
  assert.equal(preview.counts.UPDATE_REQUIRES_APPROVAL, 0);
  assert.equal(preview.possibleDuplicates, 0);
  console.log(JSON.stringify({passed:true,enrichedProgrammes:56,programmeIdsPreserved:56,
    baseManifest:preview.counts,possibleDuplicates:preview.possibleDuplicates,databaseWrites:0},null,2));
} finally { await db.$disconnect(); }
