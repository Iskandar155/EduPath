// No authentication, user or write models: only the public offering query used by the roadmap.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {offeringInclude} from '../server/catalogue.js';
import {collectCandidates} from '../server/roadmapCandidates.js';
import {catalogueConfiguration} from '../server/catalogueTree.js';
import {ACTIVE_STUDENT_FIELDS} from '../shared/studentScope.js';
import programmes from '../docs/phase5e/programmes.json' with {type:'json'};
import offerings from '../docs/phase5e/offerings.json' with {type:'json'};
import leads from '../shared/coverageEvidence.json' with {type:'json'};
import spec from '../machine_learning/catalogue_tree_v2/evidence.json' with {type:'json'};
import old from '../machine_learning/course_coverage_v2/review-v2/registry-v2.json' with {type:'json'};

const db=new PrismaClient();
const rows=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}}).finally(()=>db.$disconnect());
const base=await catalogueConfiguration('v1');
const inventory=[],profiles=[];
const pinned=new Map(offerings.filter(o=>o.status==='CANDIDATE').map(o=>[o.id,o]));
const references=Object.fromEntries(old.mappings.flatMap(m=>m.sources.map(s=>[s.id,s])));
const missing=new Map(Object.entries(spec.holds).map(([n,v])=>[Number(n),v]));
for(const field of ACTIVE_STUDENT_FIELDS){
  const {post,degrees}=collectCandidates(rows,field);
  for(const p of [...post,...degrees]){
    const rec=programmes.find(r=>r.id===p.programmeId);
    const provider=p.university?.code||p.provider?.code;
    assert.deepEqual([field,p.level,p.name,p.officialCode,provider],
      [rec.field,rec.level,rec.name,rec.officialCode,rec.provider]);
    const lead=leads.mappings.find(m=>m.id===rec.id);
    const sites=[];
    for(const o of p.offerings){
      const id=o.offeringId,key=rec.id+':'+id;
      const origin=pinned.get(id);
      assert.deepEqual([origin.programmeId,origin.campus],[rec.id,o.facts.campus??null]);
      pinned.delete(id);
      const fingerprint=base.fingerprint(p,o);
      const existing=base.registry.mappings.find(m=>m.key===key);
      assert.equal(!!existing,origin.ml==='PROFILE_MATCH');
      if(existing)assert.equal(existing.fingerprint,fingerprint);
      const topic=Object.keys(spec.groups).find(t=>spec.groups[t][rec.officialCode]?.includes(id));
      const identity={key,provider,code:p.officialCode,level:p.level,field,campus:origin.campus,
        session:o.academicSession,mode:o.facts.studyMode,fingerprint};
      if(topic){
        assert.ok(!existing&&rec.readiness!=='PROFILE_MATCH'&&identity.campus);
        const campus=o.factEvidence.campus.provenance;
        const location=provider==='UiTM'?{url:o.source.url,sha256:o.source.contentHash}:
          {url:campus.sourceUrl,sha256:campus.sourceHash};
        assert.equal(location.sha256,spec.distributions[provider==='UTM'?'UTM':p.level]);
        assert.deepEqual([identity.session,identity.mode],provider==='UTM'?['2026/2027','Full-time']:[null,null]);
        const t=spec.topics[topic];
        const sources=[spec.sources[rec.officialCode+"-"+id]||spec.sources[rec.officialCode],...t.refs.map(r=>spec.sources[r]||references[r]),
          ...t.subjects.map((s,i)=>({...references[s==='MATH'?'form3-math':'form3-science'],locator:t.school[i]})),
          {...location,id:'campus-'+id,locator:rec.officialCode+' / '+identity.campus+' (location only)'}];
        for(const s of sources)assert.ok(s.locator&&s.url.startsWith('https://')&&/^[0-9a-f]{64}$/.test(s.sha256));
        profiles.push({...identity,subjects:t.subjects,topic:t.topic,sources,profileReviewStatus:'DRAFT_PENDING_HUMAN_REVIEW',
          assumptionStatus:'RESEARCH_ASSUMPTION',limitations:[spec.limit,provider==='UiTM'?spec.undated:spec.utm]});
      }
      sites.push({id,campus:origin.campus,session:identity.session,mode:identity.mode,
        status:existing?'RETAINED':topic?'NEW':'ABSTAIN'});
    }
    const covered=sites.filter(s=>s.status!=='ABSTAIN').length;
    const hold=missing.get(rec.id);
    inventory.push({id:rec.id,code:rec.officialCode,provider,name:rec.name,field,level:p.level,
      prior:rec.readiness,covered,sites,lead:lead?.sources,review:hold||(
        covered===sites.length?'EXACT_PROFILES':covered?'OTHER_SITES_NOT_MAPPED':
        !rec.officialCode?'NO_CODE_OR_EXACT_COURSE_BRIDGE':
        lead?'FIELD_EVIDENCE_ONLY_NO_DIRECT_TOPIC_BRIDGE':'NO_REVIEWED_MODULE_AND_SCHOOL_TOPIC_MATCH')});
  }
}
assert.equal(pinned.size,0);
assert.equal(inventory.length,148);
assert.deepEqual(profiles.map(p=>+p.key.split(':')[1]).sort(),Object.values(spec.groups).flatMap(Object.values).flat().sort());
const result={profiles:profiles.length,covered:inventory.filter(r=>r.covered).length};
console.log(result);
if(process.argv[2]){
  mkdirSync(process.argv[2],{recursive:true});
  for(const [name,items] of Object.entries({inventory,profiles})){
    writeFileSync(join(process.argv[2],name+'.json'),'[\n'+items.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n',{flag:'wx'});
  }
}
