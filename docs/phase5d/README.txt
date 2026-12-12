EduPath 5D | Catalogue-wide planning, limited experimental prediction
13 December 2026 | Local Laragon snapshot. Not an admissions service.

Scope and audit
----------------
scripts/audit-phase5d.mjs reads programme, offering, source, requirement and
relationship tables only. summary.json gives counts and a five-field x five-level
matrix. programmes.json lists every programme ID, official code (nullable),
provider, qualification, original field/categories, scope, status and offering
IDs. Join offerings.json on programmeId for campus, mode, session, source domain,
verification, routes, gaps and exact prediction coverage. No contact information,
student data, private profile evidence, credentials or raw document bodies.
These are point-in-time diagnostics, never the application's candidate list.

473 records (471 active), 1,043 offerings, 37 missing official codes.
Institution              recorded   named candidates   with profile
UiTM                         259              57                7
UPSI                          67               4                0
UTM                           75              32                8
UTHM                          65              28                5
KPM                            7               4                0
Of 465 current-level records: 334 degrees, 118 diplomas, 6 foundations,
5 matriculation programmes and 2 STPM. Eight older records (five Degree,
two Diploma, one Foundation) have legacy pathway IDs but no offering. Zero
offering progression relationships. No automatic transfer or degree linkage.
No repeated nonempty official code or exact normalized name within provider
and level; no repeated raw programme/campus/mode/session/intake/application
route tuple. Not a semantic deduplication guarantee: e.g. inactive sample 22
and official 326 have different names. No records merged, edited or removed.

1,043 linked hashed sources, 295 verified and 748 pending offering statuses;
7,118 requirement rows, 3,942 meeting the existing applicability check. A
hash does not verify current delivery or all routes. Completeness gaps overlap:
341 campuses, 34 durations, 97 applicable requirements. Programme duration
can satisfy existing completeness; it is not presented as a campus fact.
Of candidate offerings 64 campuses have verified reference evidence, 169
are reference-only and four are national options with no campus assigned.

Disposition (programme counts are mutually exclusive):
* 125 named programmes / 237 candidate offerings. Eligibility here means
  displayable catalogue evidence, NOT that any student qualifies.
* 2 general KPM STPM streams / 2 offerings. The recorded parent categories
  provide broad context only: STEM 472 or Social Sciences 473. No inferred
  subfield or predictions. Display the national route separately from a
  degree's own STPM conditions. No fictional institution or campus.
* 9 programmes exclusively browse-only. IDs 18-21 lack offerings; 218,
  219, 361, 394, 395 have no complete offering. In total 117 incomplete
  mapped offerings (including siblings of eligible offerings): 65 campus
  only, 14 requirements only, 24 both, 13 both plus duration, 1 duration only.
* 337 excluded programmes / 687 excluded offerings. 338 records have no
  reviewed exact subfield (including two general routes); 24 is an inactive
  mapped legacy record. Mixed awards, education specialisations and broad
  parent categories are not evidence of a specific supported field. See
  statuses and reasons rather than inferring a match from a keyword.

Named programmes: eligible (with a matching synthetic research profile)
Field             Degree  Diploma  Matriculation  Foundation   Total
Computing         14 (3)   4 (0)        1 (0)       0 (0)    19 (3)
ICT                2 (2)   1 (0)        0 (0)       0 (0)     3 (2)
Business Studies  20 (3)   7 (1)        0 (0)       0 (0)    27 (4)
Accounting         2 (2)   3 (1)        2 (0)       0 (0)     7 (3)
Engineering       55 (4)  12 (4)        1 (0)       1 (0)    69 (8)
Total             93 (14) 27 (6)        4 (0)       1 (0)   125 (20)

105 eligible programmes have no matching profile at any site. 209 of 237
offerings have no exact research profile; this includes uncovered siblings.
NO_EXACT_ACADEMIC_PROFILE means no matching curriculum-to-subject bridge
or adopted experimental profile in this revision, not evidence of unsuitability.
Check matched[] and each offering's ml/reasons/missing. EVIDENCE_CHANGED
requires rechecking the exact campus/session record, never copying a sibling.
Next: review scope for unmapped awards, complete only sourced facts, collect
a curriculum module and school-topic reference per new bridge, verify delivery
and document uncertainties, pin exact evidence, then version and retest.
For instance, no UTM naval/aeronautical award mapping on a conflicting title,
no presumed equivalence between an IT module and a recorded Form 3 subject.

