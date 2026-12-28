# EduPath interaction audit — Stage A.2 focused verification

Checkpoint `2f1e7ca33160ce4b9c7ea1cc7cb9ce1457ba0ede` · [approved inventory](../interface-implementation-inventory.md) · 2 authentication, 19 student and 15 administrator interfaces inspected. **Not a formal test sign-off.**

## Before and after

| Control / function groups | Stage A baseline | Stage A.2 |
|---|---:|---:|
| Total | 236 | 236 |
| WORKING | 179 | 218 |
| BROKEN | 0 | 0 |
| PARTIALLY WORKING | 0 | 0 |
| INTENTIONALLY DISABLED | 10 | 10 |
| NOT SUPPORTED | 8 | 8 |
| BLOCKED | 39 | 0 |
| Applicable coverage | 179/218 (82.1%) | 218/218 (100%) |
| Verified functionality pass rate | 179/179 (100%) | 218/218 (100%) |

Only the 39 previously blocked groups were reassessed. Each changed to WORKING after an observed outcome. The original 179 passes are carried forward, not presented as fresh results. No groups added, removed or moved into exclusions. Coverage = verified applicable groups divided by 236 minus 18 exclusions. Pass rate = working divided by working + broken + partially working. The unit is a workflow family, not every instance of the 730 static sites. This is not a guarantee of every data permutation, public website or production environment.

The inventory below retains each prior gap inline as **Baseline BLOCKED**. A2.01–A2.39 follow their original order. Authentication prerequisite for all 39: synthetic student for interfaces 3–21, synthetic administrator for 22–36. The action and evidence specify any additional state. No confirmed product defects or unresolved groups remain in this sample. No application correction applied.

### Stage A.2 method and limitations

- Edge loaded the running Laragon frontend on port 8080. API traffic was routed to the project Express handlers with synthetic sessions on loopback, backed by independently committed disposable MySQL databases. These checks did not operate on real accounts. They are not an end-to-end test of the normal reverse proxy, login or deployment. The source index is unchanged.
- Temporary databases copied table layouts with CREATE TABLE LIKE and only the needed catalogue/reference data. This preserves unique indexes but does not reproduce foreign keys. Deletion checks exercise the application's guard, not production FK enforcement. Saved edits were checked by browser refresh, database read-back, or both as noted. Each test database was removed; a final schema query found zero remaining audit databases. Local temporary uploads were cleared.
- Network failures were deliberately injected for retry paths. Snooze used the scheduler's time argument and report expiry used an isolated time advance with a still-valid session. These are not long-running background or restart tests. External checks used published destinations only; no application was submitted.
- The first external PDF check intercepted an unrelated site's uploads path in the harness. With that interception removed the official PDF and portal opened correctly. Two initially slow links responded with a longer network allowance. No product link was changed.

### A1 — concurrent notification refresh (A2.24)

**Finding: reproducible test-harness conflict, not reproduced with ordinary independent transactions.** Low severity for test reliability; no production incident established. Endpoint: `GET /api/student/reminders/unread`. HTTP 409 returned only a message, “This email or reference code is already in use.” No public machine-readable code was returned. Instrumentation on the isolated client showed Prisma `P2002` at Reminder creation on `Reminder_userId_systemKey_key`. The generic mapping in `server/index.js` generated the HTTP response.

- With the old shared transaction facade, six parallel first requests produced five conflicts and one success. All six follow-ups succeeded. A separate three-request run captured two P2002 failures. Only two distinct reminders and two notifications existed for the incomplete-profile fixture. This was a unique-key collision, not a deadlock or a deliberate unread-count rejection.
- `server/systemReminders.js` locks the owner FOR UPDATE. Concurrent callbacks sharing a single transaction already own that lock, so they can both attempt the same insert. With normal Prisma transactions, two bursts of six requests each returned 200 and count two throughout. The rendered badge and both table counts matched. A completed-assessment fixture in two browser tabs across reloads produced 12 further 200 responses; both badges showed one and the database had one notification.
- `src/NotificationBell.jsx` retains the inbox and exposes Retry on failure. A separately injected 409 showed the retry control; clicking it recovered with 200 and one item. `src/useReminderRefresh.js` also refreshes on focus, visibility, online events, application refresh signals and a 30-second visible-page interval. No immediate unconditional retry assumed.
- Recommendation: keep concurrent checks on independent transactions. Do not suppress conflicts or change notification logic on these results. The bounded test cannot exclude a different production race under other loads. No fix claimed.

## Archived Stage A results

| Classification | Control / function groups |
|---|---:|
| WORKING | 179 |
| BROKEN | 0 |
| PARTIALLY WORKING | 0 |
| INTENTIONALLY DISABLED | 10 |
| NOT SUPPORTED | 8 |
| BLOCKED | 39 |
| **Total** | **236** |

**Verified functionality: 100.0%** = 179 working / 179 verified applicable groups (working + broken + partially working). **Applicable coverage: 82.1%** = 179 / 218. The verified percentage is not a whole-system pass rate. Excluded: 10 intentional restrictions, 8 unsupported capabilities and 39 blocked or insufficiently verified groups. No partial credit. No confirmed application breakage in the verified subset.

