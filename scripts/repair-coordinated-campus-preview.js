// Repair only the 11 newly created references whose BM-labelled source fields
// were missed by the earlier English-field extraction. No new offerings/deletes.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {hash,offeringInclude} from '../server/catalogue.js';
import {publicCourse,detailsManifestSchema} from '../server/courseDetails.js';
import {uitmCampusFields} from './uitm-campus-fields.js';
const db=new PrismaClient();
try{
 const old=JSON.parse(await fs.readFile('docs/coordinated-catalogue/dry-run-final.json','utf8')),applied=JSON.parse(await fs.readFile('docs/catalogue-cleanup/coordinated-result.json','utf8')),at=new Date().toISOString(),facts=[],sources=[];
 for(const r of old.campusOfferings.filter(r=>!r.campus)){
  const saved=applied.newOfferings.find(n=>n.identityKey===r.identityKey);assert.ok(saved);const o=await db.programmeOffering.findUnique({where:{id:saved.id},include:offeringInclude});assert.equal(o.programmeId,r.programmeId);assert.equal(o.source.url,r.source.url);
  const html=await fs.readFile(r.source.file,'utf8');assert.equal(createHash('sha256').update(html).digest('hex'),r.source.sha256);
  const bm=uitmCampusFields(html);assert.ok(bm.campus&&bm.duration&&bm.fullTime);assert.equal(publicCourse(o).facts.campus,null);assert.equal(publicCourse(o).facts.duration,null);
  const row={offeringId:o.id,provider:'UiTM',programmeName:o.programme.name,facts:{campus:bm.campus,duration:bm.duration},provenance:{sourceUrl:r.source.url,sourceTitle:r.source.title,sourceHash:r.source.sha256,verifiedAt:at,academicSession:o.academicSession,sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'VERIFIED',evidence:'Explicit Lokasi Penawaran, Tempoh Program and Mod Pengajian fields in the programme content, not the footer. Fill missing fields on the existing new reference; preserve ID and identity key.'}};
  detailsManifestSchema.parse({version:1,records:[row]});facts.push({...row,expectedOfferingVersion:hash(o)});sources.push(r.source);
 }
 assert.equal(facts.length,11);const p={generatedAt:at,scope:'Correct missing BM-labelled fields on the existing coordinated import references; no duplicate offerings or old facts replaced.',facts,identities:[],requirements:[],campusOfferings:[],sources};p.manifestHash=hash(p);
 await fs.writeFile('docs/coordinated-catalogue/campus-repair-preview.json',JSON.stringify(p,null,2),{flag:'wx'});console.log(JSON.stringify({manifestHash:p.manifestHash,facts:p.facts.map(r=>({id:r.offeringId,...r.facts}))},null,2));
}finally{await db.$disconnect();}
