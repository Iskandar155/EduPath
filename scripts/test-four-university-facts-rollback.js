// Real MySQL test: all updates and re-approvals are rolled back.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PrismaClient, Prisma } from '@prisma/client';
import { hash } from '../server/catalogue.js';
import { applyReviewedCourseBatch } from './reviewed-course-batch.js';
const db = new PrismaClient(), rollback = new Error('ROLLBACK_ONLY');
async function fingerprint() {
  const rows = {};
  for (const model of Prisma.dmmf.datamodel.models) {
    const key = model.name[0].toLowerCase() + model.name.slice(1);
    rows[key] = await db[key].findMany({ orderBy: { [model.fields.find(field => field.isId).name]:'asc' } });
  }
  return hash(rows);
}
try {
  const bundle = JSON.parse(await fs.readFile('docs/four-university-facts-preview.json','utf8')), before = await fingerprint();
  let result;
  try { await db.$transaction(async tx => { result = await applyReviewedCourseBatch(tx,bundle); throw rollback; }, { timeout:120000 }); }
  catch (e) { if (e !== rollback) throw e; }
  await db.$disconnect(); await db.$connect();
  assert.equal(await fingerprint(), before, 'Rollback/reconnect changed persisted data');
  console.log(JSON.stringify({ passed:true, simulated:result, fullDatabaseUnchanged:true }));
} finally { await db.$disconnect(); }
