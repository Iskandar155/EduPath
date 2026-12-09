// Read-only preview. Names/codes reviewed against the complete two-page list.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { offeringInclude } from '../server/catalogue.js';
import { previewApproval } from '../server/catalogueApproval.js';
const db = new PrismaClient();
try {
  const evidence = JSON.parse(await fs.readFile('docs/utm-enrichment-preview.json','utf8'));
  const sha256 = createHash('sha256').update(await fs.readFile('tmp/pdfs/utm-requirements.pdf')).digest('hex');
  // Earlier enrichment stored a digest of base64 text; this is the raw PDF digest.
  assert.equal(sha256, 'ceb56062f2fefa4200153e107e656cacf6af5601f86b8d2e701f1e527d086fc4');
  const rows = await db.programmeOffering.findMany({where:{programme:{provider:{code:'UTM'}},academicSession:'2026/2027',verificationStatus:'VERIFIED',managingUnit:'Perdana'},include:offeringInclude,orderBy:{id:'asc'}});
  assert.equal(rows.length,57);
  for (const o of rows) {
    const identity = evidence.rows.find(r=>r.proposedOfficialCode===o.programme.officialCode);
    assert.ok(identity);assert.equal(o.programme.name,identity.officialName);
    assert.equal(o.studyMode,'Full-time');
    // Unrecorded campus remains unknown; approval must not silently enrich it.
    assert.ok(o.campus === null || ['UTM Kuala Lumpur','UTM Johor Bahru'].includes(o.campus));
  }
  assert.equal(new Set(rows.map(o=>o.programmeId)).size,56);
  const preview = await previewApproval(db,{ids:rows.map(o=>o.id)});
  preview.officialReview = {
    reviewedAt:new Date().toISOString(), identitySource:evidence.source, sourceHash:sha256,
    pages:'PDF pages 14–15: entire list, 56 identities; campus headings and full-time title checked visually.',
    additionalCampusSource:'https://news.utm.my/2026/10/utm-terima-4506-mahasiswa-baharu-perkukuh-nilai-adab-dan-kebolehpasaran-graduan/',
    additionalCampusEvidence:'October 2026 university report confirms first AI cohort at Johor Bahru and the programme operating at both UTM campuses for 2026/2027.',
    scope:'Display approval only; existing programme facts/requirements and student history remain unchanged. Missing prerequisites stay unavailable.'
  };
  await fs.writeFile('docs/utm-display-approval-preview.json',JSON.stringify(preview,null,2));
  console.log(JSON.stringify({eligible:preview.eligible,blocked:preview.blocked,alreadyApproved:preview.alreadyApproved,previewHash:preview.previewHash}));
} finally {await db.$disconnect();}
