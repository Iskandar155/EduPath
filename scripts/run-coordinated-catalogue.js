// Single replay entry point for the reviewed coordinated import and its field
// extraction repair. Default is read-only; application requires --apply + backup.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {PrismaClient} from '@prisma/client';
import {hash} from '../server/catalogue.js';
import assert from 'node:assert/strict';
const db=new PrismaClient(),backup=process.argv.find(a=>a.startsWith('--backup='));
const plan=[['docs/coordinated-catalogue/dry-run-final.json','coordinated'],['docs/coordinated-catalogue/campus-repair-preview.json','coordinated-campus-repair']];
try{
 for(const [file,prefix] of plan){const manifest=JSON.parse(await fs.readFile(file,'utf8')),{manifestHash,...payload}=manifest;assert.equal(hash(payload),manifestHash);
  const applied=await db.programmeImportLog.count({where:{mode:'CATALOGUE_SAFE_ENRICHMENT',manifestHash}});assert.ok(applied<=1);
  console.log(JSON.stringify({preview:file,manifestHash,alreadyApplied:applied===1,facts:manifest.facts.length,codes:manifest.identities.length,newRequirements:manifest.requirements.length,newOfferings:manifest.campusOfferings?.length||0}));
  if(process.argv.includes('--apply')){assert.ok(backup,'Supply a verified backup receipt via --backup=...');const result=spawnSync(process.execPath,['scripts/apply-catalogue-enrichment.js','--preview='+file,'--apply='+manifestHash,backup,'--result-prefix='+prefix],{stdio:'inherit',windowsHide:true});if(result.error)throw result.error;assert.equal(result.status,0,'Import stopped; inspect the error before retrying.');}
 }
}finally{await db.$disconnect();}
