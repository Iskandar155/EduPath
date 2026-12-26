// Local review preflight only. Never fetch the supplied URL or publish a mapping.
import 'dotenv/config';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PrismaClient} from '@prisma/client';
import {z} from 'zod';
import { sourceUrlSchema } from '../server/validation.js';
import {readCoverage} from '../server/coverageReview.js';
import {ACTIVE_STUDENT_FIELDS} from '../shared/studentScope.js';
import {officialCourseSource} from '../shared/courseRoadmapPresentation.js';

export function checkDraft(input,coverage){
  const parsed=z.object({
    status:z.literal('DRAFT_NOT_PUBLISHED'),revision:z.literal(coverage.revision),
    programmeId:z.number().int().positive(),identityHash:z.string().regex(/^[a-f0-9]{64}$/),
    field:z.enum(ACTIVE_STUDENT_FIELDS),url:sourceUrlSchema.max(800),
    reason:z.string().trim().min(15).max(600)
  }).strict().safeParse(input);
  if(!parsed.success)throw Error('Malformed draft or outdated review revision');
  const d=parsed.data;
  const p=coverage.programmes.find(row=>row.id===d.programmeId);
  if(!p||p.identityHash!==d.identityHash)throw Error('Programme identity changed');
  if(!officialCourseSource(d.url,p.provider))throw Error('Check official provider domain');
  return {programmeId:p.id,field:d.field,status:'PENDING_HUMAN_REVIEW'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const db=new PrismaClient();
  try{
    const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
    console.log(checkDraft(input,await readCoverage(db)));
  }catch{
    console.error('Cannot validate. Check the database connection, draft format, revision, identity and official URL.');
    process.exitCode=1;
  }finally{await db.$disconnect();}
}
