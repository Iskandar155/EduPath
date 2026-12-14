// Local, read-only audit. Optional output uses exclusive creation.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {readCoverage} from '../server/coverageReview.js';
import {ACTIVE_STUDENT_FIELDS} from '../shared/studentScope.js';
import {levels} from '../server/roadmapCandidates.js';
import previous from '../docs/phase5d/programmes.json' with {type:'json'};
import sites from '../docs/phase5d/offerings.json' with {type:'json'};

const db=new PrismaClient();
const data=await readCoverage(db).finally(()=>db.$disconnect());
if(!data.modelChecked)throw Error('No matching local evidence. Cannot attest model coverage.');
const before=new Map(previous.map(p=>[p.id,p]));
const old=new Map(sites.map(o=>[o.id,o]));
const tally=(rows,key)=>rows.reduce((s,r)=>{const k=r[key];s[k]=(s[k]||0)+1;return s;},{});
const programmes=[],offerings=[];
for(const {offers,guidance,...p} of data.programmes){
  const original=before.get(p.id);
  if(original&&(p.name!==original.name||p.provider!==original.provider||p.level!==original.level||p.officialCode!==original.officialCode))
    throw Error('Review identity drift before publication: '+p.id);
  programmes.push({...p,before:original?.status,offerings:offers.map(o=>o.id),
    evidence:guidance?'coverageEvidence.json#'+p.id:null});
  for(const o of offers){
    const prior=old.get(o.id);
    if(prior&&prior.programmeId!==p.id)throw Error('Offering owner changed: '+o.id);
    offerings.push({...o,programmeId:p.id,before:prior?.status});
  }
}
const named=programmes.filter(p=>p.status==='CANDIDATE');
const summary={revision:data.revision,programmes:programmes.length,offerings:offerings.length,
  priorProgrammes:tally(previous,'status'),priorOfferings:tally(sites,'status'),
  programmeStatus:tally(programmes,'status'),offeringStatus:tally(offerings,'status'),
  excluded:tally(programmes.filter(p=>p.status==='EXCLUDED'),'reason'),
  browseOnly:tally(programmes.filter(p=>p.status==='BROWSE_ONLY'),'reason'),
  readiness:tally(named,'readiness'),modelOfferings:offerings.filter(o=>o.ml==='PROFILE_MATCH').length,
  promotion:named.filter(p=>p.before!=='CANDIDATE').map(p=>p.id),
  movedOut:programmes.filter(p=>p.before==='CANDIDATE'&&p.status!=='CANDIDATE').map(p=>p.id),
  byField:{}};
for(const f of ACTIVE_STUDENT_FIELDS){
  const pool=named.filter(p=>p.field===f);
  summary.byField[f]={named:tally(pool,'level'),profiled:tally(pool.filter(p=>p.matched.length),'level'),
    general:offerings.filter(o=>o.status==='GENERAL_ROUTE'&&o.routes?.includes(f)).map(o=>o.id)};
  for(const level of levels)summary.byField[f].named[level]??=0;
}
console.log(JSON.stringify(summary));
if(process.argv[2]){
  const out=process.argv[2];
  mkdirSync(out,{recursive:true});
  for(const [name,rows] of Object.entries({summary,programmes,offerings})){
    const text=Array.isArray(rows)?'[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]':JSON.stringify(rows,null,2);
    writeFileSync(join(out,name+'.json'),text+'\n',{flag:'wx'});
  }
}
