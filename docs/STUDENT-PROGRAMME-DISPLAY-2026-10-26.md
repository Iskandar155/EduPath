# Student programme display simplification

## Scope and result

Only the Universities programme cards and the Education Roadmap recommended programme cards were simplified. Both now use `StudentProgrammeCard` and show the official programme name, exact offering campus, duration in years, and expandable entry requirements.

The existing filters, university information, comparison catalogue, admin screens, Form 4 packages, pathway timeline, career options, recommendation selection and history remain intact.

No backend, Prisma schema, migration, seed, or persisted record changes were made.

## Files

- `src/StudentProgrammeCard.jsx` — shared loading wrapper; roadmap offering IDs fetch current `/courses/:id` data, with retry and stale-response protection.
- `src/StudentProgrammeView.jsx` — four-field view, bilingual labels, grouped exact-offering verified requirements; explicit general/incomplete/missing requirements.
- `src/studentProgramme.js` — presentation helpers for explicit verified years and qualification routes. No assumed semester conversion.
- `src/UniversityCourses.jsx` — uses the shared card with the existing `/courses` response.
- `src/EducationRoadmap.jsx` — uses the same card for saved selections, without changing programme selection or other roadmap sections.
- `src/EntryRequirements.jsx` — exports the existing recursive requirement-rule renderer for reuse; its admin rendering and behavior are unchanged.
- `src/catalogue.css` — scoped responsive card styles and focus indication.
- `tests/node/studentProgramme.test.js` — eight new regression tests.
- `scripts/test-student-programme-browser.js` — isolated browser regression of both actual pages with intercepted API fixtures; no database writes.
- This report.

Generated verification artifacts: `docs/student-programme-ui-checks/` contains six card screenshots (two pages at three widths); `dist/` was rebuilt with Vite.

## Data handling

Both current catalogue views consume the existing public course representation. Separate offering IDs retain separate campus cards. Official programme names are not machine-translated. Only verified requirements for the exact offering are shown, grouped by their recorded qualification route.

Official requirement wording is displayed once when available; structured rules are the fallback, preserving AND/OR and qualification-specific conditions. General requirements are labeled as general and never presented as complete programme-specific requirements.

Durations require field-level verified provenance and explicit years. The existing `2.5 years / 5 semesters` and `1 year / 2 semesters` formats use their stated years; semester-only durations remain unavailable. No institutional academic-calendar conversion was assumed.

Historical recommendations without an exact current offering ID retain their saved programme name, but do not guess campus, duration, or current admission requirements from another offering. The existing historical notice remains.

## Verification

- `npm test`: **71 passed, 0 failed**; includes eight new display tests plus existing decision-tree/roadmap tests.
- `npm run test:integration`: **689 HTTP assertions passed**, including real MySQL, classification, authentication/ownership, course/admin APIs, reports and uploads. All fixtures rolled back; existing-record fingerprint unchanged after reconnect.
- Browser regression: **passed** on both actual page layouts at **360 / 768 / 1440 px**, in **BM and EN**. Verified four fields, distinct campuses, explicit years, expandable requirements, refresh, retry, preserved roadmap sections and no horizontal overflow/runtime errors. Browser API data are test fixtures, not actual student records.
- Computed card styles match across both pages. Mobile and desktop card screenshots were visually inspected; inherited roadmap styling is overridden only within the shared card.
- `npm run build`: passed. Existing warning remains for a JavaScript chunk larger than 500 kB; this is not a build failure.

Browser command (PowerShell, using the installed runtime dependency):

```powershell
$env:EDUPATH_PLAYWRIGHT_MODULE='C:\Users\user\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright\index.mjs'
node scripts/test-student-programme-browser.js
```

The browser regression requires Microsoft Edge and Playwright; no package dependency was added to the application.

## Remaining limitations

Missing or unverified data intentionally display as unavailable. This task does not research or import new academic durations or requirements. Live manual administrator editing was not performed; existing admin API regression tests passed. The separate comparison catalogue was not restyled because the request explicitly limits changes to the two target programme sections.
