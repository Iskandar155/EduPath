# Stage D.1 — User Acceptance Testing (UAT)

**Simulated acceptance testing only · 30 December 2026, Malaysia · local main e8b5876.** Both simulated journeys passed. No independent participants, questionnaires, feedback, comprehension measurement or human approval. The scenario interpretations below are based on displayed information, not quotations.

## Method and results

Playwright drove Microsoft Edge 159 against the built EduPath interface and real Express API on loopback, with separate Student and Administrator browser contexts. The database was the isolated catalogue copy. Fixtures supplied anonymous identities and the protected account; browser actions performed the tasks. Database reads, network results and export inspection corroborated the observations. No mock responses or replay of the technical regression suites.

| [Case](test-plan.md) | Attempted | Completed | PASS | FAIL | Completion | Pass rate |
|---|---:|---:|---:|---:|---:|---:|
| UAT-01 Student | 14 | 14 | 14 | 0 | 100% | 100% |
| UAT-02 Administrator | 10 | 10 | 10 | 0 | 100% | 100% |
| Both simulations | 24 | 24 | 24 | 0 | 100% | 100% |

Completion = tasks reaching the requested end state / assigned tasks. Pass rate = tasks meeting the expected outcome / attempted tasks. Both are final outcomes, not first-attempt success. Rows group related actions across the [interface inventory](../interface-implementation-inventory.md); they are not new formal cases or a claim that every individual control was retested. Numbers in the evidence column refer to private tmp/d1/path.log steps, not additional tasks. Screenshot names refer to that same local directory.

## UAT-01

**Student · PASS (simulated) · references 1–21; audit.** S01 is exploring Computing, comparing alternatives and planning a follow-up. No personal academic data supplied.

| Task and steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|
| Register S01, sign in, open dashboard | Own Student home | Registration 202, login 200, S01 dashboard | PASS | 1 · 01-dashboard.png |
| Edit profile bio, save and reload | Saved bio persists | Exploring computing retained | PASS | 1 |
| Enter five grades, change Mathematics C to A, reload history | Revised grades and separate snapshots | Mathematics/Science/English/BM/History A/A/C/C/B; six snapshots, five subject rows in detail | PASS | 2 · 02-academics.png |
| Answer 15 questions, review, submit and open assessment history | Computing leads and attempt appears | Computing 15; history detail opened | PASS | 3 · 03-assessment.png |
| Generate from assessment and save Roadmap | Stored Computing plan using entered results | Save 201; catalogue-tree-v2, five grade inputs and three degree entries | PASS | 4–5 · 04-roadmap.png |
| Open Recommendation History, reload, download PDF and reopen plan | Same saved selection and accessible download | Computing plan reopened; 56,832-byte PDF downloaded; history accessible after new login | PASS | 5,24 · 04-history.png |
| Change comparison option and compare | Updated pathway differences | Comparison rows changed and Challenges appeared | PASS | 7 · 05-compare.png |
| Select UiTM, browse programmes, open AC110 and switch qualification | Distinct route evidence and official source | SPM and Other qualifications; partial verification and unverified campus explicitly shown, UiTM source and portal links present | PASS | 7–8 · 06-admission.png |
| Save university, offering and pathway, reload Favorites and inspect tabs | Each saved type remains available | One per tab, including UiTM and Diploma Perakaunan | PASS | 6,8–9 · favorites.png |
| Schedule a due academic reminder; open Notifications | Due item reaches inbox | Check my grades appeared unread on revisit; second due item appeared automatically after 28.5 s | PASS | 10–11,17,26 · inbox.png, delivered.png |
| Mark read, complete reminder and open history | Read state changes and completed item moves to history | Both updates 204; Read displayed and title found in history | PASS | 21 · notification-history.png |
| Select academic template, customize and edit, reload and reopen | Template populates and edited text persists | Update Academic Results populated; Review Mathematics retained after PUT 204 | PASS | 27 · edit.png |
| Change password, switch to BM on mobile, reload, return to EN and change notification preference | New login works, language and preference persist | Previous bearer rejected; new password accepted, Tetapan visible at 390 px without overflow; switch persisted and was restored | PASS | 22,24 · 09-mobile.png |
| Sign out and revisit protected pages | Login required | Logout 204, old session 401; history and dashboard redirected to login | PASS | 24,28 |

