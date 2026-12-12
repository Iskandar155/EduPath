EDUPATH 5C | Unified Education Roadmap
=======================================

Local demo (Windows CMD)
------------------------
Start Laragon MySQL with the existing EduPath schema, catalogue and accounts.
Start the configured Nginx site for edupath.test:8080, or use Vite directly.
Use an already configured private .env (DATABASE_URL, JWT_SECRET; see root README).
Stop an older npm run dev instance in its own terminal first.

cd /d C:\laragon\www\EduPath
npm run dev

Open http://edupath.test:8080 or http://127.0.0.1:5173. Check /api/health.
Sign in as a designated synthetic student. Education Roadmap offers:
  From Career Assessment: latest complete 15-item result; choose a tied top
  interest explicitly. No eligible attempt? Complete one or use Custom.
  Create Custom Roadmap: choose a field, no assessment needed.
The plan loads immediately. Generate Roadmap refreshes the evidence; it does
not save. Tick the optional experimental box for degree predictions only.
Open a qualification link to see the associated degree offering. Open details
and the requirement disclosure for the full route-specific conditions.
Use Mark as preferred on one exact offering if desired, then Save Roadmap.
History -> View -> BM/EN -> PDF prints the saved plan. The PDF summarises
routes and references; the complete condition trees remain in saved details.

Development-only configuration
------------------------------
scripts/local-dev.mjs binds the API to loopback; Vite also uses loopback.
Use a trusted local machine and a local-only reverse proxy. Do not publish a
development server on the internet. npm run server and production do not
receive automatic flags. COURSE_RECOMMENDATION_PREVIEW_ENABLED=false
restores classic entry. COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false
keeps the new workflow but disables predictions. Existing explicit flags win.
For local defaults remove old overrides from your own shell/.env if needed.
COURSE_RECOMMENDATION_MODEL=five-field-v1 is the supported degree selector.

The local launcher checks the existing run-v1 manifest, private source hash,
13 mappings, combined.joblib SHA-256 and Python imports before offering opt-in.
Use the original trusted machine_learning\.venv\Scripts\python.exe or set
COURSE_RECOMMENDATION_PYTHON to its trusted equivalent. The inference bridge
still validates hashes, exact offering fingerprints and model contract.
See docs/PUBLIC-REPOSITORY.txt. The public clone deliberately lacks private
source.json. Do not reconstruct, publish or bypass that evidence. Missing
evidence/dependencies or inference failure leaves unranked references, not
made-up predictions. No training or schema change in this phase.

Contract and evidence boundaries
--------------------------------
Authenticated student POST /api/student/course-recommendations/generate
  {"format":"unified-v1","request":{"mode":"CUSTOM","selectedField":"COMPUTING","experimentalRanking":false}}
For ASSESSMENT omit selectedField initially. NEEDS_FIELD_SELECTION returns
selection.topFields. Grades are read for the authenticated student only after
field resolution. READY returns snapshot plus separate explore references.

1. Saved Form 3 results and selection source. No conversion to SPM.
2. Source-backed structured SPM subject mentions, including alternatives.
   No compulsory package inferred. See original ALL/ANY/AT_LEAST in details.
3. No post-SPM classifier. In catalogue order take one mapped programme per
   available type (Diploma, STPM, Matriculation, Foundation), then distinct
   supported qualification types from displayed degree conditions and finally
   extra distinct programmes, capped at three. Route-only entries carry the
   exact degree offering, requirement IDs and official sources. They do not
   identify a school, establish entry to that pathway or claim progression.
4. Default: up to three distinct unranked degrees. Opt-in: existing sklearn
   classes only for matched pilot offerings, preserving equal tiers. Never
   transfer to another campus. Other programmes remain explorable. No
   predictions available means references only, not a negative decision.
   Subject emphasis is a research assumption; training targets were generated
   by simulation. These are not admission, suitability or employment odds.
