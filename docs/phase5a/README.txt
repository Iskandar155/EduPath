PHASE 5A - FULL SYSTEM COMPLETION AUDIT
=======================================
Read audit-report.txt first. EduPath's supported local FYP workflow is functional,
but high-priority cross-module and delivery gaps prevent a broad fully-developed
claim. This phase made NO production application/model/schema/database changes.

Deliverables
- audit-report.txt: findings A-I, exact model coverage and confirmed defects.
- module-checklist.txt: all 12 modules; implemented/tested/missing/bugs/dead code/
  dependencies/priority, without pretending page loads prove every form works.
- ranked-backlog.txt: priorities and suggested Phase 5B acceptance criteria.
- test-results.txt: executed checks, prior evidence and explicit untested areas.
- runtime-evidence.json: read-only catalogue, exact pilots, synthetic inference,
  API status BEFORE dev-server recovery, schema checks and reproducible bug probes.
  See test-results.txt item 9 for the successful recheck. No personal records.
- browser-route-evidence.json: 20 real authenticated synthetic route smoke checks.

Windows CMD - repeat locally
cd /d C:\laragon\www\EduPath
node --test --test-concurrency=2 tests/node/*.test.js
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py
npm.cmd run build

For local URL checks, start Laragon MySQL and Nginx. If neither 5173 nor 4000
is listening, run npm.cmd run dev once and leave that terminal open.
In a second CMD from the project root, with an EXISTING ready isolated Phase 4G
private marker (use the persistence fixture for stored snapshot checks):
set "EDUPATH_AUDIT_DEMO_ENV=<absolute private environment.json path>"
node scripts\audit-phase5a.mjs
set "EDUPATH_PLAYWRIGHT_MODULE=<local installed playwright module path>"
node scripts\audit-phase5a-browser.mjs "%EDUPATH_AUDIT_DEMO_ENV%"

The audit script reads the current .env database catalogue/columns but does not
write SQL; synthetic model inputs are separate in memory. Its optional HTTP probes
use only the validated isolated marker. The browser script rejects a non-isolated
marker and blocks write API requests other than login/read-only preview.
No DB is created by these audit scripts. Do not point browser tests at real accounts.
Do not print/commit the private marker. Commands preserve previous research files.

Existing five-browser-suite repeat (a SECOND demo student without assessment is
required by phase4gDemo; use the prepared pristine demo, not the persistence fixture):
set "EDUPATH_DEMO_ENV=<ready pristine Phase 4G demo marker>"
node --test --test-concurrency=1 tests/browser/*.test.js

Model audit requires authorized local private source.json and matching artifacts.
No validation bypass or synthetic researcher approval is offered. Public-clone
limitations are also documented in docs/PUBLIC-REPOSITORY.txt.
Database instances and ignored screenshots/logs are kept local. Source URL domains
and verification flags are inspected as recorded facts, not independently renewed
official-source verification. No university entry requirements were fabricated.

Next phase recommendation: fix snapshot/count adapters and agree new-flow default
navigation policy; do not retrain, redesign or bulk-update catalogue as a shortcut.