**Interpretation:** the saved plan is guidance. AC110 was browsed separately, not asserted to be a recommended degree. Incomplete evidence is not eligibility. Verify the relevant route and campus through the linked UiTM programme source and admissions portal before applying. No external application was made.

## UAT-02

**Administrator · PASS (simulated) · references 22–36; audit.** A01 maintains disposable records, protects a learner's history and reviews academic performance.

| Task and steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|
| Sign in and open dashboard | Administrator workspace | Login 200; A01 dashboard loaded | PASS | 12 · 11-admin.png |
| Create S02, search, edit, reload, cancel then confirm deletion | Changes persist; empty account removable only after confirmation | Edited S02b found after refresh; cancel retained it, confirmed deletion 204 and record absent | PASS | 12 |
| Filter for S03 and attempt deletion | Snapshot-only account protected | 409 with deactivation guidance; snapshot retained and S03 found after refresh; repeat also rejected | PASS | 18,25 · protected.png |
| Add inactive package, search, rename, reload and remove | Only temporary package affected | Creation 201, edit 200, revised name found, deletion 204 | PASS | 13 |
| Add inactive pathway, rename, reload, filter and remove | Temporary pathway editable and removable | Revised name persisted, delete 204 and no matching row | PASS | 13 |
| Add inactive programme, edit, view, check Student listing and delete | No unsupported offering published | Edit persisted; zero offerings, no matching Student course and programme removed | PASS | 14–15 · 13-programme.png, 14-scope.png |
| Open LG120 offering 1707, select STPM, follow requirements link, inspect View and Edit then cancel | Offering and route preserved; no evidence changes | Both selectors matched, both dialogs opened and closed without saving | PASS | 15–16 · 15-evidence.png |
| Filter universities to UiTM and inspect general requirements | Existing institution and general evidence limitations visible | UiTM general reference explicitly not verified by route; no new university added | PASS | 16,23 |
| Generate Active Academic Performance report, preview, download CSV/PDF and reopen results | Two active students, one with grades, five grades; exports available | Two in scope, one with results, five subjects; A:2, C:2, B:1. CSV summary matched; PDF 92,604 bytes; preview reopened | PASS | 19–20 · academic-preview.png, results.png |
| Switch settings to BM, refresh, inspect mobile, restore EN, visit Student route and sign out | Setting retained; role and logout boundaries enforced | BM persisted at 390 px without overflow; EN restored, Student route returned to Admin dashboard; protected reports required login after logout | PASS | 23,25 · 17-mobile.png |

**Interpretation:** S03's protected history calls for deactivation rather than deletion. S03 counts in the active roster but contributes no current grades; deleted S02 and administrator A01 do not count. The report describes recorded Form 3 grades, not SPM or admission eligibility.

## Exceptions, evidence and integrity

- **Runner assumption, step 4:** the save returned 201 and stayed on My Roadmap. Waiting for an automatic history redirect timed out. Explicit navigation, refresh and retrieval succeeded without another save. No redirect was required.
- **Usability observation, step 10:** the bell showed one while the inbox showed zero at the seven-second interaction timeout (check10.png). Reopening showed the unread item. For a separate due reminder, the open inbox changed from empty to populated without navigation after 28,485 ms, consistent with the 30-second refresh interval. Temporary disagreement can confuse users. Consider refreshing the inbox when the bell updates. No immediate-delivery guarantee assumed; no confirmed lost delivery or new blocking defect.
- Download evidence establishes retrieval, not exhaustive PDF content validation. Catalogue activity used disposable entries; official university and requirement evidence was inspected without saving changes. Existing acceptance criteria involving real opinions are outside this simulation, not satisfied by automation.
- Cleanup initially hit the bookmark foreign-key restriction (P2003). After verifying the isolated target and exact remaining synthetic roster, removed the two S01 bookmarks before the three remaining fixture accounts in one transaction. Zero personal rows remained. All 11 catalogue reference sets matched. Development before and after: 26 tables, 15,857 rows, identical SHA-256 b7bb0c28a352fd82ef7381227d04adef5af508518293da4c056529b598ac5430. Logs, exports and images remain local, outside Git.
- [SEC-02](security-testing-report.md) remains **BLOCKED** until approved isolated HTTPS staging. Technical acceptance and public deployment remain **HOLD**. No deployment or independent user sign-off.
