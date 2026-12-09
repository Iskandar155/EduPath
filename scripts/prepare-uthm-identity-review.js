// Reviewed translations/codes from the six catalogue pages. Preview only.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
const db=new PrismaClient();
const mapping={DAA:319,DAE:320,DAM:321,DAT:322,DAG:323,DAK:324,DAU:325,
 BFF:326,BFR:327,BEV:328,BEA:329,BES:330,BEJ:331,BDD:333,BDM:334,BDC:335,BDX:336,BDJ:337,BDG:338,
 BPD:339,BPC:340,BPB:342,BPA:343,BBQ:344,BBS:345,BBT:346,BBY:347,BBJ:348,BBN:349,BBO:350,BBZ:351,BBX:352,
 BBG:353,BBB:354,BBC:355,BBE:356,BBA:357,BBD:358,BIS:359,BIM:360,BIW:362,BIT:363,BWS:364,BWC:365,BWW:366,
 BWD:367,BWK:368,BWQ:369,BWA:370,BNN:371,BNB:372,BNC:373,BNA:374,BNE:375,BNF:376,BND:377,BNT:378,BNG:379,BNM:380,BNX:381,BNS:382};
const groups=[
 ['Pusat Pengajian Diploma','DAA DAE DAM DAT DAG DAK DAU','Pagoh'],
 ['Fakulti Kejuruteraan Awam dan Alam Bina','BFF BFR','Parit Raja'],
 ['Fakulti Kejuruteraan Elektrik dan Elektronik','BEA BES BEV BEJ','Parit Raja'],
 ['Fakulti Kejuruteraan Mekanikal dan Pembuatan','BDD BDM BDC BDX BDJ BDG','Parit Raja'],
 ['Fakulti Pengurusan Teknologi dan Perniagaan','BPA BPB BPC BPD','Parit Raja'],
 ['Fakulti Pendidikan Teknikal dan Vokasional','BBA BBB BBC BBD BBE BBG BBJ BBN BBO BBQ BBS BBT BBX BBY BBZ','Parit Raja'],
 ['Fakulti Sains Komputer dan Teknologi Maklumat','BIK BIM BIS BIT BIW','Parit Raja'],
 ['Fakulti Sains Gunaan dan Teknologi','BWA BWC BWD BWK BWQ BWS BWW','Pagoh'],
 ['Fakulti Teknologi Kejuruteraan','BNA BNB BNC BND BNE BNF BNG BNM BNN BNS BNT BNX','Pagoh']
];
try {
 const source=JSON.parse(await fs.readFile('docs/uthm-book-research-index.json','utf8'));
 const existing=await db.degreeProgramme.findMany({where:{provider:{code:'UTHM'}},include:{offerings:true}}),rows=[];
 for(const r of source.rows) {
  const p=existing.find(p=>p.id===mapping[r.internalCode]),group=groups.find(g=>g[1].split(' ').includes(r.internalCode));
  rows.push({...r,source:source.source,sourceHash:source.sourceHash,matchedProgrammeId:p?.id||null,currentName:p?.name||null,currentCode:p?.officialCode||null,
   proposedFaculty:group?.[0]||null,proposedCampus:group?.[2]||null,offeringIds:p?.offerings.map(o=>o.id)||[],
   action:p?'IDENTITY_ENRICHMENT_REQUIRES_APPROVAL':'AWARD_RENAME_REQUIRES_REVIEW',
   note:p?'Identity, faculty and campus mapping only; semester availability not established.':'BIK is Software Engineering in this book, but the website says Computer Science (Software Engineering). Do not silently merge or duplicate.'});
 }
 const represented=new Set(rows.map(r=>r.matchedProgrammeId).filter(Boolean));
 const report={databaseWrites:0,source:source.source,rows,matched:rows.filter(r=>r.matchedProgrammeId).length,
  unresolved:rows.filter(r=>!r.matchedProgrammeId),directoryOnly:existing.filter(p=>!represented.has(p.id)).map(p=>({id:p.id,name:p.name,note:'Not a matched identity in this book; preserve and review, not deactivate.'})),
  sourceCaveat:source.availabilityCaveat};
 await fs.writeFile('docs/uthm-identity-enrichment-preview.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({listed:rows.length,matched:report.matched,unresolved:report.unresolved.map(r=>r.internalCode),directoryOnly:report.directoryOnly},null,2));
}finally{await db.$disconnect();}