Unit: a named interaction or function family, not an individual DOM instance. Repeated rows, icons with the same action, related fields, translations and screen widths are grouped. Shared controls appear under their main workflow. A successful click alone is insufficient. BLOCKED includes source-only checks, insufficient evidence and untested variants; it does not imply an application defect. Intentional restrictions and unsupported features use source and documented scope as well as observed UI states. The [source index](source-index.md) records additional conditional, legacy and shared control sites, not extra runtime passes. Exhaustive individual element coverage was not achieved.

## Archived Stage A priorities (superseded by A.2)

1. **A1 — notification concurrency, unconfirmed.** Two isolated runs involving dashboard startup and assessment-based roadmap navigation returned one HTTP 409 each from `GET /api/student/reminders/unread`, followed by 200s. Generation still succeeded. Serializing nested transaction callbacks in the harness gave only 200s. The shared rollback connection cannot reproduce independent owner locks faithfully. See `src/NotificationBell.jsx`, `server/reminders.js`, `server/systemReminders.js` and `server/index.js`. Reproduce with independent transactions and simultaneous sessions in a disposable database before changing anything. Check unique conflicts and owner lock ordering; do not suppress the error.
2. **Student:** independently verify direct save and favorite selection, custom plans and incomplete evidence, cursor boundaries, reminder redelivery, concurrent tabs and external evidence destinations. The four university website checks do not establish deep-link validity.
3. **Admin:** verify provider write dialogs, linked university deletion refusal, sourced catalogue workflows and bulk operations in a disposable catalogue. Do not use live records. Check remaining report types, preview expiry and export contents against the same filters. Current checks prove download transport, not every document field.
4. **Cross-cutting:** complete outstanding sort, error, loading, accessibility and post-refresh variants before formal sign-off. The table specifies which outcomes were observed. No correction proposed for deliberately unavailable actions.

## Archived Stage A evidence and boundaries

- Microsoft Edge loaded the actual Laragon application at `http://edupath.test:8080`. Admin Settings used the running API directly with disposable accounts; the student access denial and old/new login responses were checked there. Other write workflows primarily routed browser API requests to actual Express handlers on loopback backed by Prisma rollback fixtures, not canned browser responses. Some flows started with a synthetic session; login and registration were also exercised independently.
- Local startup configuration verified trusted model readiness. The assessment-derived Computing generation response included `modelInvoked: true` and `catalogue-tree-v2`. Changing interest returned Engineering. Direct Express startup without local configuration initially returned null ranking. This is not proof that every field or deployment invokes the model.
- Synthetic transactions were rolled back. Selected table fingerprints matched on the checks implementing them. The direct settings run removed its synthetic accounts and matched its selected pre/post fingerprint. University writes used connection-local temporary tables. Package protection used a stubbed repository; pathway and programme guards used database fixtures. No blanket database checksum or guarantee about sequence counters. Refresh checks within transactions prove rereads, not restart durability.
- A deliberately interrupted academic-history request tested retry. Earlier browser probes targeting obsolete selectors, a disabled Previous button or missing required phone input were corrected in the harness. A skip-link assertion immediately after navigation failed; after content settled, focus reached the workspace. P2028 messages during teardown followed requests still running when the test transaction closed; not counted as product failures. Monitor these separately from A1.
- No comprehensive suites, feature changes, credential exports, real user edits, catalogue edits, dependency updates or Git publication. No saved personal details or raw responses in this report.

## Interaction inventory

### 1. Login — `/login`

`src/AuthScreen.jsx`, `src/auth.jsx` · Role-based redirect; no new session persistence feature.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Empty submit | Reject missing credentials | Invalid input remained on login | WORKING | — |
| Show password | Reveal password | Input changed to text | WORKING | — |
| Forgot password | Explain recovery | Feedback appeared; no reset dispatch | WORKING | — |
| Self-service recovery | Send reset | Guidance only | NOT SUPPORTED | No change in scope |
| Registration link | Open registration | Register route loaded | WORKING | — |
| Login / redirect | Match authenticated role | Student and administrator landed on their respective dashboards | WORKING | — |
| Remember Me | Keep browser login on refresh | Token present in local storage; dashboard restored | WORKING | — |
| Invalid password feedback | Show rejection | 401 and login alert | WORKING | — |

### 2. Student registration — `/register`

`src/AuthScreen.jsx` · Public registration is student-only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Back to login | Return to login | Login form usable | WORKING | — |
| Name, email, password and confirmation | Reject mismatch | 422 and form alert before correction | WORKING | — |
| Terms checkbox and Register | Create student after acceptance | New student persisted in transaction and reached dashboard | WORKING | — |
| Role | Prevent role selection | Read-only Student in AuthScreen | INTENTIONALLY DISABLED | Keep guard |
| Terms and privacy notice buttons | Show notices | Both dialogs appeared and dismissed | WORKING | — |
| Password eyes / duplicate email | Toggle both and reject reuse | Both revealed and hid; existing email returned 409 with alert | WORKING | — |

### 3. Student dashboard — `/student/dashboard`

