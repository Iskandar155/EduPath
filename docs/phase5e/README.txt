Academic Results redesign | Phase 5 verification checkpoint
==========================================================
Separate from the earlier catalogue report below. Counts overlap; do not sum.

5F.3 — HOLD pending residual-risk approval. See dependency-review.md.
Zod 3.25.76 -> 4.6.7 only. Reviewed 20 server consumers and the offline
draft checker. No new business limits, schema or UI changes. No staging.
Full and omit-dev npm audits: 0 critical, 12 high, 1 moderate package entry.
Both dependency trees valid. Node 397/397 (concurrency 2, no skips), focused
52/52 plus 3 migration tests covering 14 rejected requests. MySQL rollback
1,532 HTTP checks, fingerprint unchanged on reconnect, Roadmap enabled.
Isolated snapshot API 31/31. Prisma validation and production build passed.
Python ML 158/158 retained. Bundle-size and Prisma config warnings remain.

Browser startup: reproduced the original 30 s timeout with fresh Vite cache,
no API required. Relative to launch, listening at 117 ms, /login HTTP 200
at 8,099 ms, main.jsx at 36,073 ms and App.jsx at 36,099 ms. HTML readiness
did not imply module readiness. After verifying synthetic login/JWT, require
both transformed JavaScript responses (status, MIME, content) before normal
navigation. One attempt, unchanged browser and suite deadlines. Isolated
Vite scans index.html instead of treating private HTML captures as entries.
This does not establish that all cold starts have identical timing.
Fresh cold-cache full browser run: 12/12 passed, zero skips or retries.
Isolated Academic Results UI 38/38; no runtime exceptions. Two fresh demo
databases and their private marker files removed; academic fixture returned
to zero users, subjects and snapshots. Test ports released. Synthetic output,
logs, recovery files and caches remain local. Standard index scan clean;
optional index identity scan still sees seven old fixtures until staging.

5F.3 files: package.json, package-lock.json, server/index.js, this README and
dependency-review.md were already in the inventory. Additional paths:
  scripts/check-coverage-draft.mjs
  server/assessmentRoutes.js
  server/catalogue.js
  server/catalogueRoutes.js
  server/reportRoutes.js
  server/requirementRoutes.js
  server/requirementSchema.js
  server/validation.js
  tests/browser/authScreen.test.js
  tests/node/validationMigration.test.js
  vite.config.js
Together with the inventories below: 48 review candidates, 4 local only.

5F.2 dependency remediation — HOLD. Extend the 35-file 5F.1 inventory below
with package.json and package-lock.json. Only those two dependency files and
the two documents in docs/phase5e changed in 5F.2. See dependency-review.md
for the batch results, remaining advisory paths and Zod migration proposal.
No application, model, schema or applied migration changes in this step.
Full audit 27 -> 14; production installation 21 -> 14. No critical findings
remain; 13 high and one moderate package entries remain in both reports.
The existing index was not staged: standard audit clean, seven previous
fixture collisions still visible there. Check the actual index after approval.

Fresh 5F.2: Node 394/394, concurrency 2, no skips; MySQL rollback 1,532
HTTP checks and matching fingerprint after reconnect, Roadmap enabled;
isolated API 31/31, Academic Results UI 38/38. Prisma validation and build
passed. Python 158/158 retained, not rerun. No automatic audit fix applied.
Browser verification: initial runner could not bind while the academic UI
test owned 4105. After release, the first full run's summary was lost at
session interruption. Repeated with local reporting: 11/12 passed, no skips.
authScreen.test.js:42 timed out at 30 s loading /login before form checks.
The unchanged isolated test passed separately (10.8 s) on the warmed server.
This does not establish a clean cold start. Investigate startup readiness
and rerun without weakening the timeout. Other 11 tests passed including
real ML, dashboard, reminders, ownership, saved plans and PDF.
Three newly provisioned synthetic browser databases were removed after
identity checks; test ports released. Private fixture directories remain
ignored under tmp/ because local cleanup was blocked. No staging or push.

