EduPath Phase 5B - Workflow and snapshot consistency
===================================================
12 December 2026 | baseline: main 399b109

How to run (Windows CMD)
------------------------
Use the existing local MySQL database and private .env. Start Laragon MySQL
and Nginx. Stop your own previous dev command first if it is still running.
To use the two course choices WITHOUT the experimental model:

cd /d C:\laragon\www\EduPath
set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
set "COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false"
npm run dev

Open http://edupath.test:8080/student/roadmap or the same path on localhost:5173.
Sign in using your own synthetic demonstration student. The sidebar, dashboard
and generic roadmap links share the same route. No need for a second Vite flag.

For the authorized local ML demonstration, before npm run dev set:
set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
set "COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=true"
set "COURSE_RECOMMENDATION_MODEL=five-field-v1"
set "COURSE_RECOMMENDATION_PYTHON=%CD%\machine_learning\.venv\Scripts\python.exe"

The student must still opt in using the checkbox. Only the 13 exact pilot
degree offerings have model profiles; diplomas are not ranked. Synthetic labels
are not real educational outcomes or admissions evidence. The fitted model needs
its private, hash-matched run-v1/source.json; see docs/PUBLIC-REPOSITORY.txt.
Neither credentials nor private evidence are distributed. No retraining here.

Rollback: set both boolean flags to false and restart the dev command.
Neither flag was changed in .env or enabled by default in this phase.

Navigation
----------
- From Career Assessment: resolves the latest completed current questionnaire,
  even when opened from a previous result. Select among top ties explicitly.
  An absent assessment offers the existing assessment page or Custom mode.
- Create Custom Roadmap: choose one of five fields; no assessment needed.
  Same preview/generate/save API, no academic override of the selected field.
- Choose an exact course and campus, Generate Roadmap, then explicitly Save.
  No write on navigation. ML is not triggered by opening either choice.
- Compare fields (classic view) retains the earlier field-based comparison.
  It does not compare two course snapshots. The classic heading now says
  Academic Guidance Roadmap rather than implying trained-model ranking.
- /student/roadmap/:id and ?plan=... bypass capability discovery. Existing
  ?interest=... links still enter classic exploration. Disabled capability
  restores the classic root; discovery errors offer Retry instead of silently
  switching methods. Direct /student/course-preview keeps its disabled state.

Defects and compatibility
-------------------------
A1: server/index.js and the system report use the current questionnaire version,
student role and non-null completedAt. Count individual completed attempts, not
answers, people, drafts or retired attempts. Admin label: Completed Career
Assessments / Penilaian Kerjaya Selesai. Historical assessment reports remain
historical. Student completion criteria and scoring have not changed.

A2: shared/studentScope.js checks the saved programmeId, matching offering
programmeId, offeringId, field and reviewed programme identity. It adapts the
snapshot university.code before matching. Dashboard and history prefer the
snapshot title. A mismatched pair is not repaired using a live programme or
the incomplete catalogueSnapshot. Genuine unsupported legacy warnings remain.

A3: server/reportData.js uses the same saved identity, not the current catalogue.
The destination table separates degree and diploma, provider, campus and
source-backed qualification alternatives for the selected offering. Progression
links are counted separately. Earlier catalogue and dual-plan formats retain
their own interpretation. Latest-per-student breakdowns and history totals
remain separate. No snapshot, schema, student record or catalogue rewrite.

Verification (from project root)
--------------------------------
node --test tests/node/workflowConsistency.test.js tests/node/reports.test.js tests/node/studentScope.test.js
node --test --test-concurrency=2 tests/node/*.test.js
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py
npm run build

Browser suite requires Edge, Playwright and a prepared isolated Phase 4G demo
with the second synthetic student having no assessments. Use free 5174/4001.
set "EDUPATH_PLAYWRIGHT_MODULE=<local Playwright module path>"
set "EDUPATH_DEMO_ENV=<private ready Phase 4G demo environment.json path>"
node --test --test-concurrency=1 tests/browser/*.test.js
node --test tests/browser/coursePreview.test.js

Results
-------
- Full Node run: 342/342 passed, no skips. Parallel Vite test servers logged
  port 24678 WebSocket conflicts without failed assertions. After adding one more
  mixed-history regression, the focused run passed 29/29 including all five
  Phase 5B cases. These overlap the full suite; do not add the two counts.
- Python: 18/18 five-field and 10/10 course-ranking tests passed.
- Browser: 5/5 passed, no skips. Edge covered old-result navigation, top ties,
  both flags, five-field inference, custom without assessment after real isolated
  login, language and responsive checks, Save/history/PDF and ownership. Expanded
  navigation test rerun: 1/1 passed including the mobile chooser and six-stage
  history with the workflow disabled. Browser Save used in-memory fixtures.
- Read-only verification on an existing isolated synthetic MySQL record, flags
  off: admin and student each counted one completion. UTM Data Engineering
  414/376 remained in scope. Report returned Computing, one degree, UTM Johor
  Bahru and STPM / Matriculation / Foundation. Owner PDF HTTP 200 with PDF
  signature; another student received 404 for both history detail and PDF.
  Stored decisionTrace was identical before and after. No new permanent Save,
  migration, reseed, restart persistence trial or real student login was used.
- Vite production build passed (2,349 modules); existing large-chunk warning.
  PDF checks here covered generation/content contracts, not a new visual audit.
