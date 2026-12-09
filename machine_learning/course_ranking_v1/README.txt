EDUPATH PHASE 4C - DEFAULT-OFF SYNTHETIC COURSE ALIGNMENT EXPERIMENT
Start with labelling-policy.txt and evaluation-report.txt.

Do not describe 100% synthetic policy agreement as real educational accuracy.
Do not upload grades, use expert-review labels or enable this for all students.
Original ML datasets/models, Phase 4A/4B approval workflows and MySQL are intact.

FILES
model_contract.py: fixed grade encoding, course mask and experimental policy.
train.py: 300 new artificial profiles, grouped train/holdout/CV, baseline/tree.
bundle-v1/: dataset.json, model.joblib, manifest.json, evaluation.json,
  counterfactuals.json, tree.txt and tree.dot. This is the ONLY active artifact
  location used by the opt-in adapter, not a production-validated model.
run-v1/: initial incomplete attempt retained; JSON serialization of numpy int64
  failed and was fixed. NOT loaded by inference. No old model was overwritten.
predict.py: fixed-path local artifact verification and sklearn.predict calls.
build_registry.mjs: SELECT-only audit of ALL currently visible scoped catalogue
  courses, plus exact Phase 4B candidate identity matching. Never copies subject
  mappings into other campuses or modifies Phase 4A UNKNOWN decisions.
registry-v1.json: draft experiment features for exact offerings only.
coverage-v1.json: every visible scoped course/offering and missing-feature status.
live-audit-v1.json: actual catalogue + synthetic student inputs/in-memory saves.
audit_live.mjs: repeatable read-only integration diagnostic, output refuses overwrite.
test_model.py, test-results.json: tests and honest limitations.
../course_ranking_v1_catalogue_2026-12-08/: separate original-structure snapshot
  read from the real MySQL catalogue. No student data included.

APPLICATION FILES CHANGED / ADDED
server/courseRanking.js (new): bounded local Python subprocess adapter, abstention,
  fingerprint checks, distinct-programme grouping and full exploration list.
server/courseRecommendation.js: optional experimentalRanking input, same original
  field resolution, untruncated candidate enumeration for experimental mode.
server/courseRecommendationRoutes.js: flag-gated capability only; existing auth.
server/courseRoadmap.js: permits explicit browse-list selection, preserves model
  provenance and exact offering prediction scope in NEW snapshots only.
server/roadmapReport.js: experimental provenance disclaimer for new snapshots.
src/CoursePreview.jsx: unchecked opt-in, experimental cards, all-course explorer.
src/coursePreviewModel.js: explicit mode request and browse-list selection.
src/CoursePreviewEntry.jsx: experiment capability from the server.
src/CourseAnchoredJourney.jsx: saved/new experimental provenance, no redesign.
src/course-preview.css: compact toggle/explorer spacing only.
.env.example: documents two OFF flags and optional trusted Python executable.
tests/node/courseRanking.test.js (new), tests/browser/courseRanking.test.js (new),
tests/node/coursePreviewFrontend.test.js (two additional cases; old cases kept).
dist/: regenerated frontend build output.

API
POST /api/student/course-recommendations/preview with normal authenticated
student session and optional experimentalRanking:true. Defaults remain unchanged.
Examples (bodies only; never send userId, grades or model paths):
{"mode":"CUSTOM","selectedField":"BUSINESS_STUDIES","targetQualificationLevel":"DIPLOMA","experimentalRanking":true}
{"mode":"ASSESSMENT","targetQualificationLevel":"BACHELOR_DEGREE","experimentalRanking":true}
For tied highest interests, explicitly add selectedField from server topFields.
Academic grades cannot change that field. CUSTOM needs no assessment.

New experimental response fields: ranking, browseCourses and course.experimental.
courses contains at most 3 distinct predicted programmes; browseCourses contains
all remaining visible field/level-matched courses, including unsupported ones.
recommendedOfferingId is explicit. Picking another campus does NOT inherit its
prediction. Form 3 grades, reference requirements and decisions remain separate.
Equal classes are ties; code/name/ID sorting is display-only, never academic merit.
Model unavailable/missing evidence -> no pretend predictions; browsing still works.
Existing Generate and Save endpoints are reused; no new persistence schema.
All previews remain read-only. Actual production Save requires explicit user action.

EXACT WINDOWS CMD COMMANDS
cd /d C:\laragon\www\EduPath

Use the existing ML virtual environment (tested sklearn 1.9.1):
machine_learning\.venv\Scripts\python.exe -m unittest discover -s machine_learning\course_ranking_v1 -p test_model.py -v
node --test tests/node/courseRanking.test.js tests/node/courseRecommendation.test.js tests/node/courseRoadmap.test.js tests/node/coursePreviewFrontend.test.js
npm run build

Full regression suite (currently four documented legacy studentScope failures):
npm test

Reproduce training without overwriting any artifact:
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\train.py --out machine_learning\course_ranking_v1\reproduction-01
Do not point inference at another run implicitly. New artifact deployment needs
an explicit reviewed revision and compatibility/integrity tests. Do not copy
synthetic targets into machine_learning/data_collection or course_evidence_v1.

Read-only catalogue audit scripts were already run. They refuse overwriting
registry-v1.json/live-audit-v1.json. To repeat, create a new script/output revision
and review changed source evidence; do not silently replace the frozen registry.
The registry format enumerates mappings, not five fixed hard-coded programme IDs.
Add future supported exact course/offering mappings only with source evidence.
The current trained feature domain accepts one subject or pairs among the first
six subject codes; other masks abstain pending a separate model/data revision.

Optional browser verification using the existing bundled Playwright installation:
set "EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright"
node --test tests/browser/courseRanking.test.js
This uses Edge headless, the real catalogue read-only, and synthetic user/grades.
It does not sign in as a real student or save to MySQL.

RUN LEGACY PROJECT (unchanged default)
Start Laragon MySQL, then run npm run dev if ports 5173/4000 are free.
Do not launch a second Vite instance if the project is already running.

ENABLE ONLY FOR A LOCAL EXPERIMENT REVIEW SESSION (optional)
Stop your existing npm dev process first, then in a fresh CMD:
set COURSE_RECOMMENDATION_PREVIEW_ENABLED=true
set COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=true
npm run dev
Open http://localhost:5173/student/roadmap?workflow=course&mode=CUSTOM
Sign in with your existing student account. The experimental checkbox still
starts unchecked. Business or Accounting currently needs explicit Diploma level.
For assessment mode: /student/roadmap?workflow=course&mode=ASSESSMENT
Do not invent credentials or overwrite an existing account to test.

ROLLBACK
Stop that dev process; set COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false
and restart. Or use a fresh CMD with the flag absent. No .env change was made.
Saved snapshots/PDF history still render; disabling the flag prevents new
experimental requests. Legacy previews, scoring and selection remain unchanged.

PRESERVATION / LIMITATIONS
No Prisma migration, seed, account update, MySQL write or historical overwrite.
UI, branding and the roadmap progression layout are preserved.
Three programme/offerings are provisionally rankable today; 117 visible programmes
remain exploration-only. Computing has no supported bridge, ICT's CS/ASK mapping
is blocked. This is a functioning opt-in prototype, NOT a completed validated
Top 3 recommendation system for all five fields. More curriculum review and
independent labels are required before any educational validity claim.
