import 'dotenv/config';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { parseRequirementFile } from '../shared/requirementImport.js';
import { previewRequirements,importRequirements } from '../server/requirements.js';
const db=new PrismaClient();
try {
  const file=process.argv.find(a=>a.startsWith('--file='))?.slice(7)||'prisma/data/entry-requirements-reviewed.json';
  const manifest=parseRequirementFile(await fs.readFile(file,'utf8'),file),preview=await previewRequirements(db,manifest);
  console.log(JSON.stringify({previewHash:preview.previewHash,counts:preview.counts,rows:preview.rows.map(({offeringId,provider,programmeName,requirement:r,action})=>({offeringId,provider,programmeName,route:r.qualificationRoute,scope:r.scope,status:r.verificationStatus,action}))},null,2));
  const approval=process.argv.find(a=>a.startsWith('--apply='))?.slice(8);
  if(approval)console.log(JSON.stringify(await importRequirements(db,manifest,approval,'reviewed-local-requirements-import'),null,2));
  else console.log('DRY RUN ONLY. Review source evidence and pending information before --apply=<previewHash>. Existing records are never overwritten by this importer.');
}finally{await db.$disconnect();}