Workflow and contracts
----------------------
The normal Education Roadmap still accepts the latest completed Assessment
(explicit tie choice) or a manually chosen field without an assessment.
server/roadmapCandidates.js scans all relevant published records, uses the
existing reviewed identity guards in shared/studentScope.js, visibility,
identity evidence, applicable requirements and completeness. KPM national
campus exception only. The ML registry is NOT a filter on this pool.
Both groups return at most three distinct programmes per page. Degrees and
post-SPM are ranked separately by predicted class if opted in. Other records
are unranked. Alternatives initially show variety by route type where possible.
No programme IDs, titles, institution prestige or admission thresholds score
a student. A predicted programme occupies one slot, preserving separate
campus predictions or abstentions. Identical classes tie even over page
boundaries. Stable display order within a class is not an academic distinction.

POST /api/student/course-recommendations/generate, format unified-v1:
request has mode, selectedField where needed, experimentalRanking and optional
zero-based degreePage/postPage. Next options cycles; changing degree page
resets post page since route evidence may differ. Changing pages regenerates
the displayed plan, clearing unsaved preference. Explore lists other eligible
named options; incomplete mapped rows appear separately without save actions.
STPM/general route references are not selectable programme preferences.
Stage 2 uses only sourced structured subject mentions, never a compulsory
package. Stage 5 may be empty without career evidence. No predictions are
required to generate/save. The separate course-first preview retains 4E.
POST .../save rechecks the request and evidence under the existing user lock.
Only the displayed plan, evidence, coverage, optional preferred extra and
explorer digest are persisted; not every other page or an entire live catalogue.
Changed evidence invalidates a pending save. Exact retries reuse a record.
History and PDF render the frozen plan without reranking. PDF summarizes
requirements by route; full conditions remain in History. No schema change.

Model and limits
----------------
machine_learning/catalogue_tree_v1/ is independent of the original fitted
model. Original 13 degree profiles are integrity checked, not overwritten.
bridges.mjs documents hashes, module locators, exact identities and limitations
for another 15 offerings (7 programmes). additional.json is the pinned lookup;
keys and fingerprints join evidence, not features. Curriculum leads:
* UiTM BA111 Segamat and AC110 at nine listed sites: the common MAT112
  plan includes savings interest. Programme-wide evidence only.
  https://johor.uitm.edu.my/images/segamat/FAKULTI/FPDP/pdp/pelanpengajian/BA111.pdf
  https://accountancy.uitm.edu.my/index.php/en/programme/diploma/33-ac110-diploma-in-accountancy
  https://aims.uitm.edu.my/index.cfm?action=downloadModule&moduleId=183755
* UTHM Pagoh, 2025/26 proformas: orthographic projection (DAA, DAK)
  or transformers (DAE, DAM). Source root, append DAA.pdf, DAK.pdf,
  DAE.pdf or DAM.pdf: https://ceds.uthm.edu.my/images/akademik/proforma/20252026/
* UTM Johor Bahru Manufacturing, 2026/27 SKMJ 1503, orthographic projection:
  https://mech.utm.my/wp-content/uploads/2026/10/Compiled-Finalized-Handbook-Undergraduate-20262027-V13.pdf
School-hosted curriculum copies and their locators are recorded in the
bridge registry. These are partial overlaps, not validation of teaching at
each intake or proof of readiness. The use of a whole Mathematics or Science
grade as a proxy for a topic is a RESEARCH_ASSUMPTION. No inference from
names, prestige, entry requirements or programme codes. No human review claim.

One common provisional target for both levels: foundation in the mapped
subjects, not a progression or admissions outcome. predict.py extracts means
of central and supporting grade points using the original scale, group sizes
and degree indicator. No supporting group uses a structural -1 sentinel.
Missing/duplicate relevant grade, mismatched fingerprint, unmapped course
or failed model: abstain. Weak grades do not remove a programme.
train.py only: central mean >=7 and (no support group or support mean >=5)
gives STRONG_FOUNDATION. Central <5 or a defined support mean <3 gives
PREPARATION_PRIORITY. Otherwise DEVELOPING_FOUNDATION. Labels are
SYNTHETIC_POLICY_GENERATED. Inference uses sklearn predict, not this rule.

Seed 51013; 1,000 unique synthetic five-grade vectors split 800/200 BEFORE
pairing, seven distinct role/level signatures per person. No repeated vector
across splits, no tuning on holdout. Depth 5, eight leaves. Central mean 74.25%,
support mean 15.36%, support count 10.39% of split importance. Level and
central count zero. The tree did not learn a separate level effect.
Train and holdout accuracy and macro-F1 1.000 vs most-frequent holdout
0.405 and 0.192. Confusion rows actual / columns predicted in priority,
developing, strong order: [567,0,0], [0,446,0], [0,0,387]. The target is
simulated from these features, so perfect policy recovery is NOT real-world
educational validity. Leave-one-signature-out with disjoint test students:
six macro-F1 1.000; withholding the degree Maths-only signature drops to
0.533 (accuracy 0.600). No extrapolation to unsupported programmes.
run-v1/evaluation.json contains all distributions, matrices and counterfactuals.
byFieldLevel counts one row per held-out person/programme, not per campus;
these repeated signatures are not additional independent students. Uncovered
levels have no metrics. No official academic fit, probability or guarantee.

