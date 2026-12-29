# C.5 — System and end-to-end testing

## C.5.1 disposition — 2026-12-29 UTC

**C5-01 resolved in focused retest; E2E-01 PASS.** Three fresh overlapping saves retained authentication, persisted the correct snapshots and reopened after refresh. Confirmed notification recovery and single delivery. Unaffected Student steps and E2E-02 retained, with fresh Administrator authentication and role smoke verification. [Investigation, evidence and limitations](defect-C5-01-resolution.md).

Current: 2/2 executed, 2 PASS, 0 FAIL, 0 BLOCKED; coverage 100%, pass rate 100%. Production HOLD. No C.6 or UAT started.

## Original C.5 execution (historical, not overwritten)

2026-12-29 UTC, 12:57–13:10. Local C.4 checkpoint d01a84f30326626997082c6c554559d4cd870a5c. [Plan](test-plan.md) IDs and outcomes retained. References are provisional [inventory](../interface-implementation-inventory.md) numbers and [audit](../functionality-audit/README.md) workflows, not authoritative SRS/use-case IDs.

2 planned, 2 executed (100% coverage), 1 PASS, 1 FAIL, 0 BLOCKED. Pass rate 1/2 = 50%. Both journeys reached logout; the Student needed recovery. No automatic sign-off or production clearance. SEC-01/02, REG-01 and UAT-01/02 remain pending.

## Method and evidence

Fresh Playwright / Microsoft Edge 159.0.4402.78, separate browser contexts on the same built SPA and Express API at ephemeral loopback, 1440×950 desktop and 390×844 mobile settings. Real browser actions, not mocked responses. Only fixture provisioning, observations and teardown outside the UI. Synthetic administrator provisioned in isolation; Student registered on screen. No production code changes. Private local evidence under ignored `tmp/c5/`: path.log (numbered step modules and UTC responses), PNG stems and downloaded files below. No live identities or tokens needed to read this report. Screenshots alone do not establish server responses.

## E2E-01

**FAIL — C5-01.** Student, refs 2–10,16,18. Guest, fixture C, five real subject references, controlled V2 answer set. Expected: single identity throughout; stored references and downloaded contents match. Steps in execution order; interrupted actions continued with the same synthetic account.

| Browser step / expected | Observed result | Status / evidence |
|---|---|---|
| Register, sign in and reach own dashboard | 202 then 200; first-name welcome and full account identity | PASS 1–2, 01-dashboard |
| Edit profile and refresh; bio persists | Save confirmation, PUT 200 and exact text after reload | PASS 2 |
| Add five results, change Mathematics C to A, reload and select latest history | Five creates, update 200, six snapshots; details opened. MATH/SCI/BI/BM/HIST A/A/C/C/B | PASS 3–6, 02-academics |
| Complete all questions and inspect result and prior attempt | 15 selections, submit 200, Computing 15; history detail opened | PASS 6, 03-assessment |
| Generate from assessment and save supported plan | 200/201; saved catalogue-tree-v2, Computing, five inputs and three UTM degree codes (listed below) | PASS 7,10, 04-roadmap |
| Stay signed in while notifications refresh during save | Redirect to login despite committed save; reproduced on fresh grade change | FAIL 7,20–22, check7, check20, check21 |
| Sign back in, inspect history, download and open saved plan | Same owner, history showed 5 subjects and 15 questions; opened saved plan and report | PASS 9–10, 04-history |
| Save to Favorites and revisit after reload | POST 201; Universities (1) displayed UiTM. This action saves the associated university, not a second roadmap snapshot | PASS 11,14 |
| Change comparison selection and compare | Changed comparison rows and Challenges rendered | PASS 12, 05-compare |
| Select UiTM, open AC110 details and switch qualification | Diploma Perakaunan; SPM with two requirement rows and Other qualifications tab selectable | PASS 12–14, 06-admission |
| Create due academic reminder; open inbox and mark read | POST 200, matching message, PATCH 204, Read and non-null read timestamp | PASS 14–15, 07-inbox |
| Repeat save and vary grades to isolate failure | Same-input save 200 reused single record. B, C and D changes generated fresh saved versions; D overlap failed session continuity as above | PASS persistence 16–20, retry; see C5-01 for session |
| Recover and update password; old session rejected | Login recovered; PUT 200, old token /auth/me 401, continued with replacement | PASS 22–23 |
| Mobile BM, refresh and return to English | Tetapan persisted, no horizontal overflow | PASS 23, 09-mobile |
| Attempt admin route, logout and revisit protected history | Redirected to Student dashboard; admin students API 403. Logout 204, token 401, protected URL returned to login | PASS 24 |
| Sign in with new password and inspect previous records | Own identity confirmed; history restored. Kept Student context for Admin visibility checks below | PASS 24, 10-relogin |
| Reopen oldest after later edits; verify same report and logout | Four owner saves; original detail link matched original ID, decision trace deep-equal and PDF text identical; sign-out 204, token 401 and dashboard blocked | PASS 36–37 |

Student exports: roadmap.pdf and original.pdf (11 pages, 56,855 bytes each). Parsed with pypdf; original synthetic student, Computing, original five grades and **UT6481002, UT6481003, UT6481006** present. Historical Mathematics A versus current D. In-app saved roadmap is the Student review surface; no separate Admin-style CSV preview assumed. Recommendations are guidance, not admission guarantees.