`src/StudentDashboard.jsx`, `src/AppShell.jsx`, `src/AccountMenu.jsx` · Progress depends on saved student data.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Sidebar destinations | Navigate to all ten student routes | All ten URLs and main headings observed | WORKING | — |
| Account menu / logout | Return to login | Login route and registration accessible | WORKING | — |
| Account shortcuts | Open profile and settings | Both routes reached; Home and End exercised | WORKING | — |
| Desktop rail | Collapse and reopen | Expanded state toggled and restored | WORKING | — |
| Dashboard links: explore, academics, assessment and reminders | Reach each target | Four distinct main links reached expected URLs | WORKING | — |
| Progress and next-step links | Use correct action per state | **A2.01** — Baseline BLOCKED: Duplicate target instances not exercised separately. Populated student: clicked each progress destination (assessment, grades, profile) and all four displayed next steps; URLs matched the links and loaded. | WORKING | — |
| Activity expand / collapse | Show older activity | **A2.02** — Baseline BLOCKED: Not exercised with four events. Two saved plans plus grades and assessment: activity changed from three links to four and back to three. | WORKING | — |
| Existing interest shortcut | Open matching attempt | **A2.03** — Baseline BLOCKED: Not clicked on populated dashboard. Completed assessment: interest shortcut opened history with the exact seeded attempt ID. | WORKING | — |
| Skip link / mobile overlay | Focus main or close drawer | Workspace focused after render; overlay dismissed drawer | WORKING | — |

### 4. My Roadmap — `/student/roadmap`

`src/EducationRoadmap.jsx`, `src/UnifiedRoadmap.jsx`, `src/RoadmapChrome.jsx`, `src/JourneyStage.jsx` · Recommendations depend on available evidence; existing Health coverage limitation remains.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Assessment generation | Use saved results and assessment | Computing returned modelInvoked true and catalogue-tree-v2 | WORKING | — |
| Journey and Why bar | Show full plan | Five stages and guidance visible | WORKING | — |
| Form 4/5 details and Escape | Open and close package | Dialog appeared and focus returned to usable page | WORKING | — |
| Save to Favorites dialog | Persist selected target | **A2.04** — Baseline BLOCKED: Save produced status; exact new association not independently reloaded here. Custom Computing plan: saved the chosen university; one matching owner/code relation and matching card in Favorites after reload. | WORKING | — |
| Download PDF | Export saved plan | 200, PDF signature and one database recommendation | WORKING | — |
| Compare and return | Keep saved selection | Original URL and Saved link returned; no duplicate | WORKING | — |
| Change Interest and Explore | Switch field | Engineering in response and UI | WORKING | — |
| Standalone save / saved link | Persist or reopen directly | **A2.05** — Baseline BLOCKED: Save via PDF verified, separate action not exercised. Generated plan: standalone Save persisted a recommendation; Saved link carried its ID and the historical plan rendered after reload. | WORKING | — |
| Custom generation, alternatives, Next Options, course details | Open correct contextual choices | **A2.06** — Baseline BLOCKED: Not independently exercised in roadmap. Computing custom mode: generated plan, Next options changed plan content, expanded alternatives and opened a programme dialog. Separate details check exposed SPM and source disclosures. | WORKING | — |
| Missing prerequisites / retry | Provide recovery | **A2.07** — Baseline BLOCKED: Not forced here. Student without assessment: inline guidance and assessment-mode prerequisite message, zero saved plans. Forced capability failure recovered via Retry. | WORKING | — |

### 5. My Profile — `/student/profile`

`src/StudentProfile.jsx` · Only supported secondary-school profile fields.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Edit and cancel | Discard draft | Unsaved name reverted | WORKING | — |
| Email validation | Reject malformed input | Invalid email checked before save | WORKING | — |
| Name and phone save | Keep changes | Saved fields reloaded; profile context unchanged | WORKING | — |
| Photo validation and upload | Reject text and store image | Text rejected, PNG stored and rendered with positive natural width | WORKING | — |
| Avatar reload | Restore saved photo | **A2.08** — Baseline BLOCKED: Stored URL checked; post-refresh image not checked. Synthetic PNG uploaded through profile; image decoded with positive natural width after reload. | WORKING | — |
| Other personal fields | Validate and persist individually | **A2.09** — Baseline BLOCKED: Read values inspected; no field-by-field changes. Edit form: changed passport reference, birth date, gender, race, nationality, bio, email and phone; all matched after refresh. | WORKING | — |
| BM / EN | Switch labels | Both headings rendered across widths | WORKING | — |

### 6. Academic Results — `/student/academic-results`

`src/App.jsx` · Grades only, not numerical marks. Standing is an internal indicator.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Add subject / select grade / submit | Create current result | B survived refresh and became first snapshot | WORKING | — |
| Edit and reset | Discard draft | C edit cancelled; no C snapshot | WORKING | — |
| Save grades | Update current state | A recorded after B | WORKING | — |
| Delete cancel / confirm | Keep then remove | Second dialog possible; empty snapshot after refresh | WORKING | — |
| Results and History tabs | Change view only | Three mutations yielded three versions | WORKING | — |
| Custom subject / duplicate validation | Accept only valid additions | **A2.10** — Baseline BLOCKED: Existing subject used. Added a custom elective, then submitted it again. Duplicate left the dialog open with exactly one result and one snapshot. | WORKING | — |
| Standing / next-step link | Reflect grade and open roadmap | **A2.11** — Baseline BLOCKED: No independent calculation or link check. Single A fixture: Excellent standing after reload, Next Step opened the roadmap route. | WORKING | — |
| Marks | Enter numeric score | Grades only | NOT SUPPORTED | No change in scope |

### 7. Career Assessment — `/student/career-assessment`

