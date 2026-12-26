import { PrismaClient } from '@prisma/client';

const database = process.argv[2];
if (!/^edupath_phase5b_[a-f0-9]{12}$/.test(database || '')) {
  throw new Error('A named Phase 5B isolated database is required.');
}
const source = new URL(process.env.DATABASE_URL);
source.pathname = '/' + database;
const db = new PrismaClient({ datasourceUrl: source.href });
let userId, subjectId;
try {
  const indexes = await db.$queryRawUnsafe('SHOW INDEX FROM AcademicResultSnapshot');
  const constraints = await db.$queryRawUnsafe("SELECT CONSTRAINT_NAME FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'AcademicResultSnapshot'");
  const user = await db.user.create({ data: {
    name: 'Synthetic Snapshot Verification',
    email: 'phase5b-' + crypto.randomUUID() + '@example.invalid',
    password: crypto.randomUUID(),
    academicResultSnapshots: { create: { formLevel: 'Form 3', items: [
      { subjectId: 11, subjectCode: 'MATH', subjectName: 'Mathematics', marks: null, grade: 'A' },
      { subjectId: 12, subjectCode: 'SCI', subjectName: 'Science (historical name)', marks: 84, grade: 'A-' }
    ] } }
  }, include: { academicResultSnapshots: true } });
  userId = user.id;
  const snapshot = user.academicResultSnapshots[0];
  const subject = await db.subject.create({ data: { code: 'TEST_RENAME', name: 'Temporary current subject' } });
  subjectId = subject.id;
  await db.subject.update({ where: { code: 'TEST_RENAME' }, data: { name: 'Changed current subject' } });
  const fetched = await db.academicResultSnapshot.findUnique({ where: { id: snapshot.id } });
  const passed = indexes.some(row => row.Key_name === 'AcademicResultSnapshot_userId_createdAt_idx')
    && constraints.some(row => row.CONSTRAINT_NAME === 'AcademicResultSnapshot_userId_fkey')
    && snapshot.userId === userId
    && snapshot.items[0].subjectName === 'Mathematics'
    && snapshot.items[1].marks === 84
    && snapshot.items[1].grade === 'A-'
    && JSON.stringify(fetched.items) === JSON.stringify(snapshot.items);
  console.log(JSON.stringify({ passed, ownerRelation: snapshot.userId === userId,
    indexPresent: indexes.some(row => row.Key_name === 'AcademicResultSnapshot_userId_createdAt_idx'),
    immutableJsonRoundTrip: JSON.stringify(fetched.items) === JSON.stringify(snapshot.items) }));
  if (!passed) process.exitCode = 1;
} finally {
  if (userId) await db.user.delete({ where: { id: userId } });
  if (subjectId) await db.subject.delete({ where: { id: subjectId } });
  await db.$disconnect();
}
