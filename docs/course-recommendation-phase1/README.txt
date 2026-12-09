EDUPATH SHARED COURSE RECOMMENDATION PREVIEW - PHASE 1
====================================================
Implemented 2026-12-05. READ-ONLY / FEATURE FLAG OFF BY DEFAULT / NO ML MODEL.

Scope
-----
This implements the user's Phase 1 service scope, not the earlier design report's
phase numbering. No new UI, course-selection/save endpoint, schema migration,
seed, model training or production roadmap replacement is included.

Files
-----
server/courseRecommendation.js       shared selection, catalogue and fallback
server/courseRecommendationRoutes.js gated, authenticated preview endpoint
server/index.js                     imports/registers the route; adds testable flag
tests/fixtures/courseRecommendation.js  strictly mock repository and fixtures
tests/node/courseRecommendation.test.js automated service and real HTTP/JWT tests
docs/course-recommendation-phase1/sample-preview.mock.json  actual fixture output
docs/course-recommendation-phase1/test-results.json         recorded test outcomes
This README. Build also regenerates dist/; no frontend source was changed.

API
---
POST /api/student/course-recommendations/preview
Authorization: Bearer <existing student JWT>
Content-Type: application/json

Assessment, default degree destination:
  {"mode":"ASSESSMENT"}
