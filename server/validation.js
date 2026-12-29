import { z } from 'zod';
import { GRADES } from '../shared/academics.js';
export const emailSchema = z.string().trim().toLowerCase().email().max(191);
export const passwordSchema = z.string().min(8).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes.');
export const idSchema = z.union([z.number(), z.string().regex(/^\d{1,10}$/).transform(Number)])
  .pipe(z.number().int().positive().max(2147483647));
const text = (max) => z.string().trim().min(1).max(max);
const status = z.enum(['ACTIVE', 'INACTIVE']);
const list = z.array(text(200)).max(100);
// Zod 4's URL parser trims its output. Preserve the submitted evidence
// and run subsequent protocol checks against the original string.
export const sourceUrlSchema = z.string().max(65535).refine(value => URL.canParse(value), 'Invalid url');
const url = sourceUrlSchema.max(255).refine((value) => /^https?:\/\//i.test(value), 'Use an HTTP or HTTPS URL.');
const requirements = z.union([list, z.object({ programmes: z.array(z.object({ programmeCode: text(30), verified: z.boolean(), sourceUrl: sourceUrlSchema.startsWith('https://'), subjects: z.array(z.object({ code: text(30), minimumGrade: z.enum(GRADES) })).min(1).max(100) })).max(3000) })]);
export const adminSchemas = {
  students: z.object({ name: text(120), email: emailSchema, phone: z.string().trim().max(30).optional(), status: status.default('ACTIVE'), password: passwordSchema.optional() }),
  'subject-packages': z.object({ packageId: text(30), name: text(120), description: z.string().max(10000).optional(), formLevel: text(50), subjects: list.min(1), status: status.default('ACTIVE') }),
  pathways: z.object({ pathwayId: text(30), name: text(120), type: text(80), description: z.string().max(10000).optional(), status: status.default('ACTIVE') }),
  programmes: z.object({ programmeCode: text(30), name: text(150), fieldOfStudy: text(100), level: text(50), duration: text(50), careers: list, status: status.default('ACTIVE'), universityId: idSchema.nullable(), pathwayId: idSchema.nullable() }),
  universities: z.object({ universityCode: z.enum(['UiTM', 'UTM', 'UTHM', 'UPSI']), name: text(150), state: text(80), location: z.string().max(100).nullable().optional(), type: text(50), website: url, established: z.string().max(10).nullable().optional(), about: z.string().max(10000).nullable().optional(), entryRequirements: requirements.nullable().optional(), careerOpportunities: list.nullable().optional(), status: status.default('ACTIVE') })
};

// In Zod 4, partial() still applies a nested default. ACTIVE is a create
// default only: editing a name must not reactivate an inactive record.
export const adminUpdateSchemas = Object.fromEntries(
  Object.entries(adminSchemas).map(([resource, schema]) => [
    resource, schema.partial().extend({ status: status.optional() })
  ])
);