## E2E-02

**PASS.** Administrator, refs 22–28,33–36. A and M/P fixtures, same isolated catalogue, Student data from E2E-01. Expected: only permitted records change; no unapproved offering becomes public. No Admin defect.

| Browser step / expected | Observed result | Status / evidence |
|---|---|---|
| Login, open dashboard and confirm role | 200, Admin dashboard, matching authenticated ID; Student profile API 403 | PASS 25–26, 11-admin |
| Manage separate disposable learner | Create 201, rename 200, search after reload, cancel deletion then confirm 204; database absent | PASS 26 |
| Manage inactive package and pathway | C5PKG with existing subject and C5PATH: each created, renamed, verified after refresh, removed (201/200/204 each) | PASS 27 |
| Verify cross-role publication and removal | Active C5TEMP appeared in Student Compare options, absent after Admin removal and Student reload | PASS 28, 12-visible |
| Add and edit inactive UiTM programme, check offering and scope | C5TEST renamed; reload and View reflected edit. Zero related offerings, Student UiTM search returned no courses. Delete 204 and database count zero | PASS 29–30, 13-programme, 14-scope |
| Inspect real campus linkage separately; manage entry requirements without altering official evidence | LG120 Admission Requirements → offering 1707 → STPM retained on manager link. Opened View and Edit for same offering, cancelled | PASS 30–31, 15-evidence |
| Inspect supported universities and general conditions | Four rows; filtered UiTM, opened edit/general tab and returned without saving, revisited read view. No new code or unsupported offering forced | PASS 31,35 |
| Generate results, reopen academic preview and export | Three report creates 201, three stored reports. Previews and six exported files checked below | PASS 32–34, 16-academics, 16-assessment, 16-programmes |
| Settings, language, role and logout | BM persisted after refresh, mobile width fit, header restored English, Student route redirected to Admin dashboard. Logout 204, token 401, reports redirected to login | PASS 35, 17-mobile |

Downloads examined with CSV reader and PDF text extraction, not just response status. **academics** (35 CSV rows / 2 PDF pages): Mathematics D:1, matching the latest edit; preview also showed Science A, English C, Bahasa Melayu C, History B. **assessment** (41 rows / 2 pages): single learner, V2 Computing 15/15 in preview/export data. **programmes** (2,399 rows / 23 pages): 473 distinct programme detail indices, PDF total 473 matching MySQL, no C5TEST in either. CSV rows include metadata and repeated fields. These are representative content checks, not exhaustive column comparisons.

## C5-01 — high severity, reproduced integration failure

Expected: a successful save keeps the Student signed in even if the bell refresh fails. At 13:00:11 UTC a new save returned 201 but GET /api/student/reminders/unread returned 500 then 401. Browser returned to login. Repeat save (200, 31 ms) and two fresh saves without a forced bell overlap (8.43 and 7.14 s) did not reproduce. To reproduce: change Mathematics, regenerate from assessment, click Save Roadmap, then open the bell about 450 ms later. At 13:05:46 save took 7.23 s (201); concurrent unread took 6.72 s (500), next unread 401 “Your account is unavailable.” The app returned to login. /auth/me then login briefly returned 500. By 13:06:05 the same pre-interruption token again returned 200 without account repair. No lost save or proven revocation. No uncaught pageerror logged.

Server console recorded Prisma P2028, P2023 and P1017 during the reproduction window. Both server/courseRoadmap.js withCourseSave and server/systemReminders.js syncSystemReminders lock the owner row. Reminder sync runs before unread retrieval; src/api.js refreshes reminders after save and treats a 401 as session expiry. Evidence supports transaction contention and transient database connection/lookup failure, not proof of the exact driver cause or production incidence. Investigate lock duration and connection reuse with correlated traces; move expensive preparation outside the critical section with transactional revalidation, handle temporary sync failure separately from authentication rejection and retest overlap. Do not weaken authorization. No fix applied.

## Boundaries and preservation

- Test harness corrections: first-name greeting vs full account identity, explicit history selection, and PDF locator scoped to preview dialog. The post-incident database read also failed transiently. No application edits or changed expected outcomes. Desktop primary paths; mobile/BM sampled in settings only. Reference-only edits cancelled; not an exhaustive CRUD rerun.
- Isolated schema verified by SELECT DATABASE before app start. Initial non-reference data empty; 11 reference tables matched, 29 FK mappings matched and nine migration receipts per schema. Only read-only baseline and final comparisons used development. Local receipt.json and lab.mjs, steps 36–38 and cleanup console: 473 programmes, 1,043 offerings, 7,118 requirements. Browser and isolated server exited. Disposable catalogue entries removed through UI; cleanup removed synthetic personal rows only from verified isolated schema. Zero personal rows, zero reference differences. No photos created.
- Development repeatable-read sorted row-digest fingerprint (26 tables including migrations, 15,850 rows) identical before/after: e9e3fd233a7a88faf497eb4fc3f46bbe769c9b5a6296ff41da1dc0a08b4cfe90. Laragon 8080 root and API health, Vite 5173 root and API 4000 health all HTTP 200 after cleanup.
- Hold Student acceptance pending defect correction and focused retest. Production HOLD. No C.6, UAT, deployment or push.