`src/CareerAssessment.jsx` · Uses the existing question set and scoring.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Start and answer | Record selected choices | Radio selection matched fixture | WORKING | — |
| Next, Previous and resume | Restore draft | Reload retained second answer and Previous returned to first | WORKING | — |
| Review and submit | Finish questionnaire | Scored result appeared | WORKING | — |
| Language | Translate question controls | BM next label and EN return | WORKING | — |
| Previous on first question | No negative position | Explicit position guard | INTENTIONALLY DISABLED | Keep guard |
| Unanswered question / review edit | Reject incomplete submission and revise | **A2.12** — Baseline BLOCKED: Only complete submission verified. Unanswered Next showed an alert. Review → Edit 15 changed the answer to 5 and the reloaded draft retained it. | WORKING | — |

### 8. Universities overview — `/student/universities`

`src/UniversityExplorer.jsx` · Four supported universities.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| University switcher / overview | Display selected provider | All four providers available and overview restored | WORKING | — |
| Heart | Update favorite | Pressed state changed; saved list checked separately | WORKING | — |
| Official websites | Reach university | All four configured HTTPS destinations ended at HTTP 200 via GET | WORKING | — |
| Programmes tab | Open courses | Offering grid appeared | WORKING | — |

### 9. Recommendation History — `/student/history`

`src/RecommendationHistory.jsx`, `src/HistoricalEducationRoadmap.jsx` · Saved roadmaps only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Empty history | Explain no saved plans | Empty action visible before four fixture saves | WORKING | — |
| Select record | Bind detail to saved ID | Second row linked to matching plan after current grades changed | WORKING | — |
| Search | Filter by interest | Engineering returned one matching ID | WORKING | — |
| Sort ascending | Oldest first | Oldest link matched saved ID | WORKING | — |
| BM download | Export selected report | ID, language request, filename and PDF signature matched | WORKING | — |
| View Roadmap | Open saved plan | Matching URL and unified plan | WORKING | — |
| Delete saved history | Remove previous record | Not offered | NOT SUPPORTED | No change in scope |

### 10. My Favorites — `/student/favorites`

`src/MyFavorites.jsx`, `src/BookmarkButton.jsx` · University, programme and pathway tabs; no invented targets.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Category tabs | Separate three types | Programme, university and pathway lists populated | WORKING | — |
| Search / clear | Hide nonmatches and restore | Empty state then records returned | WORKING | — |
| Name sort and clear search | Restore and alphabetize | Clear restored rows; all three orders matched locale comparison | WORKING | — |
| View Details links | Open saved item | Correct target and selected star in all categories | WORKING | — |
| Star toggles | Unsave then save | Both pressed states observed at destination | WORKING | — |
| Remove and refresh | Persist removal | Row count decreased after reload in each category | WORKING | — |
| Ownership and duplicate checks | Reject invalid targets and isolate users | API checks passed | WORKING | — |

### 11. My Reminders — `/student/reminders`

`src/Reminders.jsx` · System reminders have restricted actions.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Agenda search | Filter tasks, including no matches | Zero then one matching task | WORKING | — |
| Completed filter / status reset | Show finished tasks then return | Six completed rows; all selectable | WORKING | — |
| Sort by name | Order titles | **A2.13** — Baseline BLOCKED: Selection accepted; order not independently compared. Nine named fixtures plus system tasks: sorted agenda titles matched an independent locale sort. | WORKING | — |
| Template and complete | Populate and complete task | Academic template showed Completed | WORKING | — |
| Edit schedule | Update due state | Renamed overdue task appeared in unread data | WORKING | — |
| Snooze | Defer due task | Immediate snooze action disappeared | WORKING | — |
| Disable / enable | Switch state | Opposite action available after each toggle | WORKING | — |
| Delete and confirm | Remove task | Confirmed removal detached card | WORKING | — |
| System reminder edit | Protect trigger | Custom editor restricted by reminder origin | INTENTIONALLY DISABLED | Keep guard |
| Reload and timed redelivery | Retain changes and notify again | **A2.14** — Baseline BLOCKED: No full snooze interval elapsed. Due personal reminder: snooze survived reload, disappeared from active inbox and had a future due time. Real processDue at due time +1 ms delivered one new notification. Controlled scheduler time, not a 15-minute wall-clock wait. | WORKING | — |

### 12. Student Settings — `/student/settings`

`src/StudentSettings.jsx` · In-app preferences only; language is browser-local.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Password eye | Show current password | Input type changed | WORKING | — |
| Mismatch / incorrect old password | Block update | Errors shown before valid credentials | WORKING | — |
| Update password | Authenticate with replacement | Login checked after change | WORKING | — |
| Language and header switch | Persist preference | BM survived refresh; EN synchronized | WORKING | — |
| Reminder switch | Pause and resume delivery | Due processing paused then delivered; second owner unchanged | WORKING | — |
| Popup switch | Suppress only toasts | Stored after refresh; inbox retained; toast seen when enabled | WORKING | — |
| External delivery | Configure email or SMS | In-app only | NOT SUPPORTED | No change in scope |

### 13. Compare Pathways — `/student/roadmap?tab=compare`

