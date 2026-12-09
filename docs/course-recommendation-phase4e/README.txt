EDUPATH PHASE 4E — FIVE-FIELD WEB INTEGRATION
Experimental FYP recommendations, NOT admission decisions.

Architecture and navigation
---------------------------
Student sidebar -> Education Roadmap (/student/roadmap) -> existing Explore custom
course options link -> ?workflow=course&mode=CUSTOM. Completed Career Assessment
has the existing ASSESSMENT entry; the preview also offers From Career Assessment.
The existing opt-in checkbox requests experimentalRanking:true. No page redesign.
Exact entry components: src/EducationRoadmap.jsx, src/CareerAssessment.jsx and
src/CoursePreviewEntry.jsx (existing routes/navigation preserved).

POST /api/student/course-recommendations/preview
  Existing JWT authentication + STUDENT authorization -> authenticated account's
  Form 3 records -> latest current completed assessment (or manual CUSTOM field)
  -> existing scope/evidence/visibility filters -> server/courseRanking.js
  -> server/fiveFieldCourseModel.js -> stdin-only predict_web.py
  -> existing run-v1/combined.joblib Pipeline.predict -> class tiers -> at most 3.
Selected field is resolved BEFORE academic prediction; ties require student choice.
The model never predicts or overrides the selected field.

POST /api/student/course-recommendations/generate and /save are unchanged.
They recompute the same preview and retain stale-evidence checks, exact identities,
transaction serialization, idempotent saves and historical snapshot rendering/PDF.
No new save endpoint, schema, migration, seed, model training or student mutation.
Only an explicit existing Save action persists a new roadmap.
The existing academic freshness reader now also recognises subjectCode in
course-anchored snapshots, avoiding a false changed-grade warning. Legacy code and
subject.code formats still work; no historical snapshot is rewritten.

Legacy Top 3 is separate: roadmapEngine.js (legacy roadmap) and the transparent
courseCandidateCatalogue order (reference preview). Neither is replaced by default.
Phase 4C remains available explicitly; it is not mistaken for the five-field model.

Safety and compatibility
------------------------
Both existing server flags must be true; a server-owned model selector chooses
five-field-v1. Request bodies cannot supply grades, student IDs or model paths.
The Python bridge loads ONLY the fixed trusted local artifact, verifies its SHA256
and source manifest, validates 17 features/classes and invokes actual sklearn.
No simulation policy, deterministic suitability rule, probabilities or retraining
is used at inference. Two jobs maximum, 15-second timeout, bounded stdin/stdout,
generic errors and no grade logging or student files. Failure preserves browsing.

The Phase 4D.4 sorted-key fingerprint format differs from Phase 4C's insertion-order
hash. The adapter uses the correct existing canonical format, without rehashing or
changing any stored profiles/artifacts. Entire exact offering evidence is checked.
Live Prisma Date values are first serialized to their JSON ISO strings before
sorting keys. This keeps native database results identical to frozen JSON evidence;
an actually changed timestamp or other course fact still invalidates the mapping.
Changed requirements/campus/identity/facts fail closed until an explicitly reviewed
profile revision exists. Predictions are never transferred to another offering.

Missing or duplicate relevant grades abstain, not F. Missing non-emphasised values
remain null and use the model's fitted preprocessing. F grades do not reject a
course. Unsupported programmes, levels and campuses remain available to explore.
All requirement groups, source status and future admission information are retained.

Pilot coverage (frozen catalogue 2026-12-08)
-----------------------------------------
Computing:   413/375, 414/376, 417/379 (3 degrees)
ICT:         187/1873, 363/325 (2 degrees)
Business:    167/1822, 165/1812, 169/1836 (3 degrees)
Accounting:  115/1729, 449/411 (2 degrees)
Engineering: 399/361, 400/362, 404/366 (3 degrees)
These are programmeId/offeringId pairs, not interchangeable campuses.
13 of 120 snapshot-visible programmes; 107 outside model coverage. No pilot diploma.
This is NOT full-catalogue Top 3 coverage. Live coverage must be audited separately.

Computing and Business can change relative class tiers when grades change.
ICT, Accounting and Engineering use identical profiles within their fields and
legitimately tie. Code/name/ID order within equal classes is display-only.
STRONG_FOUNDATION / DEVELOPING_FOUNDATION / PREPARATION_PRIORITY are experimental
synthetic-policy classes, not official thresholds or independently validated advice.
Three Business profiles were researcher-adopted provisional assumptions. Other ten
remain proposed research assumptions. All training labels were simulation-generated,
not individually reviewed educational ground truth. No reviewer identity is exposed.

Exact Windows CMD commands (from project root)
---------------------------------------------
cd /d C:\laragon\www\EduPath
set COURSE_RECOMMENDATION_PREVIEW_ENABLED=true
set COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=true
set COURSE_RECOMMENDATION_MODEL=five-field-v1
set COURSE_RECOMMENDATION_PYTHON=C:\laragon\www\EduPath\machine_learning\.venv\Scripts\python.exe
npm run dev

Start MySQL Laragon first. Use the existing student login and saved Form 3 grades.
Open http://localhost:5173/student/roadmap, Explore custom course options, choose
a field and tick Try experimental Decision Tree ranking. Select an exact offering,
Generate Roadmap, then Save only when desired. ASSESSMENT requires a completed
current assessment; CUSTOM does not. Existing domain proxy may also be used.
Do not start a second dev instance if ports 5173/4000 are already occupied.
Restart your own existing backend with these process flags instead.

Rollback: stop that dev process, then in the same CMD window:
set COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false
set COURSE_RECOMMENDATION_MODEL=phase4c
npm run dev
To hide the entire course preview, additionally set
COURSE_RECOMMENDATION_PREVIEW_ENABLED=false before restarting.
These instructions do not edit .env; the new workflow was not enabled automatically.
Previously saved course-anchored roadmaps/PDFs remain readable with the flags off.

Tests and read-only live audit
-----------------------------
node --test tests/node/fiveFieldIntegration.test.js
npm test
npm run build
node scripts/audit-five-field-integration.mjs
node scripts/audit-five-field-integration.mjs --snapshot

Optional live-catalogue integration test (read-only MySQL, synthetic student):
set RUN_EDUPATH_LIVE_CATALOGUE_TESTS=true
node --test tests/integration/fiveFieldLive.test.js
set RUN_EDUPATH_LIVE_CATALOGUE_TESTS=

The audit only reads catalogue tables; writes its report to
docs/course-recommendation-phase4e/live-coverage.json, not MySQL.
--snapshot reads only the frozen 2026-12-08 catalogue and writes frozen-coverage.json;
it cannot establish current live-database coverage. An unavailable live audit writes
live-audit-status.json with a generic error, without exposing database credentials.
The next successful live audit updates that status and live-coverage.json. The
optional live integration test calls real Express/JWT preview/generate endpoints
and the fitted Python model using live catalogue queries and synthetic grades;
it never reads actual students or calls Save. See live-predictions.json.

Browser tests use locally installed Playwright/Edge. Example bundled runtime:
set EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright
node --test tests/browser/fiveFieldIntegration.test.js
node --test tests/browser/coursePreview.test.js

Browser integration serves actual React/Vite and Express/JWT over HTTP and actually
invokes Python/model. It uses the frozen real catalogue plus synthetic accounts,
grades and assessment, with saves confined to memory. It does NOT create students
or change live MySQL. The isolated fixture deliberately returns unavailable legacy
roadmap data while verifying its normal entry link reaches the new workflow.
See test-results.txt for executed checks, failures and live-environment limitations.
