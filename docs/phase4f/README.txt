PHASE 4F - END-TO-END VERIFICATION
================================
Local verification: 10-11 December 2026. No production feature flags enabled.

Changes
-------
server/roadmapReport.js:
- Course PDFs now have six labelled stages and a full-requirements appendix.
- Previously omitted conditions.additional are included. Original ALL/ANY/
  AT_LEAST trees, route-specific text, sources and statuses are retained.
- Form 4/5 mentions use the same source-backed preparation projection as the UI,
  not an older flattened preparationSubjects list. No prose-to-subject inference.
- Empty grades, progression and career evidence are stated honestly. Programme
  and offering identity, selected campus, mode and duration remain exact.
- No snapshot, prediction, catalogue or student record is rewritten.

tests/browser/{coursePreview,courseRanking,courseRoadmapPresentation,
fiveFieldIntegration}.test.js:
- Attach each Vite HMR WebSocket to its own ephemeral HTTP server. In Vite's
  middleware mode, hmr:false still left the client trying port 24678; concurrent
  test servers caused 'WebSocket closed without opened.' errors. All original
  assertions remain, including the no-JavaScript-errors assertion. No application
  Vite proxy/HMR settings changed and no unrelated process was stopped.

tests/node/coursePdf.test.js: regression test reproduced the PDF defect before
the fix; checks all six stages, additional conditions, provenance and immutability.
tests/integration/phase4f.test.js: opt-in real browser/Express/Prisma/MySQL test.
scripts/verify-phase4f-pdfs.py: extracted PDF content and page-boundary checks.
docs/phase4f/integration-results.json and pdf-checks.json: machine-readable results.
docs/course-recommendation-phase4e/website-predictions.json: refreshed real-model
browser observations with frozen catalogue and synthetic student evidence only.

Live test safety and scope
--------------------------
The opt-in integration test verifies all 13 programme/offering identities before
creating synthetic fixture accounts. All writes use one outer Prisma transaction,
with nested application transactions bound to that same rollback-only connection.
No DELETE, seed, migration, reset or permanent fixture commit is performed.
Every model's ordered records are hashed in memory before/after; only the equality
result is recorded, never real account contents or hashes. Final equality passed.
Auto-increment allocation may advance despite rollback; no existing records change.
Do not run concurrently with a person editing data: unrelated writes would cause
the preservation check to fail. Start Laragon MySQL; do not use an old XAMPP copy.

Executed integration coverage
-----------------------------
- Actual JWT password login on synthetic account; invalid JWT, admin role and
  forged userId rejected; other student's history and PDF denied.
- CUSTOM without an assessment, all five fields, actual trained Python/sklearn
  invocation from HTTP, all 13 exact live pilot offerings: Computing 3, ICT 2,
  Business Studies 3, Accounting 2, Engineering 3. No invented third option.
- Browser answered/submitted all 15 questions, showed five results, returned to
  completed results after refresh. Form 3 grades did not override interest.
- A second synthetic assessment produced Computing/ICT ties; explicit ICT choice
  accepted and Accounting override rejected. Career scoring was not changed.
- Real student browser selected UTM Data Engineering 414/376 (UT6481002), generated
  all six stages, saved via actual Prisma SQL and retrieved through History.
- Repeated Save returned the same database recommendation ID. Stale grade changes
  rejected Generate/first Save; original saved snapshot remained byte-equivalent.
- English/BM and 390/768/1440 widths, browser refresh and no horizontal overflow.
- Browser PDF download; saved history/PDF continued working with ML disabled.
- Legacy PDF branch exercised using a separate synthetic historical-format record.

Additional existing suites exercise both modes across all fields, no/malformed
assessment, missing/duplicate grades, weak grades, diploma alternatives, exact
campus switching, unsupported-course exploration, model ties, Computing/Business
grade-sensitive rankings, stale offering/progression evidence, feature rollback,
ALL/ANY/AT_LEAST and source-backed/empty career conditions. They use isolated
fixtures; do not confuse those checks with permanent real-student operations.

PDF review
----------
Downloaded course-roadmap.pdf: 5 pages. Synthetic legacy-roadmap.pdf: 1 page.
All six rendered pages were inspected: readable, no overlapping/clipped text;
campus, identity, synthetic student and six stages visible; full source conditions
remain in the appendix. Text extraction/page-boundary validation also passed.
Poppler emitted missing Symbol/ArialUnicode fallback warnings; no corresponding
visual defect was observed in these samples. PDF headings remain English, with
original Malay requirement excerpts retained. BM/English UI was separately tested.
PDFs/screenshots are ignored local artifacts, not public GitHub attachments.

Known limitations / not claimed
-------------------------------
- Four pre-existing studentScope regressions remain. See test-results.txt and
  ../course-recommendation-phase2/studentScope-regressions.txt. Tests were not
  removed/weakened and legacy academic/hybrid behaviour was not changed.
- MySQL Save/read/retry tested inside a rolled-back transaction, NOT a permanent
  committed save, database/laptop restart durability or real-student Save.
- Concurrent saves passed existing serialized fixture tests; independent MySQL
  connections/processes racing the same committed synthetic owner were NOT tested.
- Real users' old PDFs were not opened/exported. Synthetic legacy-format PDFs and
  existing legacy renderer tests establish compatibility only for tested fixtures.
- Desktop browser emulation at mobile/tablet widths, not physical-device testing.
- Pilot coverage remains 13 degree programmes, not all 120 visible programmes.
  Uncovered courses remain browseable; no ML prediction is manufactured for them.
- Synthetic model labels are not admission probabilities or validated suitability.
- The local run depends on private integrity-checked evidence intentionally absent
  from public clones; see ../PUBLIC-REPOSITORY.txt. No integrity guard was bypassed.
- Production frontend, Prisma/schema, catalogue, academicTree, scoring, model
  files, training data and existing saved roadmaps were not changed.

Windows CMD - from the project root
----------------------------------
cd /d C:\laragon\www\EduPath
node --test --test-concurrency=2 tests/node/*.test.js
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_ranking_v1\test_model.py

Use an installed Playwright module (Edge must be installed). This workstation:
set EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright
node --test --test-concurrency=1 tests/browser/*.test.js
set RUN_EDUPATH_PHASE4F=true
node --test tests/integration/phase4f.test.js
set RUN_EDUPATH_PHASE4F=
npm run build

PDF checks with a Python environment providing pypdf and pdfplumber:
python scripts\verify-phase4f-pdfs.py
pdftoppm -scale-to 1000 -png docs\phase4f\course-roadmap.pdf docs\phase4f\pdf-page
pdftoppm -scale-to 1000 -png docs\phase4f\legacy-roadmap.pdf docs\phase4f\legacy-page
Inspect ALL rendered PNGs; automated text checks alone do not verify appearance.

The tests start isolated local ports; no normal dev server is required. ML flags
are set/restored inside tests. Nothing writes .env or enables ML for normal users.
Do not run migrations/seeds as part of these commands. No model is retrained.