`src/ComparePathwaysPanel.jsx` · Compares supported options, without choosing a winner.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Compare tab | Load comparison | Two cards appeared | WORKING | — |
| Two selectors and Compare | Update both columns | Foundation and Matriculation IDs matched selections | WORKING | — |
| Pathway heart | Store association | Toggle and favorites navigation succeeded | WORKING | — |
| Return to roadmap | Preserve saved selection | Same URL and single saved row | WORKING | — |
| Same pathway option | Prevent invalid combination | Disabled option and submit guard in ComparePathwaysPanel | INTENTIONALLY DISABLED | Keep guard |
| Assessment shortcut / retry | Open assessment or reload | **A2.15** — Baseline BLOCKED: Conditional links not replayed. With no assessment, forced pathways fetch failure, clicked Retry, saw comparison cards and followed Open Career Assessment. | WORKING | — |

### 14. Programme details & requirements — `/student/universities?code=:code&course=:offeringId`

`src/UniversityProgramme.jsx` · Offering-specific coverage and verification vary.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Offering detail | Preserve selected campus | Title and offering ID matched API | WORKING | — |
| STPM tab | Show matching evidence | Rendered record IDs matched STPM | WORKING | — |
| Matriculation tab | Filter by route | Exact ID set matched | WORKING | — |
| Foundation tab | Filter by route | Exact ID set matched | WORKING | — |
| Diploma tab | Filter by route | Exact ID set matched | WORKING | — |
| Back | Return to grid | Same offering in same position | WORKING | — |
| Bookmark | Reflect current offering | Pressed state toggled | WORKING | — |
| Source, application and expandable evidence | Reach correct documents | **A2.16** — Baseline BLOCKED: Not followed across all offerings; no external form submitted. UTM offering: expanded programme references, clicked both outbound actions. Official source returned HTTP 200 application/pdf with PDF signature; portal opened Admission to UTM. Six distinct sampled links returned 200. Not a census of external documents. | WORKING | — |

### 15. Programme listing — `/student/universities → Programmes & Requirements`

`src/UniversityCourses.jsx` · Student-visible catalogue only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Provider switch | Change university scope | UPSI listing mapped to response | WORKING | — |
| Programme search and clear | Filter names | Matched computing term; unmatched search gave empty state | WORKING | — |
| Field and level filters | Restrict results | **A2.17** — Baseline BLOCKED: Engineering and Bachelor produced cards; not every match checked. UTM: Engineering then Bachelor narrowed 60 to 46. All four result pages matched API offering IDs and all 46 satisfied scopeFields plus level. Raw categories alone are not the scope contract. | WORKING | — |
| Next page | Advance grid | Page indicator reached two | WORKING | — |
| Details action | Open correct record | Exact offering checked on destination | WORKING | — |
| Heart | Synchronize with details | Grid save reflected on details | WORKING | — |

### 16. Assessment result — `/student/career-assessment?attempt=:id`

`src/CareerAssessment.jsx` · Requires a completed attempt.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Scores and language | Show submitted result | Computing 12 and ICT 11 matched fixture; BM rendered | WORKING | — |
| History navigation | Open attempt list | Selected ID matched URL | WORKING | — |
| Retake | Restart | First question reopened | WORKING | — |
| View roadmap | Enter planning | Reached roadmap from results | WORKING | — |
| Custom and alternate mode links | Use correct planning mode | **A2.18** — Baseline BLOCKED: Direct mode links not verified. Completed result: both mode links opened matching ASSESSMENT and CUSTOM URLs; assessment produced a plan and custom exposed field selection. | WORKING | — |

### 17. Assessment history — `/student/career-assessment?view=history`

`src/CareerAssessment.jsx` · Selected historical attempts, not roadmap recommendations.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Select attempt | Use historical scores | Earlier attempt showed Engineering 15 and Computing 6 | WORKING | — |
| Tie display | Preserve equal leaders | Two 15s, tie notice, no recommendation link | WORKING | — |
| Oldest sort | Update selected item | First record marked current | WORKING | — |
| Interest search | Narrow records | ICT query left one | WORKING | — |
| No matches / latest shortcut | Restore list | **A2.19** — Baseline BLOCKED: Not exercised. Unmatched search showed no matches; latest shortcut opened the fixture attempt ID. | WORKING | — |

### 18. Academic Result History — `/student/academic-results?view=history`

`src/App.jsx` · Only genuine snapshots since tracking began. No marks.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| No snapshots | Truthful empty state | Empty before changes | WORKING | — |
| Select snapshots | Show immutable grades | After refresh: empty, A, B in descending order | WORKING | — |
| Empty version | Represent final deletion | Explicit no-subject state | WORKING | — |
| Load more | Fetch next cursor | **A2.20** — Baseline BLOCKED: Only three snapshots. Fourteen genuine isolated versions from grade changes: initial 12, Load more yielded 14, final detail opened. | WORKING | — |
| Load failure and retry | Recover without writing | Aborted list request showed Retry; retry restored empty state | WORKING | — |
| Snapshot editing | Preserve history | Read-only detail | INTENTIONALLY DISABLED | Keep guard |

### 19. Add/Edit Reminder — `/student/reminders → Add/Edit dialog`