Checks on 13 December 2026
--------------------------
350/350 Node tests including the legacy scope tests. Vite middleware reported
HMR port 24678 contention in concurrent tests, no assertion failure.
Python: 4 catalogue, 18 five-field, 10 original ranking tests passed.
Browser suite: five passed, isolated persistence gate skipped in that run;
ran that test separately with real local npm run dev on 5275/4105, random
synthetic account and dedicated test database. Login, opt-in, navigation,
360/390/768/1440 widths, stale/ownership guards (stale via Node), repeat Save,
preferred extra, history, PDF and expanded Engineering second post page.
Inspected synthetic EN/BM Computing and English Engineering PDFs (two pages
each, final careers section alone on second page). No real-student save.
Production build passed, Vite warns about a JS chunk over 500 kB.
scripts/check-phase5d.mjs passed 10 read-only combinations on current MySQL
catalogue, synthetic students. 125 distinct programmes, 237 exact offerings,
all 28 profile matches checked per sweep. KPM options checked here because
the isolated browser database contains only the university fixture.
MATH SCI BI BM HIST: A E C C B vs E A C C B changed diploma 319/324
from Strong to Priority and 320/321 vice versa. Manufacturing 406 entered
then left the first three degrees. ICT and Accounting retained legitimate
ties. Same-input and all-A/all-F checks are in the automated fixtures.

Windows CMD (configured Laragon MySQL; one dev instance per port pair)
---------------------------------------------------------------------
cd /d C:\laragon\www\EduPath
set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
set "COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=true"
set "COURSE_RECOMMENDATION_MODEL=five-field-v1"
set "COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED=true"
npm run dev

Open http://localhost:5173/student/roadmap, choose a mode and explicitly
check the experimental option. Set CATALOGUE flag false for the original
pilot, experiment false for unranked only or preview false for legacy.
Restart after environment changes. Local dev probes dependencies; direct
server starts require explicit flags. Keep .env private. Never load an
untrusted joblib. Public clones intentionally lack the private original
five_field_experiment_v1/run-v1/source.json. Without it use unranked mode;
full research, audit and private-fixture tests require authorized local assets.

Fresh CMD without model overrides (regression tests control their own flags):
cd /d C:\laragon\www\EduPath
node scripts/audit-phase5d.mjs
node scripts/check-phase5d.mjs
node --test --test-concurrency=2 tests/node/*.test.js
machine_learning\.venv\Scripts\python.exe machine_learning\catalogue_tree_v1\test_catalogue.py
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py
npm run build

Audit prints summary; pass an unused folder as argument for new files.
The check compares current data against the published audit and should
fail on drift. Optional reproduction in a new folder (sklearn 1.9.1):
machine_learning\.venv\Scripts\python.exe machine_learning\catalogue_tree_v1\train.py tmp\catalogue-reproduction
Never overwrite run-v1. Retraining does not install the result.

Edge + Playwright and existing approved synthetic isolation markers:
set "EDUPATH_PLAYWRIGHT_MODULE=ABSOLUTE_PATH_TO_PLAYWRIGHT"
set "EDUPATH_DEMO_ENV=ABSOLUTE_PATH_TO_READY_4G_MARKER"
node --test --test-concurrency=1 tests/browser/*.test.js

For persistence use only a dedicated synthetic 5C marker (see Phase 5C);
never point the test at your student database. In CMD 1 from project root:
set "EDUPATH_5C_ISOLATION=ABSOLUTE_PATH_TO_READY_5C_MARKER"
set "EDUPATH_ISOLATED_PORTS=true"
set "PORT=4105"
set "VITE_API_URL=/api"
node --input-type=module -e "import {readIsolation,connectIsolation} from './scripts/phase4g-isolation.mjs';import {spawn} from 'node:child_process';const c=readIsolation(process.env.EDUPATH_5C_ISOLATION);if(!c.ready)throw Error('Not ready');const db=await connectIsolation(c);await db.$disconnect();spawn('npm.cmd run dev',{shell:true,stdio:'inherit',env:{...process.env,DATABASE_URL:c.databaseUrl,JWT_SECRET:c.jwtSecret}})"

In CMD 2 from project root (same marker and Playwright):
set "EDUPATH_PLAYWRIGHT_MODULE=ABSOLUTE_PATH_TO_PLAYWRIGHT"
set "EDUPATH_5C_ISOLATION=ABSOLUTE_PATH_TO_READY_5C_MARKER"
set "EDUPATH_ISOLATED_PORTS=true"
set "EDUPATH_TEST_CATALOGUE_TREE=true"
node --test tests/browser/unifiedPersistence.test.js
Stop only that test server when finished. All credentials, generated
PDFs, screenshots and test databases must remain private.