Assessment tie choice (must be among the server's highest-interest fields):
  {"mode":"ASSESSMENT","selectedField":"ICT"}
Manual choice, no Career Assessment required:
  {"mode":"CUSTOM","selectedField":"BUSINESS_STUDIES"}
Explicit diploma destination:
  {"mode":"CUSTOM","selectedField":"ENGINEERING","targetQualificationLevel":"DIPLOMA"}

Supported field IDs: COMPUTING, ICT, BUSINESS_STUDIES, ACCOUNTING, ENGINEERING.
Target levels: BACHELOR_DEGREE (default), DIPLOMA (explicit).
Unknown properties, client userId, grades, scores, invented levels or invalid
field keys are rejected. The logged-in user ID comes only from existing JWT auth
and the active-user lookup. ADMIN tokens cannot access the student endpoint.

Response: {"preview":{...}}
preview.status:
  ASSESSMENT_REQUIRED     no completed current assessment for this student
  ASSESSMENT_UNAVAILABLE  current completion has missing/invalid original answers
  NEEDS_FIELD_SELECTION   several highest interests; selection.topFields retains all
  READY                  reference options available; NOT academic readiness
  NO_COURSES             no visible evidenced courses for the selected field/level
Unresolved assessment states return no courses and do not query grades/catalogue.
Resolved results may return READY even with NO_RESULTS academic evidence: these
are reference exploration options, not a personalised readiness judgement.

HTTP status:
  200 preview, including honest incomplete/tied/empty states
  401 missing/invalid session or inactive/unavailable account
  403 authenticated non-student
  404 COURSE_PREVIEW_DISABLED when flag is off (after existing auth/role checks)
  422 invalid input or COURSE_PREVIEW_FIELD_NOT_TOP_INTEREST
Database/unexpected failures use the existing sanitised Express error handler;
they are not disguised as empty success. Responses use private, no-store caching.

Feature flag
------------
Only the exact string true enables COURSE_RECOMMENDATION_PREVIEW_ENABLED.
Unset, false, 1, TRUE and other values are disabled. No .env file was modified,
and this task did not enable the feature in a running development server.

If deliberately testing the preview later, from C:\laragon\www\EduPath:
CMD (in the terminal that will start the backend):
  set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
  npm run server
PowerShell equivalent:
  $env:COURSE_RECOMMENDATION_PREVIEW_ENABLED = 'true'
  npm run server
Stop an existing backend cleanly before starting another on port 4000. Restart
with the variable unset/false to disable. Do not run a migration or seed.
This flag only enables the new API; it does not switch the current roadmap UI.
createApp also accepts a boolean courseRecommendationPreviewEnabled option for
isolated tests; a non-boolean truthy value does not enable the route.

Selection and evidence
----------------------
ASSESSMENT queries the latest owned completed current 15-question attempt, ordered
by completion time then ID. It calls the existing scoreVersion on original saved
answers read-only. This preserves its five-field scoring and ties, avoids trusting
client/stale summary scores, and never writes or repairs the stored analysis.
Incomplete/corrupt answers are unavailable; legacy scores are not substituted.
No hybrid scoring, broad academic classifier or experimental model is invoked.
CUSTOM never queries assessmentAttempt and never overrides the selected field.

The service reuses referenceOfferingWhere, isReferenceVisible,
hasProgrammeEvidence, programmeCompleteness, publicCourse and programmeSubfield.
There is no broad-category-only or fuzzy-name field matching. Only the existing
four universities and requested destination level are included. It does not add
missing catalogue entries or alter visibility/intake-approval metadata.

At most three distinct programme IDs are returned. Each card contains its valid
offerings with exact programme/offering IDs, campus/session facts and requirements.
Offering IDs are sorted inside each card. Courses use official code, name, then ID
as stable display order, NOT academic rank. availableCourseCount/hasMore and
catalogueQuery describe other options for a later frontend catalogue link; this
phase adds no separate browse UI or selection state. Zero/one/two options remain
zero/one/two, without unrelated padding.

Form 3 results are returned separately in academicEvidence, with result/subject
IDs, names, original valid grades and recorded timestamps. No common compulsory
subject list, missing-to-F conversion, suitability score, numerical ranking,
probability or readiness category is invented. Invalid stored grades become null
with an issue; custom subjects remain factual records, not inferred course skills.
Weak/no results do not remove otherwise-valid catalogue courses. Academic values
are not compared to SPM/STPM admission thresholds.

Course facts retain stored provenance. VERIFIED_REFERENCE reflects the existing
field provenance status, not a new external source audit or current-intake check.
Unverified base facts are explicitly REFERENCE_NOT_FULLY_VERIFIED. Missing facts,
partially verified requirements and the absent course-specific academic mapping
are identified. A visible educational reference is not automatically an admission
approval. Full requirement conditions are copied intact, including ALL, ANY,
AT_LEAST, manual conditions and separate qualification routes. Flattened planning
targets and inferred progression edges are deliberately not returned.

readinessCategory and currentEligible are null. eligibilityStatus is always
FUTURE_ELIGIBILITY_NOT_YET_DETERMINED. BM/English limitation messages are included
for eventual rendering. The response revision is informational only, NOT a save
token or transaction consistency guarantee; concurrent reads are not a saved
snapshot. A future save phase must revalidate all selected identities/evidence.
The earlier proposed ML pair schema remains a design artifact, not this preview
response schema or an activated model input contract.

Mock sample
-----------
sample-preview.mock.json is actual output from the service using the mock
repository in tests/fixtures/courseRecommendation.js. Its campus, grades,
conditions, dates, source hashes and URLs are SYNTHETIC TEST VALUES, not official
requirements, live records, reviewed readiness labels or student outcomes.
Only programme identity fields reuse the existing scope map so real identity
guards can be exercised. No source URL was fetched and nothing was inserted into
MySQL. An automated test checks this sample stays equal to fixture output.

Testing
-------
Run the new service/API tests:
  node --test tests/node/courseRecommendation.test.js
Frontend build:
  npm run build
The complete selected regression command and actual results are in test-results.json.
HTTP tests start an ephemeral loopback Express server with real existing JWT/role
middleware and a strict mock repository. Unsupported delegates/mutations throw.
No live MySQL connection is made. Temporary empty upload directories created by
the HTTP test are removed afterwards; existing uploads are never touched.

Known pre-existing regression failures (left unchanged)
------------------------------------------------------
tests/node/studentScope.test.js:24 expects academic subfield choices although
generateRoadmaps now uses hybrid.primaryField and academicOptions=[].
:32 expects the deprecated academicField input to reject, but it is ignored.
:57 expects an academic-only Engineering primary without a current assessment.
:87 expects saving that fixture to work, but the existing save requires hybrid READY.
These four failures reproduce with studentScope.test.js alone. Its static local
dependency graph has 34 files and imports neither the new service/routes nor
server/index.js. No production roadmap or old tests were rewritten to mask them.

Remaining integration (not part of Phase 1)
-------------------------------------------
1. New BM/English frontend field/tie/course/offering selection and honest states.
2. Course-specific academic evidence mapping reviewed against appropriate sources.
3. Explicit selected-course roadmap preview/save with stale-input checks,
   concurrency/idempotency handling and backward-compatible history/PDF readers.
4. Separately authorised live MySQL read-only validation of catalogue coverage.
5. Genuine course-pair labels, research evaluation and explicit approval before
   any ML serving. The fallback remains usable without an ML model.
