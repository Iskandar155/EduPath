# Phase 5N · Explore Your Future

## Baseline review (209dd2d)
The supervisor's concern was repetition, not just colour. Edge captures on the
isolated fixture showed a dashboard split between repeated statistics and progress,
a roadmap entry screen with widely separated actions and no preview of the journey,
five equally weighted panels connected only by arrows, and a questionnaire with
the same composition as a management form. A single reminder occupied one third
of an otherwise empty row. Long admin tables needed horizontal navigation on phones.

Keep the existing logo, responsive drawer, route guards, language store,
programme evidence, dialog behaviour and data contracts. Make progress, choices
and comparison the organising principles rather than adding more dashboard widgets.

## Implementation

- The original EduPath logo now accompanies a hand-authored vector landscape.
  The hill path leads from school to a flag; the same visual language introduces
  the two ways to start a roadmap. No new assets from third parties or runtime dependencies.
- `src/Explorer.jsx` supplies Highlands and Trail. `src/explorer.css` defines the
  palette, spacing, focus, reduced motion, dashboard and journey layout.
  Blue is navigation, teal is preparation, violet is exploration and gold marks
  the destination. Text and icons carry the meaning without relying on colour.
- Dashboard: the first existing next step is an action beside the welcome;
  the progress panel reads saved grades, assessments, profile and saved-plan
  counts. Recent system reminders come from the bell's existing active feed;
  this is not the full reminders list. Tasks and recent plans form a journal.
- Roadmap: two entry choices, a field switcher, a keyboard-operable index with
  five focus targets, a numbered trail, grade strip, subject chips, alternating
  qualification sections, source-backed career examples and the original
  fallback states. Named options and general routes have distinct markers.
  Three aligned choices at wide sizes, two or one when narrower; the native
  details dialog stays separate. Next Options, preferences, alternative
  programmes, course-specific vs general conditions and sources retain their data.
- `src/student-explorer.css`: interest compass, 15-position response tracker,
  five-way desktop scale and stacked mobile options; a live Form 3 register;
  campus directory and programme sheets; profile identity band, dated history,
  saved universities, login/registration and account settings. Reminders have a
  date rail, category/status, actions and inbox/history tabs. Bell and toast
  share the existing polling and cross-tab delivery; dismissal is not completion.
- `src/management.css`: navy admin navigation, student totals beside charts,
  academic reference directory, record registers with mobile label/value rows,
  filters, entry requirements, catalogue evidence, report settings and record
  editors. The desktop menu can be hidden or restored; the mobile drawer
  keeps its existing Escape and keyboard handling.
- Presentation only. No server, schema, student-data, model, scoring, ranking,
  source-evidence, PDF generation, auth or scheduler changes. Original
  snapshots are rendered, not rewritten. No paid services or advisor.

## Rehearsal and local captures

Use the **isolated** setup in [Phase 5M](../phase5m/README.md), not the regular
student database. The UI check requires an already provisioned synthetic fixture
with the current schema, isolated Vite/API ports 5275/4105, Edge, and Playwright.
Set EDUPATH_5C_ISOLATION and EDUPATH_PLAYWRIGHT_MODULE locally. The demo launcher
test additionally needs its own EDUPATH_DEMO_ENV marker. Do not publish these.

```bat
set EDUPATH_ISOLATED_PORTS=true
set EDUPATH_TEST_CATALOGUE_TREE=true
node scripts/check-explorer-ui.mjs
node --test --test-concurrency=3 tests/node/*.test.js
node --test --test-concurrency=1 tests/browser/*.test.js
for /f "delims=" %f in ('git ls-files "machine_learning/test*.py" "machine_learning/*/test*.py"') do @machine_learning\.venv\Scripts\python.exe "%f" -v
npm run build
node scripts/audit-public-stage.mjs
```

The additional real-catalogue check `node scripts/check-roadmap-dialog.mjs`
uses read-only catalogue queries and in-memory synthetic marks. The Python
preservation checks require authorized local evidence not bundled in a public clone.

Before and after PNGs are deliberately local in `tmp/phase5n/before/` and
`tmp/phase5n/after/`. Compare the same filenames, for example:
`student-dashboard-1440.png`, `student-roadmap-360.png`,
`student-plan-1440-options.png`, `student-academic-results-360.png`,
`student-reminders-1440.png`, `admin-dashboard-1440.png` and
`admin-programmes-360.png`. The after run also records intermediate widths,
the bell, details, course disclosure and editors. Images can include synthetic
account identifiers; keep them out of the public index.

## Validation on Windows / Edge

- Node: 385/385. Python: 158/158 across 11 scripts, including model and historical
  integrity checks. Browser: 9/9 including actual inference, isolated auth,
  persistence, history, PDF, reminder concurrency, ownership and notifications.
  After polishing the layouts the three reminder/unified persistence checks
  were also run again (one copy added a local toast capture).
- The Edge screen check covered 24 views at 1440, 1024, 768, 390 and 360 CSS
  pixels. EN and BM fixtures, five keyboard jump targets, desktop collapse,
  mobile drawer, bell, course disclosures, details and four editor types.
  No document overflow, page/console errors or failed HTTP responses detected.
  On desktop the first three choices in each group have equal heights and y positions.
- Manually inspected captures of the student dashboard, profile, grades,
  assessment, campus directory, programme conditions, favourites, roadmap,
  history, planner, bell, toast, settings and auth; admin dashboard, student
  records, academic hub, subjects, pathways, programmes, catalogue, requirements,
  universities, reports and settings. Reviewed representative widths, not
  every state of every form. The fixture has empty subject packages, pathways
  and report lists; these are empty-state checks, not CRUD certification.
- Visual findings fixed: mobile grade and archive columns were compressed;
  the menu could cover stage numbers; a selected answer briefly lost contrast.
  The real-catalogue dialog check first caught a 30px shift at 360px after
  switching to Malay. Setting the option count on a separate line at narrow
  widths fixed the heading reflow. The unchanged check then passed all five
  fields, including Foundation, long conditions, keyboard and scroll restoration.
- The 15-question/legacy six-stage browser integration passed against a separate
  rollback-only synthetic database. Test output was redirected to an ignored
  local directory via a copy of the test with screenshot instrumentation.
- Production build passed; Vite still warns about the existing large main JS
  chunk (>500 kB). No bundle-splitting changes. Existing legacy English copy
  (notably public login/register), catalogue names and original source text
  are not a new translation project. No physical-device or screen-reader
  certification. Visual regression captures do not establish admission
  eligibility, predictive accuracy, or validity of the source data.

## GitHub revision

Implementation: [6a7c5685a9000b63c6999f6dbf3c13eda5ccfe1e](https://github.com/Iskandar155/EduPath/commit/6a7c5685a9000b63c6999f6dbf3c13eda5ccfe1e)
on `main` (22 files). Public staging audit: no findings. The following
documentation-only commit records this identifier. Use `git log -1 --format=%H -- docs/phase5n/README.md`
to identify the documentation revision.
