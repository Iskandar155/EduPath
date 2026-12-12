// Only a fresh, separately named local MySQL database may be populated here.
// Never copy users, passwords, assessments, recommendations or private research.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { parse } from 'dotenv';
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const protectedUrl = () => parse(readFileSync(resolve(root, '.env'))).DATABASE_URL;
const local = url => url.protocol === 'mysql:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
export function validateIsolation(config, productionUrl) {
  const url = new URL(config.databaseUrl), production = new URL(productionUrl);
  if (config.kind !== 'EDUPATH_SYNTHETIC_DEMO_V1' || !local(url) ||
      !/^edupath_phase4g_[a-f0-9]{16}$/.test(config.databaseName) ||
      decodeURIComponent(url.pathname) !== '/' + config.databaseName ||
      decodeURIComponent(production.pathname).toLowerCase() === url.pathname.toLowerCase()) {
    throw Error('Refusing non-isolated database target.');
  }
  return url;
}
export function readIsolation(path) {
  const config = JSON.parse(readFileSync(resolve(path), 'utf8'));
  validateIsolation(config, protectedUrl());
  return config;
}
export async function connectIsolation(config) {
  validateIsolation(config, protectedUrl());
  const db = new PrismaClient({ datasourceUrl: config.databaseUrl });
  try {
    const [row] = await db.$queryRaw`SELECT DATABASE() AS name`;
    if (row.name !== config.databaseName) throw Error('Database identity mismatch.');
    return db;
  } catch (error) { await db.$disconnect(); throw error; }
}

export async function createIsolation() {
  const production = new URL(protectedUrl());
  if (!local(production)) throw Error('Only local MySQL isolation is supported.');
  const databaseName = 'edupath_phase4g_' + randomBytes(8).toString('hex');
  const url = new URL(production); url.pathname = '/' + databaseName;
  const config = { kind: 'EDUPATH_SYNTHETIC_DEMO_V1', databaseName, databaseUrl: url.href,
    jwtSecret: randomBytes(48).toString('hex'), accounts: [] };
  validateIsolation(config, production.href);
  const folder = resolve(root, 'tmp', databaseName); mkdirSync(folder, { recursive: false });
  const manifestPath = resolve(folder, 'environment.json');
  // Save the private target immediately, including on failure; never auto-drop.
  const saveMarker = () => writeFileSync(manifestPath, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
  saveMarker();
  const adminUrl = new URL(production); adminUrl.pathname = '/mysql';
  const admin = new PrismaClient({ datasourceUrl: adminUrl.href });
  try {
    // Generated strict identifier; CREATE (without IF NOT EXISTS) refuses reuse.
    await admin.$executeRawUnsafe('CREATE DATABASE `' + databaseName + '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  } finally { await admin.$disconnect(); }
  const child = spawnSync(process.execPath, [resolve(root, 'node_modules/prisma/build/index.js'),
    'db', 'push', '--schema', resolve(root, 'prisma/schema.prisma'), '--skip-generate'], {
    cwd: root, env: { ...process.env, DATABASE_URL: config.databaseUrl }, encoding: 'utf8', windowsHide: true
  });
  // Do not print CLI output containing a connection URL on failure.
  if (child.status !== 0) throw Error('Isolated schema creation failed; private target retained. Production schema untouched.');
  const db = await connectIsolation(config);
  try {
    if (await db.user.count() || await db.programmeOffering.count()) throw Error('Refusing to populate a nonempty database.');
    const sourcePath = resolve(root, 'machine_learning/course_coverage_v2/catalogue-2026-12-08/catalogue-rows.json');
    const bytes = readFileSync(sourcePath), rows = JSON.parse(bytes);
    config.catalogueSha256 = createHash('sha256').update(bytes).digest('hex');
    config.catalogueOrigin = 'FROZEN_PUBLIC_CATALOGUE_2026_12_08';
    if (rows.some(r => r.programme.pathwayId != null || r.nextSteps.length)) throw Error('Snapshot dependencies changed; inspect before copying.');
    const scalar = (name, row) => Object.fromEntries(Prisma.dmmf.datamodel.models.find(m => m.name === name).fields
      .filter(f => f.kind !== 'object' && row[f.name] !== undefined)
      .map(f => [f.name, f.type === 'Json' && row[f.name] === null ? Prisma.DbNull : row[f.name]]));
    const unique = records => [...new Map(records.filter(Boolean).map(r => [r.id, r])).values()];
    await db.$transaction(async tx => {
      for (const [name, delegate, records] of [
        ['EducationProvider', 'educationProvider', rows.map(r => r.programme.provider)],
        ['University', 'university', rows.map(r => r.programme.university)],
        ['ProgrammeSource', 'programmeSource', rows.map(r => r.source)],
        ['DegreeProgramme', 'degreeProgramme', rows.map(r => r.programme)],
        ['ProgrammeOffering', 'programmeOffering', rows],
        ['ProgrammeEntryRequirement', 'programmeEntryRequirement', rows.flatMap(r => r.requirements)]
      ]) await tx[delegate].createMany({ data: unique(records).map(r => scalar(name, r)) });
      const subjects = [['MATH', 'Mathematics'], ['SCI', 'Science'], ['BI', 'English'], ['BM', 'Bahasa Melayu'], ['HIST', 'History']];
      for (const [code, name] of subjects) await tx.subject.create({ data: { code, name } });
      for (const [index, role] of ['STUDENT', 'STUDENT', 'ADMIN'].entries()) {
        const password = randomBytes(18).toString('base64url') + 'Aa1!';
        const email = `demo-${index}-${randomUUID()}@example.invalid`;
        const user = await tx.user.create({ data: { name: 'Synthetic Demo ' + (index + 1), email,
          password: await bcrypt.hash(password, 10), role,
          ...(role === 'STUDENT' ? { studentProfile: { create: { studentId: 'DEMO-' + (index + 1), formClass: 'Form 3' } } } : {}) } });
        config.accounts.push({ id: user.id, email, password, role });
        if (role === 'STUDENT') for (const subject of await tx.subject.findMany()) await tx.academicResult.create({ data: { userId: user.id, subjectId: subject.id, grade: 'A' } });
      }
    }, { timeout: 60000 });
    config.ready = true; saveMarker();
    return { config, manifestPath };
  } finally { await db.$disconnect(); }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv[2] !== '--create') { console.error('Use --create to create a NEW isolated synthetic demo database.'); process.exitCode = 1; }
  else try {
    const { manifestPath } = await createIsolation();
    console.log('Isolated demo ready. Private connection details and generated credentials: ' + manifestPath);
    console.log('Do not publish that file. Existing database was not populated or migrated. No automatic deletion.');
  } catch (e) { console.error('Isolation setup failed:', e.code || 'CHECK_LOCAL_CONFIGURATION'); process.exitCode = 1; }
}
