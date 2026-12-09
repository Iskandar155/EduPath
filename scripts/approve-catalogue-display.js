// Default read-only. Only use --apply-approved after the user approves this preview.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {previewApproval,applyApproval} from '../server/catalogueApproval.js';
import {verifyBackup} from './verify-backup.js';
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const db=new PrismaClient();
try {
 const saved=JSON.parse(await fs.readFile(arg('preview')||'docs/catalogue-approval-preview.json','utf8'));
 const selection={ids:saved.rows.map(r=>r.id)},current=await previewApproval(db,selection);
 console.log(JSON.stringify({currentHash:current.previewHash,savedHash:saved.previewHash,eligible:current.eligible,blocked:current.blocked,alreadyApproved:current.alreadyApproved}));
 if(arg('apply-approved')){
  if(current.previewHash!==saved.previewHash||arg('apply-approved')!==saved.previewHash)throw Error('Approval preview is stale. Request approval for a new preview.');
  await verifyBackup(arg('backup'));
  console.log(JSON.stringify(await applyApproval(db,selection,current.previewHash,'user-approved-display-review',true)));
 }else console.log('DRY RUN: no database changes. Explicit approval and a checked backup are required.');
}finally{await db.$disconnect();}
