import 'dotenv/config';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { previewImport, applyImport } from '../server/catalogue.js';
const db = new PrismaClient();
try {
  const file = process.argv.find(a => a.startsWith('--file='))?.slice(7) || 'prisma/data/programmes-official-2026.json';
  const manifest = JSON.parse(await fs.readFile(file, 'utf8'));
  const preview = await previewImport(db, manifest);
  console.log(JSON.stringify({ manifestHash: preview.manifestHash, counts: preview.counts,
    pendingVerification: preview.pendingVerification, possibleDuplicates: preview.possibleDuplicates,
    byProvider: Object.fromEntries([...new Set(preview.rows.map(r => r.provider))].map(p => [p,
      { total: preview.rows.filter(r => r.provider === p).length, new: preview.rows.filter(r => r.provider === p && r.action === 'NEW').length }])),
    review: preview.rows.filter(r => r.action !== 'NEW' && r.action !== 'MATCH' || r.possibleDuplicates.length)
      .map(({ name, provider, action, reason, possibleDuplicates }) => ({ name, provider, action, reason, possibleDuplicates })) }, null, 2));
  const approval = process.argv.find(a => a.startsWith('--apply='))?.slice(8);
  if (approval) console.log(JSON.stringify(await applyImport(db, manifest, approval, 'approved-local-import'), null, 2));
  else console.log('DRY RUN ONLY. Review output, then use --apply=<manifestHash> for insert-only import.');
} finally { await db.$disconnect(); }
