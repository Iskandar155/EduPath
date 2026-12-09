EDUPATH COURSE PREVIEW FRONTEND - PHASE 2
========================================
Date: 2026-12-05. Read-only exploration; no course-anchored saves or ML model.

Navigation and flag
-------------------
New protected student route: /student/course-preview?mode=ASSESSMENT or mode=CUSTOM.
The current completed-assessment result component offers "Explore courses from
latest assessment" when enabled. This always uses the LATEST completed current
assessment, not the historical result currently being viewed. The existing
assessment/roadmap links and saved views remain available and unchanged.
The current (not saved) Education Roadmap offers "Explore custom course options".
No sidebar item, branding or existing route was replaced.

The server's existing COURSE_RECOMMENDATION_PREVIEW_ENABLED flag is the only
switch. It remains disabled by default; this task does not edit .env or enable it.
Authenticated GET /api/student/course-recommendations/capabilities returns only
{enabled:boolean}, uses the same flag and existing STUDENT role guard, and performs
no assessment/catalogue reads or writes. Navigation hides when disabled or when
capability discovery fails. Direct visits show an honest disabled/error screen,
with a return link to the legacy roadmap. No preview POST is made when disabled.
Both capability and preview responses are private, no-store.

For deliberate testing later, restart the backend with the same Phase 1 flag:
CMD:
  set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
  npm run server
PowerShell:
  $env:COURSE_RECOMMENDATION_PREVIEW_ENABLED = 'true'
  npm run server
Do not start a duplicate backend on port 4000. Unset/set false and restart to
disable. No second VITE flag, migration or seed is required. Existing frontend
startup remains npm run client or the existing npm run dev workflow.

Interaction and data boundaries
-------------------------------
ASSESSMENT submits POST /api/student/course-recommendations/preview without a
client-selected field initially. The server supplies the unique top interest or
all tied top fields. Tied choices have no automatic first selection. Choosing one
sends selectedField, which the existing service validates against its current top
fields. No academic/hybrid override is used. If another tab changes the assessment
and a tie becomes stale, Retry clears the stale tie and resolves the latest result.

CUSTOM requires an explicit choice from the five canonical fields, including
BUSINESS_STUDIES. It never requires assessment completion. The field remains under
student control while switching degree/diploma or refreshing data. Switching mode
starts a fresh page controller and clears stale course/offering selections.
Degree is default; Diploma is an explicit alternative. Every input change/request
clears old cards and selection; late responses cannot overwrite newer state.
Focus/refresh rereads saved evidence without writing it.

The page shows up to three distinct server-provided course cards. Official names
and codes are displayed unchanged. Each card contains its campus offerings,
duration, reference/verification state and missing facts. Students first select a
course and then explicitly select its offering; even a single offering is not
automatically treated as chosen. IDs are retained together in local React state.
No localStorage persistence of course choices, POST save, auto-save, recommendation
creation or history overwrite occurs. Changing course requires a new offering
choice. Refresh/route departure discards the preview selection.

Saved Form 3 grades are a separate factual section, never admission checks.
No readiness category, academic ranking, probability or suitability score is
presented. Missing grades do not stop reference exploration. Full official/reference
conditions use the existing RequirementRecord renderer; ALL/ANY/AT_LEAST meaning,
manual conditions and alternative qualification routes are retained. Verification
labels describe stored reference status, not admission or current-intake approval.

The UI handles availability loading/failure, disabled feature, missing/invalid
assessment, ties, empty catalogue, missing grades/facts, API failure and retry.
BM/English uses the existing education-language preference. Course/source text
stays as stored; no official translations or requirements are invented. Keyboard
buttons/radios/selects, visible focus, status/alert messages and responsive 3/2/1
column layouts are provided. Browser tests found no horizontal overflow at
390, 768 and 1440 pixels with the tested mock programme content.

Files changed/added in Phase 2
------------------------------
src/CoursePreview.jsx              page controller, cards, states and local selection
src/CoursePreviewEntry.jsx         server capability hook and conditional entry links
src/coursePreviewModel.js          pure request/state logic, stale-response protection
src/course-preview.css            scoped responsive styles
src/App.jsx                       protected route and existing student shell
src/CareerAssessment.jsx          additional conditional ASSESSMENT link
src/EducationRoadmap.jsx          additional conditional CUSTOM link, not saved views
server/courseRecommendationRoutes.js  authenticated read-only capability endpoint
tests/node/coursePreviewFrontend.test.js  state/render/language/navigation tests
tests/node/courseRecommendation.test.js   capability auth/flag/read-only test added
tests/browser/coursePreview.test.js       headless Edge interaction tests, mock API
docs/course-recommendation-phase2/*       report, results and regression investigation
dist/ is regenerated by the build. No dependency/lockfile changes are needed.

Testing
-------
Normal targeted test command:
  node --test tests/node/coursePreviewFrontend.test.js tests/node/courseRecommendation.test.js tests/node/assessmentV2.test.js tests/node/roadmapComparison.test.js tests/node/studentNavigation.test.js
Build: npm run build
Known regression reproduction: node --test tests/node/studentScope.test.js

Optional browser test uses an existing Playwright installation plus Microsoft Edge:
  node --test tests/browser/coursePreview.test.js
When Playwright is supplied by tooling rather than the project, set
EDUPATH_PLAYWRIGHT_MODULE to its absolute module entry path before that command.
The test starts an ephemeral loopback Vite server and mocks every /api request.
All POST requests are asserted to target the read-only preview endpoint only.
No live auth account, real JWT, MySQL, catalogue download or model is needed.
No new browser/test dependency was installed in this project.

Results and limitations
------------------------
See test-results.json for executed results and studentScope-regressions.txt for
the four pre-existing contract failures. A new rendering-test assertion was
corrected to check the boolean disabled property rather than Cheerio's serialised
attribute spelling; no production failure or old regression was hidden.
Parallel legacy Vite rendering tests emitted an existing WebSocket port 24678
collision warning but completed successfully. Build retains the large-chunk warning.

Still not implemented: a selected-course roadmap graph, selection/save endpoint,
transactional stale-input/idempotency handling, new history/PDF snapshot adapters,
human-reviewed course preparation evidence and any readiness model. The existing
legacy save flow is unchanged and is NOT used to save these local preview choices.
Live MySQL/catalogue coverage and real-account end-to-end operation were not tested;
all new browser/API integration tests used synthetic/mock fixtures.
