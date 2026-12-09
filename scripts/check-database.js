import 'dotenv/config';
import { PrismaClient, Prisma } from '@prisma/client';
const prisma = new PrismaClient();
try {
  const url = new URL(process.env.DATABASE_URL);
  console.log('Database target:', { provider: url.protocol, host: url.hostname, port: url.port, database: url.pathname.slice(1) });
  console.log('JWT configured:', Boolean(process.env.JWT_SECRET));
  const counts = {};
  for (const model of Prisma.dmmf.datamodel.models) {
    const delegate = model.name[0].toLowerCase() + model.name.slice(1);
    counts[model.name] = await prisma[delegate].count();
    // Select all scalar columns to catch missing columns as well as missing tables.
    await prisma[delegate].findFirst();
  }
  console.log('Model/table/column checks passed:', counts);
  console.log('Reference programmes:', await prisma.degreeProgramme.findMany({ select: { programmeCode: true, fieldOfStudy: true, level: true, status: true, university: { select: { universityCode: true } }, pathway: { select: { pathwayId: true } } } }));
  await prisma.$disconnect();
  await prisma.$connect();
  console.log('Reconnect persistence:', await prisma.user.count() === counts.User ? 'passed' : 'counts changed');
} catch (error) {
  console.error('Database verification failed:', error.code || error.name);
  process.exitCode = 1;
} finally { await prisma.$disconnect(); }