`src/Reminders.jsx` · Only supported scheduling options.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Title, description and category | Populate custom task | Academic reminder created | WORKING | — |
| Date, time and Save | Schedule in local time | Future task edited to past and became due | WORKING | — |
| Cancel | Dismiss dialog | Dialog detached | WORKING | — |
| Blank Save | Prevent incomplete reminder | Disabled with empty fields | INTENTIONALLY DISABLED | Keep guard |
| Invalid time / server error | Keep draft and explain | **A2.21** — Baseline BLOCKED: Not forced. Empty time failed native validity. Forced 503 retained dialog with error and zero matching writes. Resubmission survived reload. | WORKING | — |

### 20. Notifications — `/student/reminders?tab=notifications`

`src/Reminders.jsx`, `src/NotificationBell.jsx` · Active in-app notifications only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Bell and Escape | Open without redirect and close | Panel opened and detached | WORKING | — |
| Bell mark read | Keep actionable row | Read styling remained | WORKING | — |
| Bell delete | Dismiss notification | Active row count fell | WORKING | — |
| View all | Reach inbox | Notification tab survived refresh | WORKING | — |
| Select and mark read | Show status | Detail changed to Read | WORKING | — |
| Mark all | Clear unread | Header badge removed and API count zero | WORKING | — |
| Open reminder | Select linked task | Chosen card rendered | WORKING | — |
| Toast preference | Deliver new alert | Toast appeared on enabled due event | WORKING | — |
| Toast close / follow / cross-tab dedup | Dismiss independently or navigate | **A2.22** — Baseline BLOCKED: Not directly exercised. Two pages, same owner: one toast across both. Close left DB unread, focus did not repeat it, second alert opened the correct selected task. | WORKING | — |
| Inbox filters / detail delete / bell open and read all | Act on correct subset | **A2.23** — Baseline BLOCKED: Separate inbox and dropdown variants not replayed. Bell read-all cleared badge, bell item closed panel. Inbox unread filter isolated one; delete removed it after reload; read filter returned four. | WORKING | — |
| Concurrent unread refresh | Return current unread count | **A2.24** — Baseline BLOCKED: 409 twice with shared fixture; serialized requests returned 200. Independent MySQL connections and browser tabs returned consistent counts; failed request recovered. See A1. | WORKING | See A1; isolate concurrent transactions |

### 21. Notification history — `/student/reminders?tab=history`

`src/Reminders.jsx` · Only recorded historical events.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Next page | Display remaining records | One row on second page | WORKING | — |
| Search and linked task | Find and open completed item | Matching record opened selected task | WORKING | — |
| Date and category filters | Restrict events | Seven days then career yielded one correct event | WORKING | — |
| Oldest first | Reverse timeline | **A2.25** — Baseline BLOCKED: Selection accepted; timestamps close together. Seven completed events with distinct minute offsets: oldest first displayed the five expected titles in order. | WORKING | — |
| Previous page / record dismissal | Return or dismiss where offered | **A2.26** — Baseline BLOCKED: Not replayed. Next then Previous restored oldest page. Confirmed dismissal of oldest notification; absent after reload. | WORKING | — |

### 22. Admin dashboard — `/admin/dashboard`

`src/AdminDashboard.jsx`, `src/AppShell.jsx` · Available database metrics and activity records only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Role gate | Admin only | Unauthenticated 401 and student 403 | WORKING | — |
| Overview, bars and recent activity | Reflect database | Counts, bars and event count matched data | WORKING | — |
| More analytics | Reveal expanded chart | Chart surface appeared | WORKING | — |
| Four shortcuts | Navigate to management | Students, programmes, universities and reports headings loaded | WORKING | — |
| Mobile drawer / Escape | Open then close | Open state added then removed | WORKING | — |
| BM / EN | Translate dashboard | Localized page rendered | WORKING | — |
| Admin notifications | Provide inbox | AppShell offers informational notice only | NOT SUPPORTED | No change in scope |
| Admin account menu, logout, rail, chart tooltips | Expose account and chart details | **A2.27** — Baseline BLOCKED: Not exercised separately. Admin: rail toggled twice, chart hover rendered dated new/active student counts, account settings opened and logout returned to login. | WORKING | — |

### 23. Manage Students — `/admin/students`

`src/ManageStudents.jsx` · Linked academic history protects accounts from deletion.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Search / page | Filter synthetic accounts | Six then one across pages | WORKING | — |
| Assessment filter | Separate completion states | Completed returned empty; none restored test user | WORKING | — |
| Sort name | Reorder roster | **A2.28** — Baseline BLOCKED: Response loaded; sequence not asserted. Three synthetic students sorted in expected ascending name order after async load. | WORKING | — |
| Add student | Save user | Created user found by test address | WORKING | — |
| View and Escape | Inspect record | Details dialog opened and dismissed | WORKING | — |
| Delete cancel / confirm | Keep then remove empty account | Row reopened; database lookup null after confirm | WORKING | — |
| Snapshot guard | Reject linked deletion | Student 403 and admin 409; three snapshots intact | WORKING | — |

### 24. Manage Subject Packages — `/admin/subject-packages`

`src/ManagePackages.jsx` · Referenced packages protected.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Package search and pagination | Find exact package | Second page and one code match | WORKING | — |
| Field and status | Narrow packages | Engineering and inactive counts matched | WORKING | — |
| Sort | Order by name | Expected first name observed | WORKING | — |
| View / cancel | Read saved subjects | Updated title and added subject visible after reload | WORKING | — |
| Delete / cancel | Keep or remove synthetic row | Confirmed action cleared search results | WORKING | — |
| Protection fixture | Block referenced packages | Isolated handler returned 409 and no delete; student 403 | WORKING | — |

