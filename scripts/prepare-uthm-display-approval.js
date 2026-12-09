import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { previewImport } from '../server/catalogue.js';
import { previewApproval } from '../server/catalogueApproval.js';
const db=new PrismaClient();
try {
 const manifest=JSON.parse(await fs.readFile('prisma/data/uthm-current-intake-reviewed.json','utf8'));
 const imported=await previewImport(db,manifest);
 assert.equal(imported.counts.MATCH,21);assert.equal(imported.counts.NEW,0);
 const rows=await db.programmeOffering.findMany({where:{identityKey:{in:imported.rows.map(r=>r.keys.offering)}}});
 assert.equal(rows.length,21);
 const preview=await previewApproval(db,{ids:rows.map(o=>o.id)});
 preview.officialReview={source:manifest.records[0].source,review:'All 22 official poster rows reviewed. 21 existing identities matched; BIK award-name conflict held. No campus/mode/prerequisites inferred.',reconciliationFile:'docs/uthm-current-intake-review.json'};
 await fs.writeFile('docs/uthm-display-approval-preview.json',JSON.stringify(preview,null,2));
 console.log(JSON.stringify({eligible:preview.eligible,blocked:preview.blocked,previewHash:preview.previewHash}));
}finally{await db.$disconnect();}