5F.1 remediation checkpoint — publication HOLD (supersedes 5F findings below)
The old admin guard missed students with only historical results; account
deletion would cascade to their snapshots. The route now locks the student
row FOR UPDATE before all educational checks and deletion in one READ COMMITTED
transaction. A snapshot insert first holds a parent FK lock; deletion waits
and sees the committed snapshot (409). Deletion first leaves no parent for a
later insert. Empty accounts remain deletable (204). This is an API guarantee,
not protection against privileged direct SQL. No migration or FK change.

Fresh 5F.1: isolated snapshot checks passed; API 31/31 including concurrent
insert, rollback, retention and authorization. Isolated users and snapshots
both zero after cleanup. Rollback-only MySQL: 1,532 HTTP checks, matching
fingerprint after reconnect and authenticated Roadmap capability enabled.
Node 394/394 (concurrency 2, zero skipped), academic UI 38/38, Prisma
validation and production build passed. Standalone profile, account menu and
dashboard checks passed after updating stale selectors, V2 progress fixtures,
unread response and transaction harness. Dashboard checked 12 destinations.
Python, full browser, catalogue and assessment suite results below are retained.

Seven fixture collisions replaced with fictional numbers or a test DB suffix;
matches in existing history did not establish actual personal data exposure.
No history rewrite. The unchanged index passes standard audit but still has
seven identity matches. Rescan both modes on the actual index before release.
Test credentials generated at runtime where needed; browser overrides:
EDUPATH_BROWSER_PATH and, for standalone Playwright scripts,
EDUPATH_PLAYWRIGHT_MODULE. Keep local test output, mockups, backups and .env
private. See dependency-review.md for unresolved production advisories and
the separate proposed upgrade plan. No package or lockfile changes.

Review inventory (not staged):
  README.md
  docs/phase5e/README.txt
  prisma/schema.prisma
  scripts/approval-integration-cases.js
  scripts/assessment-integration-cases.js
  scripts/catalogue-integration-cases.js
  scripts/course-details-integration-cases.js
  scripts/current-catalogue-integration-cases.js
  scripts/reference-admin-integration-cases.js
  scripts/test-integration.js
  scripts/test-profile-navigation.js
  scripts/test-student-account-menu.js
  scripts/test-student-dashboard.js
  server/academicResults.js
  server/index.js
  src/App.jsx
  src/student-explorer.css
  tests/node/personalProfile.test.js
  tests/node/phase4gIsolation.test.js
  tests/node/studentDashboard.test.js
  docs/phase5e/dependency-review.md
  prisma/migrations/20261223000100_academic_result_snapshots/migration.sql
  public/images/academic-result-history-hero.png
  public/images/academic-results-background-waves.png
  public/images/academic-results-hero-mark.png
  public/images/academic-results-hero.png
  public/images/academic-results-laurel-symmetric.png
  public/images/academic-results-next-step.png
  scripts/test-phase5b-snapshot.mjs
  scripts/test-phase5c-api.mjs
  scripts/test-phase5d-ui.mjs
  server/academicResultSnapshots.js
  src/academicAnalysis.js
  tests/node/academicAnalysis.test.js
  tests/node/academicResultSnapshots.test.js
Local only (unused variants and private reference extraction helper):
  public/images/academic-results-laurel.png
  public/images/academic-results-sidebar.png
  public/images/edupath-logo-transparent.png
  scripts/extract-academic-reference-crops.mjs

5E.3 final run: rollback-only MySQL integration passed 1,532 HTTP assertions.
The existing-record fingerprint matched after reconnect. Authenticated synthetic
student Roadmap capability was enabled. Node passed 394/394 (concurrency 2,
no skips); Prisma validation and production build passed. The retired generation
endpoint returns 409 ROADMAP_REQUIRED without writing. V2 assessment and
Roadmap exploration are separate from saving an immutable plan.

Earlier verification retained, not rerun in 5F: Python ML 158/158, browser
regression 12/12, Academic Results API 22/22, Academic Results UI 38/38,
catalogue/scope 23/23 and Assessment V2 API 61/61.

5F pre-commit: Prisma validation and production build passed; all six migrations
reported current. Ten focused Node checks passed. A separate in-memory Express
check passed 27 access, validation and method assertions. Account deletion still
needs a snapshot-only retention guard; do not publish pending security review,
dependency triage and fixture privacy clearance. No release commit yet.

