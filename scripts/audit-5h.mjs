// Read-only. Output catalogue identity, evidence locations and gaps only.
// No student, account, reviewer, saved recommendation or ML file queries.
import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {offeringInclude} from '../server/catalogue.js';
import {readCoverage} from '../server/coverageReview.js';
import {offeringReference} from '../server/courseRecommendation.js';
import {admissionReview} from '../server/planningEvidence.js';
import {reviewedDegree} from '../server/spaceReferences.js';
import {bookNotes} from '../shared/planningText.js';
import spaceSites from '../server/spacePins5i.json' with {type:'json'};
import {officialCourseSource} from '../shared/courseRoadmapPresentation.js';
import {ACTIVE_STUDENT_FIELDS} from '../shared/studentScope.js';
import previous from '../docs/final-roadmap/inventory.json' with {type:'json'};
import baseline from '../docs/phase5h/coverage.json' with {type:'json'};
import original from '../shared/phase5hReview.json' with {type:'json'};
import updates from '../shared/phase5iReview.json' with {type:'json'};
const decisions=[...new Map([...original,...updates].map(d=>[d.id,d])).values()];

process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION='v2';
const db=new PrismaClient();
const counts=(rows,key)=>Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r[key])).map(([k,v])=>[k,v.length]));
const unique=items=>[...new Set(items.filter(Boolean))];
const visible=o=>['CANDIDATE','GENERAL_ROUTE'].includes(o.status);
try {
  const {programmes,modelChecked}=await readCoverage(db);
  const all=await db.programmeOffering.findMany({include:offeringInclude,orderBy:{id:'asc'}});
  const rows=new Map(all.map(o=>[o.id,o]));
  const old=new Map(previous.map(p=>[p.id,p]));
  for(const d of decisions){
    const p=programmes.find(p=>p.id===d.id);
    assert.equal(p?.guidance?.decision,d.decision,'review identity changed: '+d.id);
    assert.equal(p.scope,d.decision,'visibility changed: '+d.id);
    if(d.field)assert.ok(p.fields.includes(d.field)&&p.offers.some(visible));
  }
  const report=programmes.map(p=>{
    const offers=p.offers.filter(visible).map(o=>{
      const row=rows.get(o.id),view=offeringReference(row);
      const ref=o.admission.reference;
      assert.equal(row.programmeId,p.id);
      assert.deepEqual(admissionReview(row,view.requirements),o.admission);
      const routes=unique([...view.requirements.map(r=>r.qualificationRoute),...ref?.routes||[]]);
      const source=url=>officialCourseSource(url,p.provider);
      const sources=unique([source(ref?.url),source(ref?.guide),source(ref?.portal),...view.requirements.map(r=>source(r.sourceUrl))]);
      const conditions=routes.map(route=>{
        const rs=view.requirements.filter(r=>r.qualificationRoute===route);
        return {route,general:rs.filter(r=>r.scope==='GENERAL').map(r=>r.id),
          specific:rs.filter(r=>r.scope==='PROGRAMME_SPECIFIC').map(r=>r.id),
          sourceIndexes:unique(rs.map(r=>source(r.sourceUrl))).map(url=>sources.indexOf(url)),
          pages:ref?.links?.[route]??unique(rs.map(r=>r.conditions?.sourcePages)).filter(x=>/^[-–0-9, ]+$/.test(x))};
      });
      const gaps=unique([!p.officialCode&&'NO_CODE',!o.session&&'NO_SESSION',!o.campus&&'NO_CAMPUS',
        !view.facts.studyMode&&'NO_MODE',!conditions.length&&'NO_ROUTE_DETAIL',
        o.admission.status==='NOT_VERIFIED'&&'NO_VALIDATED_CONDITIONS',
        ref?.kind==='UTM_CONFLICT'&&'CODE_CONFLICT',ref?.archive&&'ARCHIVE_ONLY',
        ref?.kind==='UITM_OCTOBER'&&'APEL_NOT_IN_REVISED_PDF',ref?.kind==='UITM_AC120'&&'MATH_CONFLICT',
        !conditions.some(r=>r.general.length)&&'NO_SEPARATE_GENERAL_RECORD',
        !conditions.some(r=>r.specific.length)&&'NO_SEPARATE_SPECIFIC_RECORD','CHECK_APPLICABILITY_AND_ALL_ROUTES']);
      return {id:o.id,campus:o.campus,mode:view.facts.studyMode,session:o.session,status:o.admission.status,
        reference:ref?.kind,checked:ref?.checked,sources,conditions,gaps};
    });
    return {id:p.id,code:p.officialCode,name:p.name,provider:p.provider,level:p.level,publication:p.publication,
      before:old.get(p.id)?.scope,scope:p.scope,fields:p.fields,offeringIds:p.offers.map(o=>o.id),
      ...(offers.length?{admission:p.admission,offers}:{})};
  });
  const active=programmes.filter(p=>p.scope==='IN_SCOPE'),offers=active.flatMap(p=>p.offers.filter(visible));
  console.log({programmes:programmes.length,offerings:all.length,scope:counts(programmes,'scope'),
    admissions:counts(active,'admission'),offeringStatus:counts(offers.map(o=>o.admission),'status'),
    priorCohort:counts(active.filter(p=>old.get(p.id)?.scope==='IN_SCOPE'),'admission'),
    uncovered:active.filter(p=>p.admission==='NOT_VERIFIED').map(p=>p.id),
    ml:modelChecked?[active.filter(p=>p.matched.length).length,active.flatMap(p=>p.matched).length]:null});
  for(const field of ACTIVE_STUDENT_FIELDS){
    const named=active.filter(p=>p.status==='CANDIDATE'&&p.fields.includes(field));
    console.log(field,counts(named,'level'),named.flatMap(p=>p.offers.filter(visible)).length,
      'general sites',offers.filter(o=>o.routes?.includes(field)).length);
  }
  if(process.argv.includes('--phase5i')){
    const current=new Map(report.map(p=>[p.id,p]));
    assert.equal(report.length,baseline.length);
    const changed=[],gaps=[];
    for(const p of baseline){
      const after=current.get(p.id);
      assert.deepEqual(after.offeringIds,p.offeringIds,'offering inventory drift: '+p.id);
      assert.equal(after.publication,p.publication);
      if(p.scope!==after.scope){
        assert.equal(p.scope,'NEEDS_REVIEW');
        assert.ok(updates.some(r=>r.id===p.id&&r.decision===after.scope));
        changed.push({id:p.id,scope:after.scope,offers:after.offers?.map(o=>[o.id,o.status])});
      }
      for(const o of p.offers||[]){
        const next=after.offers.find(a=>a.id===o.id);
        assert.deepEqual([next.mode,next.campus,next.session],[o.mode,o.campus,o.session]);
        if(o.status!=='NOT_VERIFIED')assert.equal(next.status,o.status);
        else gaps.push({id:p.id,site:o.id,status:next.status,reference:next.reference});
      }
    }
    assert.equal(gaps.length,47);
    assert.deepEqual(gaps.filter(g=>g.status==='NOT_VERIFIED').map(g=>g.site).sort(),[294,416,417,546]);
    for(const pin of spaceSites){
      const o=rows.get(pin.site),req=offeringReference(o).requirements;
      const ref=reviewedDegree(o,req);
      assert.ok(ref&&ref.code===pin.code,'SPACE evidence drift: '+pin.site);
      assert.equal(admissionReview(o,req).reference?.kind,ref.kind);
      for(const patch of [{studyMode:'changed'},{campus:'changed'},{academicSession:'changed'},
        {identityKey:'changed'},{source:{...o.source,contentHash:'changed'}}])
        assert.equal(reviewedDegree({...o,...patch},req),null);
      assert.equal(reviewedDegree(o,[...req,{id:-1}]),null);
      for(const lang of [(bm,en)=>en,bm=>bm]){
        const notes=bookNotes(ref,lang);
        assert.ok(notes.length>=4&&notes.every(n=>n.label&&!/undefined|null/.test(n.label)));
        for(const note of notes)if(note.url)assert.ok(officialCourseSource(note.url,'UTM'));
      }
    }
    console.log('Scope transitions',JSON.stringify(changed));
    console.log('Former gaps',counts(gaps,'status'),counts(gaps,'reference'),
      'unresolved',gaps.filter(o=>o.status==='NOT_VERIFIED').map(o=>o.site));
    console.log('Named and route sites',counts(offers,'status'));
    console.log('5H programme statuses',counts(baseline.filter(p=>p.scope==='IN_SCOPE'),'admission'),
      '5H offering statuses',counts(baseline.flatMap(p=>p.offers||[]),'status'));
  }
  if(process.argv.includes('--export'))writeFileSync(process.argv.includes('--phase5i')?'tmp/5i-coverage.json':'tmp/5h-coverage.json',
    '[\n'+report.map(p=>JSON.stringify(p)).join(',\n')+'\n]\n',{flag:'wx'});
}finally{await db.$disconnect()}
