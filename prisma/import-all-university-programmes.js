// Insert-only, resumable batches. No startup seed or changes to existing rows.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
import {manifestSchema,previewImport,applyImport} from '../server/catalogue.js';
import {verifyBackup} from '../scripts/verify-backup.js';
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const db=new PrismaClient();
try {
  const file=arg('file');if(!file)throw Error('Supply --file=<reviewed manifest or discovery JSON>.');
  const input=JSON.parse(await fs.readFile(file,'utf8')),manifest=manifestSchema.parse(input.manifest||input);
  const preview=await previewImport(db,manifest),out=arg('out')||'docs/university-batch-import';
  await fs.writeFile(out+'-preview.json',JSON.stringify(preview,null,2));
  if(!arg('apply-insert-only')){console.log(JSON.stringify({dryRun:true,hash:preview.manifestHash,counts:preview.counts,possibleDuplicates:preview.possibleDuplicates,preview:out+'-preview.json'}));}
  else {
    if(arg('apply-insert-only')!==preview.manifestHash)throw Error('Manifest differs from the approved dry-run hash.');
    const receipt=await verifyBackup(arg('backup'));
    const report={manifestHash:preview.manifestHash,backupHash:receipt.sha256,startedAt:new Date().toISOString(),batches:[],skipped:preview.rows.filter(r=>r.action!=='NEW'||r.possibleDuplicates.length).map(r=>({name:r.name,action:r.action,duplicates:r.possibleDuplicates}))};
    const records=preview.rows.filter(r=>r.action==='NEW'&&!r.possibleDuplicates.length).map(r=>r.record);
    for(let offset=0;offset<records.length;offset+=25) {
      const batch={version:1,records:records.slice(offset,offset+25)};
      try{const p=await previewImport(db,batch);report.batches.push({offset,status:'COMMITTED',...await applyImport(db,batch,p.manifestHash,'approved-insert-only-cli')});}
      catch(e){report.batches.push({offset,status:'FAILED',records:batch.records.map(r=>({provider:r.provider,name:r.nameBm||r.nameEn})),error:e.code||'BATCH_FAILED'});}
      // A crash after commit is safe: reruns skip existing identities in MySQL.
      await fs.writeFile(out+'-result.json',JSON.stringify(report,null,2));
    }
    report.completedAt=new Date().toISOString();await fs.writeFile(out+'-result.json',JSON.stringify(report,null,2));
    console.log(JSON.stringify({inserted:report.batches.reduce((n,b)=>n+(b.inserted||0),0),failedBatches:report.batches.filter(b=>b.status==='FAILED').length,skipped:report.skipped.length,result:out+'-result.json'}));
    if(report.batches.some(b=>b.status==='FAILED'))process.exitCode=1;
  }
}finally{await db.$disconnect();}
