// Artificial adopted declarations exist ONLY in test fixtures (memory/temp dirs).
// They are not researcher judgements and are never written to the delivered data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {catalogueSource,bundleFrom,readBundle,writeNewBundle,run} from './workflow.mjs';
import {businessProfiles,syntheticStudents,courseHash,evidenceHash,makeCourseProfile,makePairs,RUBRIC,GRADES,mapSubjects,fileDigest} from './data.mjs';
import {validateBundle,validateProfiles,requiredMissing} from './validation.mjs';
const {catalogue,sha}=await catalogueSource();
const fresh=()=>bundleFrom(businessProfiles(catalogue),syntheticStudents(),sha);
const validate=b=>validateBundle(b,catalogue,sha);
function adopted(){const b=fresh();for(const p of b.profiles)p.review={status:'ADOPTED_RESEARCH_PROVISIONAL',actualResearcherRef:'TEST-ONLY',adoptedAt:'2026-12-08T00:00:00.000Z',rationale:'Artificial test attestation, NOT an actual research judgement.',reviewedContentHash:courseHash(p)};
 for(const p of b.pairs){const student=b.students.find(s=>s.studentRef===p.context.studentRef),profile=b.profiles.find(c=>c.profileId===p.context.courseProfileRef),missing=requiredMissing(student,profile);
  p.decision={status:missing.length?'DEFERRED':'LABELLED',targetLabel:missing.length?null:'DEVELOPING_FOUNDATION',
   rationale:'Synthetic unit-test decision only. No real reviewer or adopted training evidence.',academicStrengths:['Synthetic test evidence'],preparationNeeds:[],uncertainty:[],
   labelOrigin:'RESEARCHER_PROVISIONAL',actualResearcherRef:'TEST-ONLY',reviewedAt:'2026-12-08T00:00:00.000Z',rubricRevision:RUBRIC,explicitlyAdopted:true,reviewedEvidenceHash:evidenceHash(p)};
 }return b;}
