PHASE 4G - FINAL STABILIZATION AND FYP DEMO PREPARATION
=====================================================
Starting commit: 21d0f5600eaee3311294c441750c5896335156ce (Phase 4F).
Scope: test-contract resolution, isolated persistent verification and local demo
tooling/documentation. No production UI redesign or recommendation changes.

Deliverables
------------
legacy-test-resolution.txt - rationale for all four updated legacy tests.
persistence-results.json / persistence-report.txt - actual committed SQL results.
demo-guide.txt - Windows CMD setup, synthetic account usage, checklist, expected
  outputs, explicit experimental flags and troubleshooting.
presentation-script.txt - approximately six-minute FYP demonstration script.
test-results.txt - executed tests, initial failures, fixes and limitations.
pdf-checks.json - actual downloaded post-restart PDF text/page-boundary checks.

Code/test files
---------------
scripts/phase4g-isolation.mjs: creates a NEW strictly named loopback MySQL database;
  verifies URL/schema identity, applies existing Prisma schema only to that new
  database, copies only the frozen public course catalogue, generates synthetic
  accounts/passwords and saves a private marker under ignored tmp/.
scripts/phase4g-server.mjs: isolated backend, localhost only, explicit ML switch,
  isolated JWT and uploads, safe shutdown and demo identity endpoint.
scripts/phase4g-demo.mjs: unchanged Vite frontend on 5174, API/uploads proxy to the
  matching isolated backend on 4001. Refuses a mismatched backend.
scripts/verify-phase4g-pdf.py: reuses existing PDF validation for the new sample.
tests/node/studentScope.test.js: four obsolete assertions replaced with explicit
  compatibility checks and added CURRENT-engine field-preservation assertions.
tests/node/phase4gIsolation.test.js: rejects production, external, malformed and
  mismatched database targets before use; accepts strictly isolated local target.
tests/integration/phase4gPersistence.test.js: real committed synthetic SQL records,
  two API processes racing Save, process restart, identity/history/PDF/ownership,
  current assessment and grade-sensitive real five-field model invocation.
tests/browser/phase4gDemo.test.js: actual demo CMD launchers, real login, Custom
  without assessment, model invocation and responsive widths; read-only rehearsal.
tests/browser/coursePreview.test.js: cold Vite navigation allowance 60s instead
  of default 30s, retaining all functionality and runtime-error assertions.
docs/course-recommendation-phase4e/website-predictions.json: refreshed synthetic
  browser observations; not real-student evidence.

Isolation and preservation
--------------------------
No test records are inserted into the actual student database in Phase 4G.
No existing database is reset, seeded, dropped or migrated. The setup uses CREATE
DATABASE without IF NOT EXISTS (refuses reuse), generates the name internally,
and executes db push only with the newly validated datasource environment.
No --force-reset / --accept-data-loss flags are used. No cleanup deletes anything.
Frozen catalogue dependencies are checked; unsupported dependencies abort instead
of being silently rewritten. Existing programme IDs/offerings are copied exactly.
The production .env, Prisma schema, model artifacts, catalogue, assessment scoring,
saved history, PDF renderer, branding and main application source are unchanged.

Private markers include connection credentials and generated demo passwords.
They remain under tmp/ and MUST NOT be force-added or published. PDFs/screenshots
also remain ignored. Database files stay in MySQL, never the Git repository.
Separate demo/test schemas are retained for inspection, including failed test
attempts. Only synthetic data is in them; remove them manually only after deciding
they are no longer needed. No automatic destructive cleanup command is supplied.

Exact Windows CMD test commands
-------------------------------
cd /d C:\laragon\www\EduPath
node --test tests/node/studentScope.test.js tests/node/courseRecommendation.test.js
node --test tests/node/phase4gIsolation.test.js
node --test --test-concurrency=2 tests/node/*.test.js
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py

Start Laragon MySQL, then explicitly opt into creating an isolated test database:
set RUN_EDUPATH_PHASE4G=true
node --test tests/integration/phase4gPersistence.test.js
set RUN_EDUPATH_PHASE4G=
Each execution creates a new private synthetic environment; it never reuses the
actual student DB or an existing demo. Requires local CREATE DATABASE permission.

For all browser tests, use an existing locally authorized Playwright installation:
set EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright
set "EDUPATH_DEMO_ENV=<absolute path to your ready private environment.json>"
node --test --test-concurrency=1 tests/browser/*.test.js
set EDUPATH_DEMO_ENV=
The demo browser test requires ports 4001/5174 free and a synthetic second student
with no assessment. Without EDUPATH_DEMO_ENV that test is explicitly skipped.
courseRanking.test.js reads the actual catalogue only; all its student data is
mocked. Phase 4F rollback integration is NOT rerun against production in Phase 4G.

With Python providing pypdf/pdfplumber and Poppler on PATH:
python scripts\verify-phase4g-pdf.py
pdftoppm -scale-to 1000 -png docs\phase4g\persistent-course.pdf docs\phase4g\persistent-page
Inspect every page; text assertions do not establish visual quality alone.
npm.cmd run build

Limits that remain intentional
------------------------------
13 exact degree offerings only (3/2/3/2/3 across the five fields), not full-catalogue
ML coverage. Grade changes can alter Computing/Business within-field comparisons;
identical profiles in ICT/Accounting/Engineering retain ties. No fabricated scores.
Synthetic-policy evaluation is not real educational validity or admission success.
Public clones lack private integrity-checked evidence; authorized local evidence
is still required. No hashes/approval checks were bypassed to make the demo run.
API process restart is verified; MySQL service restart, OS restart and power-loss
durability are not tested. No real-student records/PDFs were used for persistence.
Mobile/tablet tests are desktop-browser viewports, not physical-device testing.
The legacy hybrid roadmap remains available for compatibility; demonstrate the
explicit new course workflow, not claim the old hybrid algorithm is the new model.