5. Only officially sourced career examples linked to displayed degrees;
   an unavailable message otherwise. The optional preference does not replace
   either group or assert that one alternative leads to a particular degree.

Authenticated student POST /api/student/course-recommendations/save
  Send format, snapshot.request as request, snapshot.revision as revision
  and preference (null or {programmeId,offeringId}). No client snapshot.
  The owner lock and serializable transaction handle retries. A new save
  rebuilds and checks evidence including the explorer digest. Changed evidence
  or a mismatched offering returns 409; an identical prior save returns its
  existing ID. Only a preferred extra is frozen from the explorer. History
  and downloads remain owner-scoped without live prediction. No existing
  row is rewritten. Old payloads and snapshot formats retain their handlers.

Verification (12 December 2026)
-------------------------------
On the authorized local checkout, from the project root:
node --test --test-concurrency=2 tests/node/*.test.js
node --test tests/node/unifiedRoadmap.test.js
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py
npm run build

Browser: use installed Playwright with Edge. Set EDUPATH_PLAYWRIGHT_MODULE
to the absolute module path if it is not installed in the project. The Phase
4G demo test uses a ready isolated marker (second student without assessment).
Do not use real accounts. The following optional setup creates ONLY a new
random disposable local database and private tmp marker, not a production seed:
node scripts/phase4g-isolation.mjs --create
set "EDUPATH_DEMO_ENV=PASTE_ABSOLUTE_MARKER_PATH_HERE"
node --test --test-concurrency=1 tests/browser/*.test.js

The new persistence test is separately gated. With ordinary dev stopped,
use a fresh private marker in the first CMD; process-only overrides below
prevent a real database login. Never share the file or generated credentials:
set "EDUPATH_5C_ISOLATION=PASTE_ABSOLUTE_MARKER_PATH_HERE"
node --input-type=module -e "import {readIsolation,connectIsolation} from './scripts/phase4g-isolation.mjs';import {spawn} from 'node:child_process';const c=readIsolation(process.env.EDUPATH_5C_ISOLATION);if(!c.ready)throw Error('Not ready');const db=await connectIsolation(c);await db.$disconnect();spawn('npm.cmd run dev',{shell:true,stdio:'inherit',env:{...process.env,DATABASE_URL:c.databaseUrl,JWT_SECRET:c.jwtSecret}})"
In a second CMD set the same EDUPATH_5C_ISOLATION and Playwright module:
node --test tests/browser/unifiedPersistence.test.js
Stop the isolated launcher before starting normal dev. Keep tmp private.

Observed:
- Existing Node suite 343/343, plus 5/5 new unified tests in a separate run.
  Parallel test Vite servers reported port 24678 contention without test failures.
- Python 18/18 five-field and 10/10 previous course-ranking tests.
- Five existing browser suites passed, including updated entry checks and
  separate legacy six-stage compatibility URLs. Additional isolated browser
  test passed: Vite -> Express -> Prisma/MySQL -> Python, no manual ML flags,
  no preference, repeat Save, second-student denial (detail and PDF),
  History, optional non-pilot preference and original snapshot unchanged.
  Checked 390, 768 and 1440 px, including expanded degree requirements.
  Both synthetic Computing PDFs rendered and were inspected (one page each).
  Only synthetic saves were tested; no real-student writes.
- Five-field model on frozen catalogue via both modes: Computing 3, ICT 2,
  Business Studies 3, Accounting 2, Engineering 3 exact degree offerings.
  Grade counterfactuals changed Computing and Business tiers. No claim of
  full catalogue coverage or three different predictions per field.
- Separate read-only local catalogue check without ML or student queries:
  three post-SPM alternatives per field; named options + route-only counts:
  Computing 2+1, ICT 1+2, Business 1+2, Accounting 2+1, Engineering 3+0.
  Availability depends on the current catalogue and displayed degree set.
- Vite production build passed with a large-chunk warning. Normal local
  startup served React and database-backed health through edupath.test:8080.
