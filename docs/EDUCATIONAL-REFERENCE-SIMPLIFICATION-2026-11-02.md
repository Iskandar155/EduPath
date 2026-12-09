# EduPath educational-reference simplification

Implemented 2 November 2026 (Asia/Kuala_Lumpur). This report supersedes the former display-approval policy, not the stored catalogue or student histories.

## Outcome and original cause

The old application required active, VERIFIED programme identities and either a current-session display approval or verified entry requirements to show a course. Recommendations and university/favourite summaries applied additional approval filters. React separately discarded pending requirements and durations without VERIFIED provenance. Thus valid stored educational references could be missing even when their records and relationships existed.

Student discovery, course details, university/favourite summaries, requirement browsing and decision-tree programme matching now use a common educational-reference policy. No intake/session approval, verification status or completed student assessment is needed to read catalogue information. Authentication, administrator authorization and student ownership checks are unchanged.

Explicit INACTIVE, HIDDEN, ARCHIVED, DELETED and DISABLED states remain hidden. Programmes require an active supported university; KPM remains a separate provider for pre-university pathways. Legacy active programmes without offerings receive stable read-only `programme-{id}` API identifiers; no duplicate database rows are inserted.

## Live catalogue result

| University | Visible distinct programmes | Reference entries | Pending offerings now visible |
|---|---:|---:|---:|
| UiTM | 258 | 258 | 39 |
| UPSI | 67 | 67 | 64 |
| UTHM | 65 | 86 | 64 |
| UTM | 75 | 150 | 92 |
| Total | 465 | 561 | 259 |

The 561 entries comprise 554 programme offerings plus seven active legacy programmes. Different campus/session offerings remain separate, not duplicated or merged arbitrarily. One inactive legacy programme remains hidden. KPM references are additional to this four-university table.

`UB6345004` is programme **343**, offering **305**, Bachelor of Technology Management with Honours. Its four existing requirement records **209–212** now display under STPM, Matriculation, Foundation and Diploma. Stored duration is **4 Years**; campus is genuinely absent and remains unavailable. No campus or entry requirement was invented. All 176 existing requirement rows, including imported UTHM requirements, were preserved.

Machine-readable live audit: [educational-reference-audit.json](C:/laragon/www/EduPath/docs/educational-reference-audit.json). It lists every visible programme/reference ID, campus, duration, requirement IDs and accepted routes, compared against Prisma through the running Nginx API.

## UI and admin changes

- Universities and recommended roadmap programmes retain the same shared four-field component: name, campus, duration and entry requirements.
- Stored requirement values are displayed regardless of verification status. Original rule trees, grades, CGPA, MUET and AND/OR alternatives are unchanged in MySQL and API responses.
- Rule presentation uses “Meet each”, “Choose one” and “Meet at least N”; only redundant, unlabeled ALL-within-ALL groups are flattened for presentation. Alternatives remain grouped.
- Missing requirements use the requested short catalogue message and official admission portal link. Existing durations display in their recorded units; no semester-to-year estimates.
- One bilingual disclaimer appears on each Universities and Education Roadmap page, rather than repeated generic warnings on cards.
- Roadmap shows Form 3, Form 4 & 5, SPM, pathway alternatives, degree and careers. Matched pre-university options and general exploration routes are distinguished. Historical plans are not regenerated silently; use Generate New Plan to apply the new matching policy to a new saved plan.
- Removed Programme Display Approval controls from admin UI. Added plain add/edit programme forms with campus, duration, field, university, level and hide/archive controls. Confirmation, duplicate checks, stale-edit protection and audit logs remain.
- Existing entry-requirement editing supports plain recorded text for new references; structured rules are optional advanced input. Existing structured conditions are preserved when editing.
- Legacy approval APIs and metadata remain for backwards compatibility, but they do not gate student viewing. Source/import/history tools remain available as optional administrative tools.

## Database safety

No migration, seed, bulk status update, source replacement or permanent data import was executed for this scope change. No existing row was changed to VERIFIED or APPROVED. Earlier Asasi import work was not resumed under the superseding simplification request.

Integration-test writes ran inside a rollback-only transaction. A full-table fingerprint before and after rollback/reconnect was identical. Existing counts remained: users 2, profiles 1, academic results 10, career answers 10, assessment attempts 2, recommendations 6, favourites 1, reports 8. Live browser tests used GET requests only.

