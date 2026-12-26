import { z } from 'zod';
import { GRADES } from '../shared/academics.js';

const itemSchema = z.object({
  subjectId: z.number().int().positive(),
  subjectCode: z.string().min(1).max(30),
  subjectName: z.string().min(1).max(100),
  grade: z.enum(GRADES),
  marks: z.number().finite().min(0).max(100).nullable().optional()
}).strict();
const snapshotItemsSchema = z.array(itemSchema).max(100);

export function canonicalAcademicItems(rows) {
  return snapshotItemsSchema.parse(rows.map(row => ({
    subjectId: row.subjectId,
    subjectCode: row.subject.code,
    subjectName: row.subject.name,
    grade: row.grade
  })).sort((a,b)=>a.subjectCode.localeCompare(b.subjectCode)||a.subjectId-b.subjectId));
}

export async function createAcademicSnapshotIfChanged(tx, userId, items) {
  const validated = snapshotItemsSchema.parse(items);
  const latest = await tx.academicResultSnapshot.findFirst({
    where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { items: true }
  });
  if (latest && JSON.stringify(snapshotItemsSchema.parse(latest.items)) === JSON.stringify(validated)) return null;
  const profile = await tx.studentProfile.findUnique({ where: { userId }, select: { formClass: true } });
  return tx.academicResultSnapshot.create({
    data: { userId, formLevel: profile?.formClass ?? null, items: validated }
  });
}

export function validateSnapshotItems(value) {
  return snapshotItemsSchema.parse(value);
}
