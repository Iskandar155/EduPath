import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {previewCourseDetails,applyCourseDetails} from '../server/courseDetails.js';
import {parseCourseFile} from '../shared/courseImport.js';
const db=new PrismaClient();
try {
 const file=process.argv.find(a=>a.startsWith('--file='))?.slice(7)||'prisma/data/course-details-reviewed.json';
 const manifest=parseCourseFile(await fs.readFile(file,'utf8'),file);
 const preview=await previewCourseDetails(db,manifest);console.log(JSON.stringify(preview,null,2));
 const apply=process.argv.find(a=>a.startsWith('--apply-approved='))?.slice(17);
 if(apply)console.log(JSON.stringify(await applyCourseDetails(db,manifest,apply,'user-approved-course-details',true),null,2));
 else console.log('DRY RUN ONLY. Existing course facts require explicit user approval before --apply-approved=<previewHash>.');
}finally{await db.$disconnect();}