### 25. Manage Education Pathways — `/admin/pathways`

`src/ManagePathways.jsx` · Protected original routes and referenced records.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Search / page | Locate route by code | Second page and unique test match | WORKING | — |
| Type and status filters | Narrow routes | Vocational and inactive each returned one | WORKING | — |
| Sort | Order by name | Expected first route | WORKING | — |
| View / close | Inspect saved data | Edited name and description after reload | WORKING | — |
| Cancel and confirm delete | Remove only disposable row | Empty match then reload | WORKING | — |
| Linked deletion | Reject referenced route | Programme, bookmark, recommendation and history fixtures 403/409 | WORKING | — |

### 26. Manage Programmes — `/admin/programmes`

`src/ManageProgrammes.jsx` · Programme and campus offering identities remain distinct.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Search and pagination | Find programme | 473 baseline, page two then synthetic match | WORKING | — |
| University filter | Limit provider | First returned university matched UTM | WORKING | — |
| Level, page size and recent sort | Reshape results | **A2.29** — Baseline BLOCKED: Selections accepted; full order and size not asserted. First 12 recent programme names matched DB updatedAt descending with ID tie-break; repeated under Bachelor filter. | WORKING | — |
| View and campus selection | Preserve offering identity | Option count matched DB; ID changed with campus | WORKING | — |
| Delete cancel / confirm | Remove test programme only | Synthetic code count zero | WORKING | — |
| Linked deletion | Protect offering and history | Five reference scenarios rejected student and admin deletion | WORKING | — |
| Other status / field filters | Combine filters | **A2.30** — Baseline BLOCKED: Not individually checked. Combined level, field and active status; visible rows matched the database subset in requested order. | WORKING | — |

### 27. Manage Universities — `/admin/universities`

`src/ManageUniversities.jsx` · Four supported codes are already occupied.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| List and location search | Show four providers | Two Johor matches | WORKING | — |
| Status, count sort and page size | Filter and order rows | No inactive; expected sorted position and two-row page | WORKING | — |
| View / edit / back | Open identity panel | Name field and back navigation available | WORKING | — |
| Delete / Escape | Cancel without writing | Dialog dismissed | WORKING | — |
| Referenced university delete | Reject linked removal | **A2.31** — Baseline BLOCKED: No real university submitted. Linked university: removal dialog offered only cancellation; direct admin DELETE returned 409 and all four records remained. | WORKING | — |

### 28. Generate Reports and Report Results — `/admin/reports → Generate / preview dialog`

`src/AdminReports.jsx`, `src/ReportPreviewModal.jsx` · Nine report types; no combined student activity type or individual student filter. Student status is available where supported. Preview export cache lasts 15 minutes.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Report access | Require admin | 401 anonymous; 403 student actions | WORKING | — |
| Date validation and reset | Block inverted interval | Disabled then cleared | WORKING | — |
| Generate empty range | Show zero | Zero and retained dates after Back | WORKING | — |
| Type and university | Scope totals | Filtered total matched database; unfiltered 473 | WORKING | — |
| Preview and Back | Return to same result | Summary and second preview loaded | WORKING | — |
| PDF | Download preview | Nonempty browser download completed | WORKING | — |
| CSV | Download tabular output | CSV filename and nonempty file | WORKING | — |
| Saved report View / PDF | Reopen from list | Synthetic ID preview and file after reload | WORKING | — |
| Delete record | Remove report only | Confirmed 204; absent on database reread | WORKING | — |
| BM / EN | Change result language | Generated in both languages | WORKING | — |
| Previous at page one | Avoid invalid page | Browser observed disabled Previous | INTENTIONALLY DISABLED | Keep guard |
| Other report types, status, description, pagination and expired preview | Respect all filters and expiry | **A2.32** — Baseline BLOCKED: Only student and university flows sampled. Remaining seven types each returned the chosen preview model and rendered. Inactive status reached model; description persisted. After reload pagination showed ten then one. Advancing isolated server time 16 minutes returned 410 and visible export error. | WORKING | — |
| Individual student filter | Limit to a single person | Not supported by report model | NOT SUPPORTED | No change in scope |

### 29. Admin Settings — `/admin/settings`

`src/AdminSettings.jsx` · Name, email and role read-only; password updates via authenticated API. Language is stored in the current browser.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Sidebar / identity | Show signed-in admin | Active item and synthetic email matched | WORKING | — |
| Password eye | Reveal and hide | Current input became text then toggled back | WORKING | — |
| Mismatch / length / incorrect current | Reject invalid change | Alerts and expected 401 | WORKING | — |
| Change and reload | Replace credentials | Old login 401; new login 200 | WORKING | — |
| Language | Persist locally | BM survived reload; header restored English | WORKING | — |
| Student navigation guard | Deny settings | Student redirected to own dashboard | WORKING | — |
| Name, email and role | Display identity only | Read-only by design | INTENTIONALLY DISABLED | Keep guard |

### 30. Edit Student — `/admin/students → Edit dialog`

`src/ManageStudents.jsx` · Existing editable fields only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Edit name and save | Retain changed name | Reload and email search found edit | WORKING | — |
| Other fields, invalid values and cancel | Preserve valid record | **A2.33** — Baseline BLOCKED: Not independently tested. Invalid email blocked submit; cancel restored original. New email, phone, inactive status and optional password persisted after reload; hash comparison passed. | WORKING | — |

