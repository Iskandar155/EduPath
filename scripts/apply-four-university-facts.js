import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { previewCourseDetails } from '../server/courseDetails.js';
import { verifyBackup } from './verify-backup.js';
import { applyReviewedCourseBatch } from './reviewed-course-batch.js';
const arg = name => process.argv.find(a => a.startsWith('--' + name + '='))?.slice(name.length + 3);
const db = new PrismaClient();
try {
  const bundle = JSON.parse(await fs.readFile('docs/four-university-facts-preview.json','utf8'));
  const current = await previewCourseDetails(db, bundle.manifest);
  if (!arg('apply-approved')) console.log(JSON.stringify({ dryRun:true, currentHash:current.previewHash, approvedPreviewHash:bundle.preview.previewHash, counts:current.counts }));
  else {
    assert.equal(arg('apply-approved'), bundle.preview.previewHash, 'Approval does not match saved preview');
    assert.equal(current.previewHash, bundle.preview.previewHash, 'Database changed since preview');
    const receipt = await verifyBackup(arg('backup'));
    const result = await db.$transaction(tx => applyReviewedCourseBatch(tx,bundle), { timeout:120000 });
    const report = { completedAt:new Date().toISOString(), previewHash:bundle.preview.previewHash, backupHash:receipt.sha256, ...result };
    await fs.writeFile('docs/four-university-facts-result.json',JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  }
} finally { await db.$disconnect(); }
