EDUPATH PHASE 4E.1 — COURSE ROADMAP CONTENT PRESENTATION
=====================================================
Implemented 9 December, final checks 10 December 2026. Presentation-only: no migration, seed, catalogue
update, student write, saved-snapshot rewrite, model change or retraining.

Findings / before and after
--------------------------
1. Stage 3 previously reused the Form 4/5 SPM-only subject projection. Valid
   pre-university grades, CGPA and MUET became generic DETAIL placeholders. The
   renderer repeated a placeholder for each omitted leaf, including alternatives.
   The subject projection remains SPM-only for Stage 2. Stage 3 now uses a
   separate typed-condition projection and groups records by qualification route.
   Identifiable grades/CGPA/MUET/counts are displayed with their qualification;
   identical-grade subject choices are compacted without dropping subjects or
   the operator/count. No official prose is parsed to invent structured rules.

2. Unknown/manual conditions under ALL are grouped into an expandable section.
   ANY/AT_LEAST containing unknown branches is collapsed as a COMPLETE original
   group: a surviving structured branch is never presented as compulsory alone.
   Text-only records receive one route-level notice. The full original records,
   official excerpts, source links and general/specific scopes remain in the
   expandable full-requirements section. Its button opens and focuses it.
   Ambiguous legacy subject groups are kept in full details instead of displaying
   a partially projected alternative as though it were complete.

3. Stage 4 previously displayed only explicit documented progression edges.
   The absence of an edge does not mean qualification routes are absent. It now
   separately displays source-matched routes recorded for the exact offering
   (for example STPM, Matriculation, Foundation), linking to each route's Stage 3
   conditions. These are alternatives to explore, not a compulsory sequence or
   a connection from an arbitrary Foundation/Diploma programme. No guarantee of
   admission, progression or credit transfer is made. Actual documented edges
   are still shown separately; no new links are inferred or saved.

4. Stage 6 uses only existing recorded career examples with a supported official
   source, excluding explicitly unverified examples. Existing sourced snapshots
   without a verificationStatus property remain supported. No careers are
   generated from the course title or the ML prediction. The unavailable state
   explains how to seek guidance when the snapshot has no reliable career data.

Live read-only catalogue check
-----------------------------
Prisma findUnique on ProgrammeOffering 376 (programme 414):
  UTM UT6481002 — SARJANA MUDA SAINS KOMPUTER (KEJURUTERAAN DATA)
  DENGAN KEPUJIAN.
  Six requirement records: STPM, MATRICULATION, FOUNDATION.
  Three records contain structured rules; three general references are text-only.
  programme.careers = []; catalogueMetadata.roadmapEnrichment = null.
No student records were read and no database writes were made by this check.
These match the frozen catalogue used for reproducible tests. Existing source
statuses are displayed as recorded, not claimed to have been newly independently
verified. Official sources were not re-imported or edited in this phase.

Files changed / added
---------------------
shared/courseRoadmapPresentation.js
  Shared read-only identity/source guards, typed condition projection, bilingual
  route names, route-option extraction and sourced career filtering.
src/coursePreparation.js
  Reuses the same source/identity guard; SPM-only subject behaviour preserved.
src/CoursePreparationSummary.jsx
  Route-grouped summaries, compact typed conditions, grouped disclosures, original
  full requirements and accessible full-details button.
src/CourseAnchoredJourney.jsx
  Same six stages; separate qualification options/progression, focused route
  links, honest career references/unavailable state in BM and English.
src/course-roadmap-presentation.css
  Scoped cards/disclosures/focus styles within course-anchored roadmaps only.
server/roadmapReport.js
  Course-specific PDF writer adds the same route/progression distinction and
  career-source filter. Full original rule/text output and exact selection remain.
  Legacy writeRoadmapReport is unchanged.
tests/fixtures/courseRoadmapPresentation.js
  Frozen real 414/376 catalogue fixture with synthetic academics; no MySQL.
tests/node/courseRoadmapPresentation.test.js
  Presentation, alternative semantics, evidence guards, EN/BM, source absence,
  PDF content, legacy course-snapshot compatibility and immutability assertions.
tests/browser/courseRoadmapPresentation.test.js
  Actual React/Vite in Edge; frozen catalogue/API fixture uses real existing
  preview/generate/save services, with saves confined to memory.
docs/course-roadmap-phase4e1/README.txt
docs/course-roadmap-phase4e1/test-results.txt
docs/course-roadmap-phase4e1/stage3-desktop.png
docs/course-roadmap-phase4e1/stage4-mobile.png

Windows CMD commands (from the project root)
--------------------------------------------
cd /d C:\laragon\www\EduPath
node --test tests/node/courseRoadmapPresentation.test.js tests/node/coursePreparation.test.js tests/node/courseRoadmap.test.js
npm test
node --test --test-concurrency=2 tests/node/*.test.js
npm run build

Browser tests use installed Playwright and Microsoft Edge. No new project
dependencies are needed. If Playwright is not in the project's node_modules,
set its actual installed module path (the bundled path used for this run):
set "EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright"
node --test tests/browser/courseRoadmapPresentation.test.js
node --test tests/browser/coursePreview.test.js

To run both browser files sequentially with the same test command:
node --test --test-concurrency=1 tests/browser/courseRoadmapPresentation.test.js tests/browser/coursePreview.test.js

Run the application using its existing configuration:
npm run dev
Do not start another copy if Vite 5173 and the backend 4000 are already running.
Keep the existing feature flag configuration. This phase does not enable ML,
change flags, create a new endpoint or change any Generate/Save payload.

Limitations and safety
----------------------
- No new programme facts, career lists or progression edges were researched or
  invented. UTM Data Engineering's career and explicit connection gaps remain.
- Unknown conditions remain in full references, not fabricated summaries.
- Qualification routes do not establish eligibility; Form 3 is not SPM/STPM.
- A rendered historical snapshot only uses its own evidence. It is not refreshed
  from current catalogue data or rewritten in storage.
- Browser test accounts/results/saves are synthetic and in memory. This phase
  does not claim a new saved roadmap was created for an actual student.
- PDF semantic output is tested via the existing writer; an actual PDF visual
  layout/download test was not performed in this phase.
- See test-results.txt for exact run results, including existing regressions.