test('initial dataset has 3 exact courses, 12 students, 36 unlabelled pairs',()=>{const b=fresh(),r=validate(b);assert.deepEqual([r.profiles,r.students,r.pairs,r.labelled],[3,12,36,0]);assert.equal(r.reviewReadyForFutureTraining,false);assert.ok(b.pairs.every(p=>p.decision.targetLabel===null));});
test('all ten actual grades are exercised; missing values remain null',()=>{const b=fresh();assert.deepEqual([...new Set(b.students.flatMap(s=>Object.values(s.grades)).filter(x=>x!==null))].sort(),[...GRADES].sort());
 const p=b.pairs.find(p=>p.context.studentRef==='SYN-BUS-010');assert.equal(p.features.gradePoints.MATH,null);assert.equal(p.features.gradeMissing.MATH,true);
 assert.equal(b.pairs.find(p=>p.context.studentRef==='SYN-BUS-009').features.gradePoints.MATH,0);
});
test('exact identity, official name, code and offering changes reject',()=>{for(const key of ['programmeId','offeringId','officialCode','name','campus']){const b=fresh();b.profiles[0].recordedFacts[key]='wrong';assert.throws(()=>validate(b),/catalogue identity/);}});
test('reusable profile validator accepts an existing non-Business offering, no fixed ID gate',()=>{const c=catalogue.find(c=>c.field==='ENGINEERING'),p=makeCourseProfile(c,c.offerings[0],mapSubjects(()=> 'SUPPORTING'),mapSubjects(()=> 'Synthetic test assumption only; not an actual adopted mapping.'));validateProfiles([p],catalogue);});
test('invalid grade, omitted subject, extra subject and missing reason reject',()=>{for(const mutate of [b=>b.students[0].grades.MATH='Z',b=>delete b.students[0].grades.SCI,b=>b.students[0].grades.CS='A',b=>b.students[9].missingReasons={}]){const b=fresh();mutate(b);assert.throws(()=>validate(b));}});
test('invalid emphasis, missing assumption, empty rationale and official claim reject',()=>{for(const mutate of [b=>b.profiles[0].academicProfile.MATH.emphasis=2,b=>b.profiles[0].assumptions.pop(),b=>b.profiles[0].academicProfile.BI.rationale='',b=>b.profiles[0].academicProfile.MATH.basis='OFFICIAL_REQUIREMENT']){const b=fresh();mutate(b);assert.throws(()=>validate(b));}});
test('duplicates and missing Cartesian pairs reject',()=>{for(const mutate of [b=>b.students[1].studentRef=b.students[0].studentRef,b=>b.pairs[1]=structuredClone(b.pairs[0]),b=>b.pairs.pop(),b=>b.profiles[1]=structuredClone(b.profiles[0])]){const b=fresh();mutate(b);assert.throws(()=>validate(b));}});
test('program IDs, names and arbitrary scores cannot enter predictors',()=>{for(const key of ['programmeId','programmeName','score','interest']){const b=fresh();b.pairs[0].features[key]=123;assert.throws(()=>validate(b),/features/);}});
test('unsupported real data, PII keys and fabricated independent validation reject',()=>{for(const mutate of [b=>b.students[0].origin='CONSENTED_REAL',b=>b.students[0].email='private@example.test',b=>b.pairs[0].provenance.independentlyValidated=true]){const b=fresh();mutate(b);assert.throws(()=>validate(b));}});
test('unreviewed automatic label is invalid',()=>{const b=fresh();b.pairs[0].decision.targetLabel='STRONG_FOUNDATION';assert.throws(()=>validate(b),/implicit label/);});
test('completed test declarations pass, with missing essential grades explicitly deferred',()=>{const r=validate(adopted());assert.equal(r.reviewReadyForFutureTraining,true);assert.equal(r.labelled,30);assert.equal(r.deferred,6);assert.equal(r.missingEvidence.length,9);});
test('DEFERRED stays blank, never a fourth model class',()=>{const b=adopted(),p=b.pairs.find(p=>p.decision.status==='DEFERRED');p.decision.targetLabel='DEFERRED';assert.throws(()=>validate(b),/not a training target/);});
test('cannot label a pair with supporting or central grade missing',()=>{const b=adopted(),p=b.pairs.find(p=>p.decision.status==='DEFERRED');p.decision.status='LABELLED';p.decision.targetLabel='PREPARATION_PRIORITY';assert.throws(()=>validate(b),/grade missing/);});
test('missing non-emphasised Science remains null and is disclosed, not imputed',()=>{const b=adopted();validate(b);const p=b.pairs.find(p=>p.context.studentRef==='SYN-BUS-011');assert.equal(p.features.gradePoints.SCI,null);assert.equal(p.decision.status,'LABELLED');});
test('label provenance, timestamp, rationale, rubric and explicit adoption are required',()=>{for(const [key,value]of [['actualResearcherRef',null],['reviewedAt','today'],['reviewedAt','2026-02-30T00:00:00.000Z'],['rationale',''],['rubricRevision','unknown'],['labelOrigin','EXPERT_VALIDATED'],['explicitlyAdopted',false]]){const b=adopted();b.pairs[0].decision[key]=value;assert.throws(()=>validate(b));}});
test('profile adoption must precede pair judgements',()=>{const b=adopted();b.profiles[0].review=fresh().profiles[0].review;assert.throws(()=>validate(b),/adopt course/);});
test('profile editing invalidates adoption and dependent pair evidence',()=>{const b=adopted();b.profiles[0].academicProfile.MATH.emphasis='SUPPORTING';assert.throws(()=>validate(b),/stale.*profile/);b.profiles[0].review.reviewedContentHash=courseHash(b.profiles[0]);assert.throws(()=>validate(b),/stale\/mutated evidence/);});
test('student changes invalidate old pair labels; pair hash cannot be invented',()=>{const b=adopted();b.students[0].grades.MATH='C';assert.throws(()=>validate(b),/stale\/mutated/);const c=adopted();c.pairs[0].decision.reviewedEvidenceHash='a'.repeat(64);assert.throws(()=>validate(c),/evidence review hash/);});
test('identical academic patterns share group irrespective of student reference',()=>{const b=fresh();b.students[1].grades=structuredClone(b.students[0].grades);b.pairs=makePairs(b.profiles,b.students);validate(b);assert.equal(b.pairs[0].context.studentGroup,b.pairs[3].context.studentGroup);});
test('course identity is not a predictor; same academic profiles yield same features',()=>{const b=fresh();b.profiles[1].academicProfile=structuredClone(b.profiles[0].academicProfile);const pairs=makePairs(b.profiles,b.students);assert.deepEqual(pairs[0].features,pairs[1].features);assert.notDeepEqual(pairs[0].context,pairs[1].context);});
test('CLI rejects training readiness for unreviewed data; hashes do not adopt',async()=>{const temp=await mkdtemp(join(tmpdir(),'edupath-business-pilot-')),path=join(temp,'workspace');await writeNewBundle(path,fresh());
 const before=await readFile(join(path,'pair-worksheet.json'),'utf8');const r=await run(['validate',path,'--training-ready']);assert.equal(r.exitCode,2);const h=await run(['hashes',path]);assert.equal(h.pairReviewHashes.length,36);assert.equal(await readFile(join(path,'pair-worksheet.json'),'utf8'),before);
 await assert.rejects(run(['train',path]));await assert.rejects(run(['export',path]));await assert.rejects(writeNewBundle(path,fresh()));
 const child=spawnSync(process.execPath,[fileURLToPath(new URL('./workflow.mjs',import.meta.url)),'validate',path,'--training-ready'],{encoding:'utf8',windowsHide:true});assert.equal(child.status,2);assert.equal(JSON.parse(child.stdout).reviewReadyForFutureTraining,false);
});
test('explicit rebuild preserves source reviews and resets all adoptions in a new revision',async()=>{const temp=await mkdtemp(join(tmpdir(),'edupath-pilot-revision-')),old=join(temp,'old'),next=join(temp,'next'),b=adopted();await writeNewBundle(old,b);
 await run(['rebuild',old,next]);assert.ok(isDeepStrictEqual(await readBundle(old),b));const n=await readBundle(next);assert.equal(n.profiles[0].revision,2);assert.equal(n.profiles[0].review.status,'PROPOSED');assert.ok(n.pairs.every(p=>p.decision.targetLabel===null));validate(n);
});
test('delivered research worksheet remains unadopted with original catalogue hash',async()=>{const b=await readBundle(fileURLToPath(new URL('./business-v1',import.meta.url)));const r=validate(b);assert.equal(r.labelled,0);assert.equal(r.unreviewed,36);assert.equal(r.reviewReadyForFutureTraining,false);});
test('all-deferred decisions do not qualify as labelled training evidence',()=>{const b=adopted();for(const p of b.pairs){p.decision.status='DEFERRED';p.decision.targetLabel=null;}const r=validate(b);assert.equal(r.labelled,0);assert.equal(r.deferred,36);assert.equal(r.reviewReadyForFutureTraining,false);});
test('subject assumption references cannot silently be swapped',()=>{const b=fresh();[b.profiles[0].academicProfile.MATH.assumptionRef,b.profiles[0].academicProfile.BI.assumptionRef]=[b.profiles[0].academicProfile.BI.assumptionRef,b.profiles[0].academicProfile.MATH.assumptionRef];assert.throws(()=>validate(b),/matching subject assumption/);});
test('original trained model artifact still matches its existing manifest, never loaded',async()=>{const base=new URL('../course_ranking_v1/bundle-v1/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'));assert.equal(fileDigest(await readFile(new URL('model.joblib',base))),manifest.modelSha256);});