## Tests

- `npm test`: **79 passed**, zero failed.
- `npm run test:integration`: **1,027 HTTP assertions passed**, including real MySQL authentication, registration, assessment, decision tree, academic results, recommendations/history, ownership, favourites, PDFs/uploads, reference create/edit/hide, duplicate rejection, stale edits, hidden states and requirement preservation. All fixtures rolled back; full database fingerprint unchanged after reconnect.
- `npm run build`: passed. Existing non-blocking bundle-size warning remains (main JS above 500 KB).
- `node scripts/test-student-programme-browser.js`: passed both actual page layouts at 360/768/1440 px, BM/EN, shared cards, expandable requirements, refreshed details and retry. Uses isolated API fixtures; does not claim MySQL coverage by itself.
- `node scripts/test-live-requirements-browser.js`: 12 live Nginx/Express/MySQL cases passed across all four universities, including UB6345004 at 360/1440 px. No browser runtime errors or horizontal overflow.
- `node scripts/test-reference-admin-browser.js`: live admin add/edit/hide and requirement editors passed at 360/768/1440 px; approval controls absent. GET-only UI checks. Actual saving is covered by rollback HTTP tests, not live account edits.
- `node scripts/audit-reference-catalogue.js`: every visible reference reconciled with MySQL and all stored requirement IDs through the live domain.

## Modified/added files for this scope change

Backend:

- `server/catalogueVisibility.js` (new central policy and legacy adapter)
- `server/courseDetails.js`
- `server/catalogue.js`
- `server/universityCatalogue.js`
- `server/catalogueRoutes.js`
- `server/requirementRoutes.js`
- `server/referenceAdmin.js` (new guarded reference management endpoints)

Frontend:

- `src/studentProgramme.js`
- `src/StudentProgrammeView.jsx`
- `src/EntryRequirements.jsx`
- `src/EducationDisclaimer.jsx` (new)
- `src/UniversityCourses.jsx`
- `src/App.jsx`
- `src/EducationRoadmap.jsx`
- `src/roadmapModel.js`
- `src/ProgrammeCatalogue.jsx`
- `src/ReferenceProgrammeEditor.jsx` (new)
- `src/catalogue.css`

Tests and audit scripts:

- `tests/node/studentProgramme.test.js`
- `tests/node/courseDetails.test.js`
- `tests/node/catalogue.test.js`
- `tests/node/universityCatalogue.test.js`
- `tests/node/catalogueVisibility.test.js` (new)
- `tests/node/roadmap.test.js`
- `scripts/current-catalogue-integration-cases.js`
- `scripts/catalogue-integration-cases.js`
- `scripts/course-details-integration-cases.js`
- `scripts/approval-integration-cases.js`
- `scripts/test-integration.js`
- `scripts/reference-admin-integration-cases.js` (new)
- `scripts/test-student-programme-browser.js`
- `scripts/test-live-requirements-browser.js`
- `scripts/test-reference-admin-browser.js` (new)
- `scripts/audit-reference-catalogue.js` (new)

Generated: `dist/` build output; `docs/educational-reference-audit.json`; browser screenshots in `docs/educational-reference-ui/` and the existing live-test screenshot directory; this report. Existing research previews from earlier work were not applied or deleted.

## Run locally

Start Laragon MySQL and Nginx, then:

```powershell
Set-Location C:\laragon\www\EduPath
npm run dev
```

Current dev services were already running; Node watch automatically reloaded the backend changes. No Nginx/hosts changes were needed. Do not launch a second dev process if ports 4000/5173 are already occupied by this project.

- Frontend/domain: http://edupath.test:8080
- Direct Vite: http://localhost:5173
- API health: http://localhost:4000/api/health
- Proxy API health: http://edupath.test:8080/api/health

For browser scripts in this workstation:

```powershell
$env:EDUPATH_PLAYWRIGHT_MODULE='C:\Users\user\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright\index.mjs'
node scripts/test-student-programme-browser.js
node scripts/test-live-requirements-browser.js
node scripts/test-reference-admin-browser.js
```

## Remaining limitations

This fixes visibility and presentation, not the completeness or official currency of all catalogue data. Genuinely absent campus/duration/requirements remain absent. Existing source wording, including caveats and historical facts, is preserved. The system does not approve admission eligibility. No university website was re-scraped or new official entry condition invented in this change.