Non-blocking warnings: Vite WebSocket port 24678 contention during Node tests,
deprecated package.json Prisma configuration, and a JS bundle over 500 kB.
Use npm run dev and confirm COURSE_RECOMMENDATION_PREVIEW_ENABLED=true via
the authenticated capability check in the main README.

EduPath 5E | Programme coverage & evidence review | 14 December 2026
====================================================================

Scope and counts
----------------
Read-only Prisma inventory, not an admissions or current intake list. Rechecked
the Phase 5D baseline on this catalogue before changes. No live DB edits,
migration, import, model changes, score changes or rewrite of saved plans.

                                  Programme IDs      Offering IDs
                                   5D -> 5E           5D -> 5E
Named roadmap candidates          125 -> 148         237 -> 270
General route context               2 ->   5           2 ->   6
Browse only                         9 ->   9         117 -> 133
Excluded                          337 -> 311         687 -> 634
Total                             473 -> 473        1043 -> 1043
Exact experimental profiles*       20 ->  20          28 ->  28
*Subset of candidates; a matching profile does not guarantee a prediction.

Field               Diploma  Matric  Asasi  Named post  Degree  ML post/degree
Computing                 4       1      0           5      18       0/3
ICT                       1       0      0           1       5       0/2
Business Studies         12       0      0          12      30       1/3
Accounting                3       2      0           5       2       1/2
Engineering              12       1      1          14      56       4/4
Totals                   32       4      1          37     111       6/14

summary.json records promotions, losses (none) and exact general route offering
IDs by field. programmes.json covers every record, including no-offer cases.
Join offerings.json by programmeId to see exact status, missing fields, campus,
source ID, publication/verification, ML result and reasons. One eligible campus
does not validate another. A programme with one candidate campus can also have
browse-only offerings. No duplicate nonblank official codes or exact names
(trimmed, case-insensitive, same provider and level) found. This is not proof
that differently named historical awards are distinct. No records merged.

Evidence and boundaries
-----------------------
shared/coverageEvidence.json holds the reviewed source URLs, document sections
or course topics and rationales for 23 additional named records and three broad
routes. These are project field interpretations, not official approval, Form 3
subject weights or changes to the source provider's classification. Sources
were targeted where there was a plausible link; not all excluded programmes
have independently confirmed curriculum. Examples: UTM AI (454), UiTM AT113
(60), UPSI AC10 (289), UTHM BDC (335). The last has specific aeronautical
engineering content alongside professional piloting, superseding its earlier
negative test. Legacy 135 mappings tested separately. Ambiguous awards may
span several fields; inclusion here is a guidance link, not exclusivity.

Identity must match before using new guidance. CS291 #524:475 alone gets an
undated UiTM Machang campus reference (joint programme with UMK) from its
faculty page. Bound to source hash and exact offering, never applied to another
session, stored campus or explicit override. Not intake confirmation. All
corrections are reversible application references, not new publication status
or database edits. No unrelated campus, duration, code or requirement copied.

The general STPM streams remain separate. UTM Foundation #398 (two sites),
KPM Science #455 and UiTM PI080 #489 are context only, not additional named
matches. Check which stream applies. General routes are grouped by level, can
appear on later pages even if a specific programme exists, and have no ML
prediction or preference button. They do not assert progression to any degree.
Both modes share the same pool. Reference order is not academic rank. Explore
or page through further choices; do not use Form 3 grades as SPM eligibility.
Generated plans keep guidance links, exact offerings and requirements; old
snapshots without these optional fields remain readable.

