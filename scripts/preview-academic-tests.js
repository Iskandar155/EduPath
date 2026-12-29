// Optional browser QA sandbox: real MySQL, all writes rolled back on exit.
// No production server/configuration is replaced. Run manually, press Enter to stop.
import 'dotenv/config';
import { randomUUID, createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import bcrypt from 'bcryptjs';
import { PrismaClient, Prisma } from '@prisma/client';
import { createServer } from 'vite';
import { createApp } from '../server/index.js';
import { ASSESSMENT_VERSION, QUESTIONS } from '../shared/assessment.js';
import { scoreAssessment } from '../server/assessmentScoring.js';
import { assessmentRecommendation } from '../server/assessmentRoutes.js';
const prisma = new PrismaClient();
const temporary = await mkdtemp(path.join(os.tmpdir(), 'edupath-academic-browser-'));
const rollback = new Error('ROLLBACK_BROWSER_QA');
let apiServer, vite, input, timer;
async function fingerprint() {
  const hash = createHash('sha256');
  for (const model of Prisma.dmmf.datamodel.models) hash.update(JSON.stringify(await prisma[model.name[0].toLowerCase() + model.name.slice(1)].findMany({ orderBy: { [model.fields.find(field => field.isId).name]: 'asc' } })));
  return hash.digest('hex');
}
try {
  const before = await fingerprint();
  try {
    await prisma.$transaction(async (tx) => {
      const db = new Proxy(tx, { get(target, key) { if (key === '$transaction') return (operations) => typeof operations === 'function' ? operations(db) : Promise.all(operations); const value = target[key]; return typeof value === 'function' ? value.bind(target) : value; } });
      const email = 'academic-qa-' + randomUUID() + '@example.invalid';
      const password = 'Academic-QA-Only-123!';
      const student = await tx.user.create({ data: { name: 'Academic QA Student', email, password: await bcrypt.hash(password, 12), studentProfile: { create: { studentId: 'QA' + randomUUID().replaceAll('-', '').slice(0, 24) } } } });
      const adminEmail = process.argv.includes('--admin') ? 'requirements-qa-' + randomUUID() + '@example.invalid' : null;
      if (adminEmail) await tx.user.create({ data: { name: 'Requirements QA Admin', email: adminEmail, role: 'ADMIN', password: await bcrypt.hash(password, 12) } });
      // Optional history UI fixtures, still confined to the rollback-only
      // transaction and this newly created QA account.
      if (process.argv.includes('--history')) {
        const subjects = await tx.subject.findMany({ where: { code: { in: ['MATH', 'SCI', 'BM'] } } });
        await tx.academicResult.createMany({ data: subjects.map((subject) => ({ userId: student.id, subjectId: subject.id, grade: 'A' })) });
        for (const [index, categories] of [['TECHNOLOGY', 'ENGINEERING'], ['BUSINESS']].entries()) {
          const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, categories.map((category) => q.options.find((o) => o.category === category).id)]));
          const analysis = scoreAssessment(answers);
          const completedAt = new Date(`2026-10-${18 + index}T08:00:00.000Z`);
          const attempt = await tx.assessmentAttempt.create({ data: { userId: student.id, questionnaireVersion: ASSESSMENT_VERSION, answers,
            analysis: index ? { ...analysis, questionnaireSnapshot: { version: ASSESSMENT_VERSION, questions: QUESTIONS } } : analysis,
            position: 10, completedAt, createdAt: completedAt } });
          await assessmentRecommendation(db, student.id, attempt);
        }
      }
      apiServer = createApp(db, { jwtSecret: randomUUID() + randomUUID(), uploadsDir: temporary }).listen(0, '127.0.0.1');
      await new Promise((resolve) => apiServer.once('listening', resolve));
      const target = `http://127.0.0.1:${apiServer.address().port}`;
      vite = await createServer({ cacheDir: path.join(temporary, 'vite-cache'), server: { host: '127.0.0.1', port: 5190, strictPort: true, proxy: { '/api': { target }, '/uploads': { target } } } });
      await vite.listen();
      console.log('QA URL: http://127.0.0.1:5190/login');
      console.log('Temporary QA email:', email);
      if (adminEmail) console.log('Temporary QA admin email:', adminEmail);
      console.log('Temporary QA password:', password);
      console.log('Press Enter to close and roll back all QA changes (automatic stop after 15 minutes).');
      await new Promise((resolve) => {
        input = createInterface({ input: process.stdin }); input.once('line', resolve);
        process.once('SIGINT', resolve); process.once('SIGTERM', resolve);
        timer = setTimeout(resolve, 15 * 60 * 1000);
      });
      await vite.close(); vite = null;
      await new Promise((resolve) => apiServer.close(resolve)); apiServer = null;
      throw rollback;
    }, { maxWait: 10000, timeout: 16 * 60 * 1000 });
  } catch (error) { if (error !== rollback) throw error; }
  await prisma.$disconnect(); await prisma.$connect();
  if (await fingerprint() !== before) throw new Error('Database fingerprint changed during QA. Check for concurrent changes.');
  console.log('PASS: browser QA rolled back; existing database fingerprint unchanged after reconnect.');
} catch (error) { console.error('Browser QA failed:', error.message); process.exitCode = 1; }
finally {
  clearTimeout(timer); input?.close();
  if (vite) await vite.close();
  if (apiServer) await new Promise((resolve) => apiServer.close(resolve));
  await prisma.$disconnect();
  // Only remove the exact temporary directory allocated above, never the project.
  const resolved = path.resolve(temporary);
  if (path.dirname(resolved) === path.resolve(os.tmpdir()) && path.basename(resolved).startsWith('edupath-academic-browser-')) await rm(resolved, { recursive: true, force: true });
}
