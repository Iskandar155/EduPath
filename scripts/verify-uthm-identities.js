// Read-only post-commit verification of the exact user-approved batch.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { offeringInclude } from '../server/catalogue.js';
import { isApproved } from '../server/catalogueApproval.js';
const db=new PrismaClient();
try {
 const preview=JSON.parse(await fs.readFile('docs/uthm-code-faculty-preview.json','utf8'));
 for(const row of preview.rows) {
  const p=await db.degreeProgramme.findUnique({where:{id:row.id},include:{provider:true}});
  assert.equal(p.provider.code,'UTHM');assert.equal(p.name,row.name);
  assert.equal(p.officialCode,row.after.officialCode);assert.equal(p.faculty,row.after.faculty);
  assert.equal(p.catalogueMetadata.officialIdentityEvidence.sourceHash,preview.sourceHash);
 }
 const offerings=await db.programmeOffering.findMany({where:{programmeId:{in:preview.rows.map(r=>r.id)}},include:offeringInclude});
 assert.deepEqual(offerings.filter(isApproved).map(o=>o.id).sort((a,b)=>a-b),preview.retainedApprovals.map(r=>r.id).sort((a,b)=>a-b));
 console.log(JSON.stringify({passed:true,identitiesVerified:preview.rows.length,retainedApprovals:preview.retainedApprovals.length,namesAndIdsPreserved:true,databaseWrites:0}));
}finally{await db.$disconnect();}