### 31. Add/Edit Subject Package — `/admin/subject-packages → Add/Edit`

`src/ManagePackages.jsx` · Existing package validation and protection.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Add and validate | Require subject | Alert then successful save with subject | WORKING | — |
| Edit / add subject | Retain name and subject | Both visible after reload | WORKING | — |
| Remove subject / duplicate subject | Maintain unique list | **A2.34** — Baseline BLOCKED: Not independently exercised. Existing subject rejected with alert and unchanged count. Cleared pending input, removed chip, saved and verified reduced count after reload. | WORKING | — |

### 32. Add/Edit Education Pathway — `/admin/pathways → Add/Edit`

`src/ManagePathways.jsx` · Permanent codes protected.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Add / validation | Require name | Native invalid field then saved route | WORKING | — |
| Edit and save | Keep details | Updated values in reopened dialog | WORKING | — |
| Code on edit | Preserve permanent reference | Input readOnly verified | INTENTIONALLY DISABLED | Keep guard |

### 33. Programme information — `/admin/programmes → Edit → Programme Information`

`src/ManageProgrammes.jsx`, `src/CourseInformationEditor.jsx` · Sourced records use the catalogue editing workflow.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Add / required fields | Require valid identity | Blank name invalid; test row created | WORKING | — |
| University, pathway and status | Accept existing links | Selections saved on synthetic record | WORKING | — |
| Edit / save / back | Persist changed name | View after refresh matched | WORKING | — |
| Open sourced editor | Use catalogue workflow | Catalogue form loaded | WORKING | — |
| Sourced edits, approval, imports and visibility changes | Keep official data intact | **A2.35** — Baseline BLOCKED: Not submitted against catalogue. Copied offering: confirmed reference edit and hide persisted as renamed non-active programme. Reviewed catalogue preview matched 422. Separate isolated missing-facts fixture: course import preview, Confirm updates → 200 and all supplied facts matched on reread. | WORKING | — |

### 34. Programme admission requirements — `/admin/programmes → Admission Requirements → /admin/entry-requirements`

`src/AdminRequirementManager.jsx`, `src/RequirementForm.jsx`, `src/RequirementRuleEditor.jsx` · Dedicated manager edits offering-specific evidence; displays recorded routes only.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Programme tab, campus and STPM | Keep offering and route | Manager opened at matching filters | WORKING | — |
| Manager search, university and qualification | Find requirement set | Two rows at selected offering | WORKING | — |
| Sort and pagination | Change result order or page | **A2.36** — Baseline BLOCKED: Responses and rows loaded; ordering not asserted. Ascending pages 1 and 2 had disjoint IDs. Descending returned to page 1 and reversed the visible range; all three lists matched API order. | WORKING | — |
| View / close | Inspect evidence | Dialog opened; Escape dismissed | WORKING | — |
| Add / nested conditions | Persist rules | Synthetic rule verified after save and reload | WORKING | — |
| Edit | Update test rule | API read-back matched changes | WORKING | — |
| Validation and authorization | Reject bad source, grade and duplicates | 422, 409 and student 403 | WORKING | — |
| Delete cancel / confirm | Remove only test evidence | Delete history entry and unchanged fingerprint | WORKING | — |
| Bulk import, approval, exception combinations | Protect reviewed content | **A2.37** — Baseline BLOCKED: Not replayed beyond synthetic nested case. Reviewed import preview matched 39 existing records. In a separate empty requirement table, confirmed all 39 new rows; after reload every rule tree and official text matched the fixture, including exception wording. Insert-only confirmation, not a new eligibility decision. | WORKING | — |

### 35. University information — `/admin/universities → Edit → University Information`

`src/UniversityForm.jsx` · Image previews, not uploads. Campus and state are separate.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| Add / back | Show supported codes | Add panel accessible | WORKING | — |
| Create with occupied codes | Protect four-university limit | No free supported code | INTENTIONALLY DISABLED | Keep guard |
| University API validation | Reject bad website and student writes | 422 and 403; synthetic temporary table accepted valid POST | WORKING | — |
| Edit and save in browser | Persist provider details | **A2.38** — Baseline BLOCKED: No real provider modified. Copied provider: edited name, saved and reopened after refresh; value persisted. | WORKING | — |
| Image upload | Replace logo file | Preview only | NOT SUPPORTED | No change in scope |

### 36. General university requirements — `/admin/universities → Edit → General Admission Requirements`

`src/UniversityForm.jsx` · General text list only; no invented per-route links, sources or verification.

| Control / function | Expected | Actual | Status | Correction or next check |
|---|---|---|---|---|
| General tab and manager link | Scope by university | Manager retained UiTM | WORKING | — |
| General list API | Validate, save, clear | Temporary table: blank rejected; list and empty list reread | WORKING | — |
| UI add, change, remove, confirm and save | Maintain text rows | **A2.39** — Baseline BLOCKED: Write API isolated; actual provider form not submitted. Copied university: added text, confirmed removal, saved and reopened with expected count and new text. Independently edited a retained row, saved, refreshed and verified the changed text. | WORKING | — |
| Per-route source editing here | Keep general text separate | Offering evidence belongs in dedicated manager | NOT SUPPORTED | No change in scope |