Review queue
------------
311 excluded: 183 outside current scope in the reviewed inventory, 124 needing
field evidence (including mixed awards), 2 historical/inactive (#22, #24),
2 requiring identity review (#332, #341). Outside vs uncertain is conservative
internal triage using prior identity, award and faculty; not a source-backed
classification for admission or a mechanism for adding candidates. Changed or
new unknown records require review. See each offering, not only the primary
programme reason. Across all statuses, overlapping gaps are 340 campus, 97
applicable requirements and 34 duration. Do not interpret as unique programmes.

Nine exclusively browse-only: #18-21 need actual offerings; #218/219 need
applicable campus evidence; #361 needs conditions for the exact award (title
discrepancy); #394/395 need a campus for the relevant offering, not a transfer
from an older listing. Additional incomplete campuses stay browse-only.

Only 28 of 270 eligible offerings have exact experimental profile matches.
For the 128 named programmes with none: 104 have no reviewed curriculum link
in this evidence set, 23 have source leads but need a reviewed curriculum to
Form 3 subject bridge, and #322:284 needs computer science vs ASK clarification.
See readiness and missingProfile per programme including siblings of covered
courses. None of these gaps justifies automatic emphasis, labels or retraining.
For future versions check exact delivery, course/module description and school
topic, resolve ambiguity, document emphasis and independent review, fingerprint
each offering, then evaluate on disjoint students and unseen profiles. Existing
synthetic labels measure policy agreement only. Flags and integrity checks
unchanged. Private evidence missing => NOT_CHECKED, not zero actual coverage.

Admin and review procedure
--------------------------
Manage Degree Programmes > Recommendation coverage / Liputan cadangan.
Refresh, filter by status or missing facts, search ID, code or campus, expand
an award, inspect individual offers. ADMIN only, GET /api/admin/catalogue/coverage
(no-store). Propose mapping downloads an unpublished draft. Keep it outside
Git in tmp; do not enter personal data. Example Windows CMD from project root:
  node scripts\check-coverage-draft.mjs tmp\mapping-draft-454.json
The read-only validator checks current revision, identity, field, rationale
and official host, not the truth of the URL or its contents. No import button.
A separate reviewer must verify the actual curriculum, provider, code, level,
session and offering facts and document a decision. For approved mappings only,
review a versioned patch to shared/coverageEvidence.json, bump scope version,
refresh tests and audit into a fresh directory, compare added/lost records,
and require maintainer review before release. Do not use this to bypass
separate publication/requirement review or to activate ML.

Validation (Windows CMD, configured local environment)
-----------------------------------------------------
  node scripts\audit-phase5e.mjs
  node scripts\audit-phase5e.mjs tmp\fresh-coverage
  node scripts\check-phase5d.mjs
  node --test tests\node\phase5e.test.js
  node --test --test-concurrency=2 tests/node/*.test.js
  machine_learning\.venv\Scripts\python.exe machine_learning\catalogue_tree_v1\test_catalogue.py
  machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
  machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py
  node --test --test-concurrency=1 tests/browser/*.test.js
  npm run build

Use `node --test --test-concurrency=2 tests/node/*.test.js` for the complete
resource-safe Node regression run. Default-parallel `npm test` has previously
reported resource-related failures; the exact worker failure mechanism has not
been established, so do not attribute it to a specific test or runtime cause.

Audit output uses exclusive creation. Live verification requires local MySQL
catalogue and authorized private evidence; see Phase 5D for model setup. Browser
suite requires Playwright, browser and local demo fixtures. Only run persistence
with the isolated Phase 4G/5C marker and corresponding isolated dev process,
never the student DB. Set EDUPATH_TEST_CATALOGUE_TREE=true for the expanded test.
Do not publish markers, credentials, browser output or research files.

Executed locally:
- All ten live field/mode checks passed, synthetic student inputs, exact campus
  sets, ML matches, five qualification levels and paged route references.
- Full Node 354/354 after refreshing two scope identifiers in the synthetic
  Phase 1 example. Then 5/5 targeted including the new draft validation test.
- Python 4 + 18 + 10 passed. No new training.
- Browser initial 4 passed, one cold-start navigation timeout, one isolated
  test skipped. Navigation allowance aligned to 60s with coursePreview; rerun
  passed unchanged assertions. New admin test passed (mock HTTP); isolated
  npm run dev and unified persistence passed separately, including save/retry,
  ownership, history, PDF response and mobile. Seven distinct browser cases
  passed across runs, not one green combined invocation. No real student Save.
- Vite production build passed, existing large JS bundle warning (>500 kB).
