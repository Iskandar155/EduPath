// npm run dev remains the separate Laragon launcher.
process.env.NODE_ENV = 'production';
const { startApi } = await import('../server/index.js');
const railway = process.env.EDUPATH_RAILWAY_DEMO==='true'||process.env.EDUPATH_RAILWAY_STUDENTS==='true';
if (railway) {
  const {securityConfig} = await import('../server/productionSecurity.js');
  securityConfig(process.env,process.env.JWT_SECRET);
  const {PrismaClient} = await import('@prisma/client');
  const db = new PrismaClient();
  try {
    const [row] = await db.$queryRaw`SELECT DATABASE() AS target, COUNT(*) AS applied
      FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    if (row.target !== 'edupath_fyp' || Number(row.applied) !== 9) throw Error();
  } catch {
    throw Error('Railway MySQL or migration preflight failed');
  } finally { await db.$disconnect(); }
}
startApi(railway ? '0.0.0.0' : '127.0.0.1');
