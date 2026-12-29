# EduPath C.2 — Functional execution

**2026-12-29 (test host, UTC).** Local main candidate `8101a08127c90c88895c75b51dab8b40fb75adf7`. Scope: functional behaviour only. Public deployment **HOLD**. No Stage C.3, formal model evaluation, regression gate or UAT.

| Cases | Planned | Executed | PASS | FAIL | BLOCKED |
|---|---:|---:|---:|---:|---:|
| Authentication | 2 | 2 | 2 | 0 | 0 |
| Student | 19 | 19 | 19 | 0 | 0 |
| Administrator | 15 | 15 | 15 | 0 | 0 |
| Total | 36 | 36 | 36 | 0 | 0 |

Execution coverage = (PASS + FAIL) / planned = 36/36 (100%). Pass rate = PASS / (PASS + FAIL) = 36/36 (100%). These are **combined evidence** decisions, not a replay of every button. Each parent received a new browser, API or database check. Of 218 applicable checkpoint groups, 50 use new observations alone, 75 combine targeted new observations with accepted evidence for remaining steps, and 93 rely on accepted unchanged behaviour. Thus 125/218 (57.3%) have some fresh checkpoint evidence. All 218 have a disposition; no additional cases counted. Ten intentionally disabled and eight unsupported groups remain outside scope. The other 18 plan cases remain pending.

## Basis and evidence rules

- The [plan](test-plan.md) is the execution register. Join by UI ID for module, preconditions, fixture keys, objective, steps and unchanged expected result. Each report section supplies the actual, evidence files and checkpoint decisions for the date above. Parent status PASS and defect reference none throughout. Number = provisional [interface](../interface-implementation-inventory.md) and [audit](../functionality-audit/README.md) section, not an SRS ID. **Authoritative SRS and numbered use-case mapping pending receipt.**
- F = fresh, M = mixed (new check of the operation, data or backing endpoint described above the table plus retained UI/variant evidence), R = retained. For M/R the table gives the earlier observation; its exact reference is the same interface and control name in the approved A.2 audit. Prior dates are not reassigned to C.2. M does not imply a new replay of all gestures. For example API bookmark checks do not prove a new click on each listing heart. External site reachability, simulated scheduler advances, browser fault injection, copied-university saves and destructive nested evidence edits rely on that baseline. No live external form submissions.
- Compared source changes from the interface freeze `2f1e7ca` to the candidate. Rechecked current registration privacy, login/session storage, role gates, revocation, both settings, profile proof and image access, admin edit proof and list limits; used [B.5](../security-assessment/final-verification.md) for prior security context. The old duplicate-registration 409 expectation is obsolete: the case still requires no duplicate account and identical 202 responses. A.2's shared-transaction notification anomaly is not counted as a current defect. Four parallel unread calls agreed on a real pool; no guarantee about all possible races.
- Ran the existing built SPA and Express locally on temporary loopback ports with Edge 159.0.4402.78, Node 24.18.0 and Prisma. Real login, random secrets per process, synthetic accounts only. Browser default 1440×950; settings, profile and results also checked at 768 and 390 with BM/EN changes. No new all-page layout, focus, fault-injection or security sweep. Current API checks complement rather than replace approved browser evidence. Evidence files are local under `tmp/c2/` (ignored); log names below omit .log. Logs contain assertion milestones; CHECK denotes a harness investigation, not an automatic pass. Screenshots illustrate states, not standalone persistence proof. No raw exports, accounts, credentials or receipts in this document.

## Isolation and cleanup

An existing **empty** local isolated schema was selected by strict name, database identity and blank-table checks, not the development schema. Nine migration receipts on each side; all 29 foreign-key mappings compared before use. Only 11 public-reference tables copied in dependency order and compared by row count and content digest before opening the application. University 4, Subject 13, SubjectPackage 5, EducationPathway 6, CareerQuestion 10, EducationProvider 5, ProgrammeSource 46, DegreeProgramme 473, ProgrammeOffering 1,043, ProgrammeEntryRequirement 7,118, PathwayProgrammeRelation 0. No progression link invented. No user data, credentials, uploads, historical student rows or audit/import logs copied. Only isolated clients were passed to application servers. No migration, reset or reseed.

Development database: 26 tables including migration ledger, 15,850 rows. Repeatable-read UTC snapshots: ordered columns → JSON row SHA-256 → sorted row hashes and per-table count/digest → combined SHA-256. Before and after: `e9e3fd233a7a88faf497eb4fc3f46bbe769c9b5a6296ff41da1dc0a08b4cfe90`. No changed tables. This measures row contents, not engine counters. Disposable management records removed by ID. After confirming only synthetic account domains, isolated cleanup cleared fixture records, verified zero personal/test rows and identical catalogue digests, including after the grid follow-up. Four generated 20×20 test WebPs removed only from the isolated upload directory. Servers and browsers closed. The isolated reference copy remains local.

## Triage

No confirmed application failures or unresolved required checkpoints. No production changes. Local harness observations (low severity, test owner):

- Registration privilege escalation correctly returned 403, not the harness's assumed 422. Final auth run verified 403; malformed input still 422.
- Bulk grade update cannot create absent rows (409 and a dependent missing-row 404). Added each subject first; j2 then verified edit, removal, empty history and restore.
- The first programme did not own the requested offering. Searching LG120 before choosing 1707 restored the correct STPM context. Use relational selectors, not table position.
- The roadmap tie selector follows From Career Assessment rather than opening on initial guidance. Both choices were initially clear, then explicit selection returned a generated snapshot. The reminder response exposes systemType rather than the internal key; corrected observation showed two active types becoming one.
- A provider query alone opens Overview, not the grid. Replaced the duplicate capture with the actual tab. UTM uses www.utm.my; an English sample term returned no UiTM matches. Taking an actual catalogue title instead verified positive search, paging, empty state and combined filters. No invented name or broadened catalogue scope.

## Representative browser evidence

Local filenames with first 16 hex characters of SHA-256, excluding exploratory captures:

- `UI-03-active.png de65545255aa6a3a`
- `UI-03.png 36a5ae1f17f93e1d`
- `UI-04.png b85ea36f89b79795`
- `UI-06.png 3b11dcd41e87f71b`
- `UI-08.png 013d838a6cc5c28b`
- `UI-09.png 6510649b58b4d639`
- `UI-10.png d59fd233d7b260e1`
- `UI-11.png 7acb96134840cb23`
- `UI-13-changed.png d50a53f81864a35a`
- `UI-13.png fb7f7005fd873824`
- `UI-14.png b6372c541eb9ab95`
- `UI-15-grid.png a584ff5164eabf05`
- `UI-16-tie.png cec205d876e72247`
- `UI-16.png c04dd6830ee5c6e5`
- `UI-17.png 797eb9c9db0b32d8`
- `UI-18.png bd113683b3107ba1`
- `UI-20.png cbf0808769b089fb`
- `UI-21.png a2aa75ab5b758d6e`
- `UI-22.png 7ab94f5e0746ba41`
- `UI-26.png 64f16fb6f1768272`
- `UI-28.png 57e65740acec6865`
- `UI-34-route.png ab894bc88733e841`
- `UI-34.png 6b4a32e95cc7c0a9`
- `UI-36.png cab4ba0451e5499c`

## Checkpoint results

### UI-01

**Login** · `/login` · Logs: `auth`, `system`

Empty prevented; wrong password 401; both roles reached own dashboards on refresh. Both storage choices worked per role. Logout rejected old bearer.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Empty submit | F | PASS | Empty submission remained invalid. |
| Show password | F | PASS | Login password changed to text. |
| Forgot password | R | PASS | Feedback appeared; no reset dispatch |
| Registration link | F | PASS | Registration opened from login. |
| Login / redirect | F | PASS | Both roles redirected to own dashboard. |
| Remember Me | F | PASS | Session and persistent storage each survived reload for both roles. |
| Invalid password feedback | F | PASS | Incorrect password returned 401. |

### UI-02

**Student registration** · `/register` · Logs: `auth`, `edges`, `confirm`

Mismatch and missing consent rejected; ADMIN 403. Password eyes worked. Fresh and duplicate requests returned identical 202 responses; one Student could sign in.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Back to login | R | PASS | Login form usable |
| Name, email, password and confirmation | F | PASS | Mismatch returned 422 with mismatch feedback. |
| Terms checkbox and Register | F | PASS | Missing acceptance 422; accepted 202; student row and subsequent login verified. |
| Terms and privacy notice buttons | R | PASS | Both dialogs appeared and dismissed |
| Password eyes / duplicate email | F | PASS | Both eyes toggled twice. Identical 202 body for duplicate, no second account; supersedes A.2’s 409. |

### UI-03

**Student dashboard** · `/student/dashboard` · Logs: `auth`, `j2`

Empty and populated dashboards loaded; five subjects reflected after assessment. Student logout returned to login and revoked the session.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Sidebar destinations | R | PASS | All ten URLs and main headings observed |
| Account menu / logout | M | PASS | Login route and registration accessible |
| Account shortcuts | R | PASS | Both routes reached; Home and End exercised |
| Desktop rail | R | PASS | Expanded state toggled and restored |
| Dashboard links: explore, academics, assessment and reminders | R | PASS | Four distinct main links reached expected URLs |
| Progress and next-step links | M | PASS | **A2.01** — Populated student: clicked each progress destination (assessment, grades, profile) and all four displayed next steps; URLs matched the links and loaded. |
| Activity expand / collapse | R | PASS | **A2.02** — Two saved plans plus grades and assessment: activity changed from three links to four and back to three. |
| Existing interest shortcut | R | PASS | **A2.03** — Completed assessment: interest shortcut opened history with the exact seeded attempt ID. |
| Skip link / mobile overlay | R | PASS | Workspace focused after render; overlay dismissed drawer |

### UI-04

**My Roadmap** · `/student/roadmap` · Logs: `j2`, `tie2`

Assessment and custom saves returned stable IDs on repeat; saved plan rendered and PDF opened. Tied selection required explicit input.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Assessment generation | F | PASS | Saved assessment-based snapshot; tied choice also generated successfully. |
| Journey and Why bar | M | PASS | Five stages and guidance visible |
| Form 4/5 details and Escape | R | PASS | Dialog appeared and focus returned to usable page |
| Save to Favorites dialog | R | PASS | **A2.04** — Custom Computing plan: saved the chosen university; one matching owner/code relation and matching card in Favorites after reload. |
| Download PDF | M | PASS | 200, PDF signature and one database recommendation |
| Compare and return | R | PASS | Original URL and Saved link returned; no duplicate |
| Change Interest and Explore | R | PASS | Engineering in response and UI |
| Standalone save / saved link | M | PASS | **A2.05** — Generated plan: standalone Save persisted a recommendation; Saved link carried its ID and the historical plan rendered after reload. |
| Custom generation, alternatives, Next Options, course details | M | PASS | **A2.06** — Computing custom mode: generated plan, Next options changed plan content, expanded alternatives and opened a programme dialog. Separate details check exposed SPM and source disclosures. |
| Missing prerequisites / retry | R | PASS | **A2.07** — Student without assessment: inline guidance and assessment-mode prerequisite message, zero saved plans. Forced capability failure recovered via Retry. |

### UI-05

**My Profile** · `/student/profile` · Logs: `account`, `avatar`, `edges`

Cancel restored name; malformed email blocked. Phone and reauthenticated email survived reload; old token 401. Two different images decoded after reload; guest 401, peer 404, admin allowed, detached URL 404.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Edit and cancel | F | PASS | Cancel restored prior name. |
| Email validation | F | PASS | Malformed address failed native validity. |
| Name and phone save | M | PASS | Saved fields reloaded; profile context unchanged |
| Photo validation and upload | F | PASS | Invalid text alert; PNG uploaded and replaced. |
| Avatar reload | F | PASS | Both images decoded after reload and bytes differed. Detached fetch rejected. |
| Other personal fields | M | PASS | **A2.09** — Edit form: changed passport reference, birth date, gender, race, nationality, bio, email and phone; all matched after refresh. |
| BM / EN | M | PASS | Both headings rendered across widths |

### UI-06

**Academic Results** · `/student/academic-results` · Logs: `j2`, `edges`

Five subject adds, edits and removals succeeded. Duplicate 409, invalid 422. Empty and four exact grade vectors displayed expected standing labels.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Add subject / select grade / submit | M | PASS | B survived refresh and became first snapshot |
| Edit and reset | M | PASS | C edit cancelled; no C snapshot |
| Save grades | M | PASS | A recorded after B |
| Delete cancel / confirm | M | PASS | Second dialog possible; empty snapshot after refresh |
| Results and History tabs | M | PASS | Three mutations yielded three versions |
| Custom subject / duplicate validation | M | PASS | **A2.10** — Added a custom elective, then submitted it again. Duplicate left the dialog open with exactly one result and one snapshot. |
| Standing / next-step link | M | PASS | **A2.11** — Single A fixture: Excellent standing after reload, Next Step opened the roadmap route. |

### UI-07

**Career Assessment** · `/student/career-assessment` · Logs: `j2`, `edges`

Partial answer survived reopening; incomplete submit 422. Completed two 15-answer attempts and checked scores in separate runs.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Start and answer | M | PASS | Radio selection matched fixture |
| Next, Previous and resume | M | PASS | Reload retained second answer and Previous returned to first |
| Review and submit | M | PASS | Scored result appeared |
| Language | R | PASS | BM next label and EN return |
| Unanswered question / review edit | R | PASS | **A2.12** — Unanswered Next showed an alert. Review → Edit 15 changed the answer to 5 and the reloaded draft retained it. |

### UI-08

**Universities overview** · `/student/universities` · Logs: `cat`, `gr2`

Four providers switched with corresponding official domains. University heart API returned true, false, true for each.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| University switcher / overview | M | PASS | All four providers available and overview restored |
| Heart | F | PASS | University API toggles cycled on/off/on per provider. |
| Official websites | M | PASS | All four configured HTTPS destinations ended at HTTP 200 via GET |
| Programmes tab | M | PASS | Offering grid appeared |

### UI-09

**Recommendation History** · `/student/history` · Logs: `j2`

After changed grades the older database row was identical, BM export began %PDF, peer 404. Saved plan opened by ID.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Empty history | R | PASS | Empty action visible before four fixture saves |
| Select record | M | PASS | Second row linked to matching plan after current grades changed |
| Search | R | PASS | Engineering returned one matching ID |
| Sort ascending | R | PASS | Oldest link matched saved ID |
| BM download | F | PASS | Saved ID with lang=bm returned PDF bytes. |
| View Roadmap | M | PASS | Matching URL and unified plan |

### UI-10

**My Favorites** · `/student/favorites` · Logs: `cat`

Four universities and seven unique programme/pathway bookmarks persisted after repeat requests and peer deletes; peer list empty. Owner removals cleared both lists.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Category tabs | R | PASS | Programme, university and pathway lists populated |
| Search / clear | R | PASS | Empty state then records returned |
| Name sort and clear search | R | PASS | Clear restored rows; all three orders matched locale comparison |
| View Details links | R | PASS | Correct target and selected star in all categories |
| Star toggles | M | PASS | Both pressed states observed at destination |
| Remove and refresh | M | PASS | Row count decreased after reload in each category |
| Ownership and duplicate checks | F | PASS | Repeat PUT preserved cardinality; peer list empty and removals ineffective. |

### UI-11

**My Reminders** · `/student/reminders` · Logs: `cat`, `system`

Template completed; future edit visible, disable and delete succeeded. Snooze hid due event. Academic save reduced two active system types to one.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Agenda search | R | PASS | Zero then one matching task |
| Completed filter / status reset | R | PASS | Six completed rows; all selectable |
| Sort by name | R | PASS | **A2.13** — Nine named fixtures plus system tasks: sorted agenda titles matched an independent locale sort. |
| Template and complete | M | PASS | Academic template showed Completed |
| Edit schedule | M | PASS | Renamed overdue task appeared in unread data |
| Snooze | F | PASS | Snoozed due task absent from active events. |
| Disable / enable | M | PASS | Opposite action available after each toggle |
| Delete and confirm | M | PASS | Confirmed removal detached card |
| Reload and timed redelivery | R | PASS | **A2.14** — Due personal reminder: snooze survived reload, disappeared from active inbox and had a future due time. Real processDue at due time +1 ms delivered one new notification. Controlled scheduler time, not a 15-minute wall-clock wait. |

### UI-12

**Student Settings** · `/student/settings` · Logs: `account`, `avatar`, `edges`

Incorrect proof returned 401. Password replacement survived reload; previous login and bearer rejected. Language and both switches persisted; popup matched unread API.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Password eye | R | PASS | Input type changed |
| Mismatch / incorrect old password | M | PASS | Errors shown before valid credentials |
| Update password | F | PASS | New login and replacement token worked, old password and token rejected. |
| Language and header switch | F | PASS | Header restored BM after reload; English restored from settings. |
| Reminder switch | M | PASS | Due processing paused then delivered; second owner unchanged |
| Popup switch | M | PASS | Stored after refresh; inbox retained; toast seen when enabled |

### UI-13

**Compare Pathways** · `/student/roadmap?tab=compare` · Logs: `j2`, `tie2`

Two selectors rendered. Changing one and comparing changed output rows including challenges; retained evidence covers return and favourite action.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Compare tab | F | PASS | Two populated pathway selectors present. |
| Two selectors and Compare | F | PASS | Changing first enabled selection altered comparison rows on Compare. |
| Pathway heart | R | PASS | Toggle and favorites navigation succeeded |
| Return to roadmap | R | PASS | Same URL and single saved row |
| Assessment shortcut / retry | R | PASS | **A2.15** — With no assessment, forced pathways fetch failure, clicked Retry, saw comparison cards and followed Open Career Assessment. |

### UI-14

**Programme details & requirements** · `/student/universities?code=:code&course=:offeringId` · Logs: `cat`

Offering selected by actual provider and ID displayed its requirement panel. Route-specific evidence and links retained from the same catalogue workflow.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Offering detail | F | PASS | Selected ID matched the element containing requirements. |
| STPM tab | R | PASS | Rendered record IDs matched STPM |
| Matriculation tab | R | PASS | Exact ID set matched |
| Foundation tab | R | PASS | Exact ID set matched |
| Diploma tab | R | PASS | Exact ID set matched |
| Back | R | PASS | Same offering in same position |
| Bookmark | M | PASS | Pressed state toggled |
| Source, application and expandable evidence | R | PASS | **A2.16** — UTM offering: expanded programme references, clicked both outbound actions. Official source returned HTTP 200 application/pdf with PDF signature; portal opened Admission to UTM. Six distinct sampled links returned 200. Not a census of external documents. |

### UI-15

**Programme listing** · `/student/universities → Programmes & Requirements` · Logs: `gr2`

Reached second page, matched DIPLOMA PERAKAUNAN, saw no-match state, cleared and combined engineering with bachelor filter successfully.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Provider switch | M | PASS | UPSI listing mapped to response |
| Programme search and clear | F | PASS | Actual name matched; zero hits for absent term; cleared. |
| Field and level filters | F | PASS | Combined engineering and bachelor results rendered. |
| Next page | F | PASS | Footer reached 2 / … |
| Details action | M | PASS | Exact offering checked on destination |
| Heart | M | PASS | Grid save reflected on details |

### UI-16

**Assessment result** · `/student/career-assessment?attempt=:id` · Logs: `j2`, `edges`, `tie2`

Five independent leader vectors scored 15 versus 6. Computing and ICT tied at 15 with null primary. Neither radio preselected; selecting one produced a snapshot.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Scores and language | M | PASS | Computing 12 and ICT 11 matched fixture; BM rendered |
| History navigation | R | PASS | Selected ID matched URL |
| Retake | R | PASS | First question reopened |
| View roadmap | F | PASS | Result action opened planning and supported explicit tie choice. |
| Custom and alternate mode links | R | PASS | **A2.18** — Completed result: both mode links opened matching ASSESSMENT and CUSTOM URLs; assessment produced a plan and custom exposed field selection. |

### UI-17

**Assessment history** · `/student/career-assessment?view=history` · Logs: `j2`

Newer and older attempt IDs returned in reverse order. Earlier attempt still displayed both tied fields after subsequent completion.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Select attempt | M | PASS | Earlier attempt showed Engineering 15 and Computing 6 |
| Tie display | M | PASS | Two 15s, tie notice, no recommendation link |
| Oldest sort | R | PASS | First record marked current |
| Interest search | R | PASS | ICT query left one |
| No matches / latest shortcut | R | PASS | **A2.19** — Unmatched search showed no matches; latest shortcut opened the fixture attempt ID. |

### UI-18

**Academic Result History** · `/student/academic-results?view=history` · Logs: `j2`

Empty history, disjoint cursor pages, final empty items and unchanged first detail after further saves; peer detail 404.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| No snapshots | F | PASS | Initial snapshots array empty. |
| Select snapshots | M | PASS | After refresh: empty, A, B in descending order |
| Empty version | F | PASS | Newest stored snapshot contained zero items after last deletion. |
| Load more | M | PASS | **A2.20** — Fourteen genuine isolated versions from grade changes: initial 12, Load more yielded 14, final detail opened. |
| Load failure and retry | R | PASS | Aborted list request showed Retry; retry restored empty state |

### UI-19

**Add/Edit Reminder** · `/student/reminders → Add/Edit dialog` · Logs: `cat`

Invalid time 422. Created future item, updated same ID and found edited title on page reload.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Title, description and category | R | PASS | Academic reminder created |
| Date, time and Save | M | PASS | Future task edited to past and became due |
| Cancel | R | PASS | Dialog detached |
| Invalid time / server error | M | PASS | **A2.21** — Empty time failed native validity. Forced 503 retained dialog with error and zero matching writes. Resubmission survived reload. |

### UI-20

**Notifications** · `/student/reminders?tab=notifications` · Logs: `cat`, `system`, `avatar`

Due reminder visible. Read reduced unread by one without dropping active item, read-all reached zero. Four simultaneous reads agreed.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Bell and Escape | R | PASS | Panel opened and detached |
| Bell mark read | R | PASS | Read styling remained |
| Bell delete | R | PASS | Active row count fell |
| View all | R | PASS | Notification tab survived refresh |
| Select and mark read | M | PASS | Detail changed to Read |
| Mark all | F | PASS | Read-all produced zero unread. |
| Open reminder | R | PASS | Chosen card rendered |
| Toast preference | M | PASS | Toast appeared on enabled due event |
| Toast close / follow / cross-tab dedup | R | PASS | **A2.22** — Two pages, same owner: one toast across both. Close left DB unread, focus did not repeat it, second alert opened the correct selected task. |
| Inbox filters / detail delete / bell open and read all | R | PASS | **A2.23** — Bell read-all cleared badge, bell item closed panel. Inbox unread filter isolated one; delete removed it after reload; read filter returned four. |
| Concurrent unread refresh | M | PASS | **A2.24** — Independent MySQL connections and browser tabs returned consistent counts; failed request recovered. See A1. |

### UI-21

**Notification history** · `/student/reminders?tab=history` · Logs: `cat`

Completing reminder removed active notification and showed its title in history.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Next page | R | PASS | One row on second page |
| Search and linked task | M | PASS | Matching record opened selected task |
| Date and category filters | R | PASS | Seven days then career yielded one correct event |
| Oldest first | R | PASS | **A2.25** — Seven completed events with distinct minute offsets: oldest first displayed the five expected titles in order. |
| Previous page / record dismissal | R | PASS | **A2.26** — Next then Previous restored oldest page. Confirmed dismissal of oldest notification; absent after reload. |

### UI-22

**Admin dashboard** · `/admin/dashboard` · Logs: `adm`, `auth`, `j2`

Student denied. Student count matched DB; four universities, seven trend entries and recent activity present. Admin logout invalidated bearer.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Role gate | F | PASS | Student 403 on dashboard API. |
| Overview, bars and recent activity | M | PASS | Counts, bars and event count matched data |
| More analytics | R | PASS | Chart surface appeared |
| Four shortcuts | R | PASS | Students, programmes, universities and reports headings loaded |
| Mobile drawer / Escape | R | PASS | Open state added then removed |
| BM / EN | R | PASS | Localized page rendered |
| Admin account menu, logout, rail, chart tooltips | M | PASS | **A2.27** — Admin: rail toggled twice, chart hover rendered dated new/active student counts, account settings opened and logout returned to login. |

### UI-23

**Manage Students** · `/admin/students` · Logs: `adm`, `confirm`

Added and opened synthetic student, cancelled then deleted after confirmation. Snapshot-only account deletion 409; both snapshots retained. Student list request forbidden to student.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Search / page | M | PASS | Six then one across pages |
| Assessment filter | R | PASS | Completed returned empty; none restored test user |
| Sort name | R | PASS | **A2.28** — Three synthetic students sorted in expected ascending name order after async load. |
| Add student | F | PASS | Dialog-created account found by exact search. |
| View and Escape | F | PASS | Viewed revised student then dismissed with Escape. |
| Delete cancel / confirm | F | PASS | Cancelled removal, reopened, confirmed; user count for address zero. |
| Snapshot guard | F | PASS | 409; two historical rows retained. |

### UI-24

**Manage Subject Packages** · `/admin/subject-packages` · Logs: `adm`, `more`, `edges`

Five packages at baseline; disposable package removed with 204 and mapped package deletion rejected with 409.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Package search and pagination | R | PASS | Second page and one code match |
| Field and status | R | PASS | Engineering and inactive counts matched |
| Sort | R | PASS | Expected first name observed |
| View / cancel | R | PASS | Updated title and added subject visible after reload |
| Delete / cancel | M | PASS | Confirmed action cleared search results |
| Protection fixture | F | PASS | Mapped package deletion 409. |

### UI-25

**Manage Education Pathways** · `/admin/pathways` · Logs: `adm`, `more`

Six original routes; disposable edit persisted then deletion 204; protected code edit and original removal 409.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Search / page | R | PASS | Second page and unique test match |
| Type and status filters | R | PASS | Vocational and inactive each returned one |
| Sort | R | PASS | Expected first route |
| View / close | R | PASS | Edited name and description after reload |
| Cancel and confirm delete | M | PASS | Empty match then reload |
| Linked deletion | M | PASS | Programme, bookmark, recommendation and history fixtures 403/409 |

### UI-26

**Manage Programmes** · `/admin/programmes` · Logs: `adm`, `more`

473 programmes; pagination and editor opened. Source-linked deletion 409; disposable programme removed.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Search and pagination | M | PASS | 473 baseline, page two then synthetic match |
| University filter | R | PASS | First returned university matched UTM |
| Level, page size and recent sort | R | PASS | **A2.29** — First 12 recent programme names matched DB updatedAt descending with ID tie-break; repeated under Bachelor filter. |
| View and campus selection | M | PASS | Option count matched DB; ID changed with campus |
| Delete cancel / confirm | M | PASS | Synthetic code count zero |
| Linked deletion | F | PASS | Catalogue programme deletion 409. |
| Other status / field filters | R | PASS | **A2.30** — Combined level, field and active status; visible rows matched the database subset in requested order. |

### UI-27

**Manage Universities** · `/admin/universities` · Logs: `adm`, `more`

Four universities. Editor opened; linked removal 409. No fifth university created.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| List and location search | R | PASS | Two Johor matches |
| Status, count sort and page size | R | PASS | No inactive; expected sorted position and two-row page |
| View / edit / back | M | PASS | Name field and back navigation available |
| Delete / Escape | R | PASS | Dialog dismissed |
| Referenced university delete | F | PASS | Linked university removal 409. |

### UI-28

**Generate Reports and Report Results** · `/admin/reports → Generate / preview dialog` · Logs: `reports`

All nine types produced PDF and CSV. Wrong admin 403, unknown key 410, invalid range disabled. Empty range zero, UiTM 259 matched DB and filter survived Back.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Report access | F | PASS | Student denied and different administrator could not reuse preview. |
| Date validation and reset | F | PASS | Inverted dates disabled generation; reset allowed another range. |
| Generate empty range | F | PASS | Empty historical range returned zero. |
| Type and university | F | PASS | UiTM preview count 259 matched independent query. |
| Preview and Back | F | PASS | Returning preserved UiTM. |
| PDF | F | PASS | All nine preview keys yielded PDF magic bytes. |
| CSV | F | PASS | All nine matching previews returned nonempty CSV bodies. |
| Saved report View / PDF | R | PASS | Synthetic ID preview and file after reload |
| Delete record | F | PASS | Nine generated records individually deleted. |
| BM / EN | R | PASS | Generated in both languages |
| Other report types, status, description, pagination and expired preview | M | PASS | **A2.32** — Remaining seven types each returned the chosen preview model and rendered. Inactive status reached model; description persisted. After reload pagination showed ten then one. Advancing isolated server time 16 minutes returned 410 and visible export error. |

### UI-29

**Admin Settings** · `/admin/settings` · Logs: `account`, `auth`

Invalid password rejected. New password and replacement token worked after refresh; old credentials failed. BM restored and EN selectable.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Sidebar / identity | M | PASS | Active item and synthetic email matched |
| Password eye | R | PASS | Current input became text then toggled back |
| Mismatch / length / incorrect current | M | PASS | Alerts and expected 401 |
| Change and reload | F | PASS | Old password and token rejected, replacement remained authorized on reload. |
| Language | F | PASS | BM persisted; header switched to EN. |
| Student navigation guard | R | PASS | Student redirected to own dashboard |

### UI-30

**Edit Student** · `/admin/students → Edit dialog` · Logs: `adm`, `confirm`

Invalid edit cancelled. Missing or wrong proof returned 409 without changed email. Valid administrator proof saved name and email, confirmed after reload; former bearer rejected.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Edit name and save | F | PASS | Authorized email/name edit visible on reopened detail. |
| Other fields, invalid values and cancel | M | PASS | **A2.33** — Invalid email blocked submit; cancel restored original. New email, phone, inactive status and optional password persisted after reload; hash comparison passed. |

### UI-31

**Add/Edit Subject Package** · `/admin/subject-packages → Add/Edit` · Logs: `adm`, `more`

Empty creation 422. Created inactive package with existing subject list. Name edit persisted without reactivation; removed fixture.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Add and validate | M | PASS | Alert then successful save with subject |
| Edit / add subject | M | PASS | Both visible after reload |
| Remove subject / duplicate subject | R | PASS | **A2.34** — Existing subject rejected with alert and unchanged count. Cleared pending input, removed chip, saved and verified reduced count after reload. |

### UI-32

**Add/Edit Education Pathway** · `/admin/pathways → Add/Edit` · Logs: `adm`, `more`

Empty input 422; synthetic route created, code replacement rejected, allowed edit persisted without reactivation.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Add / validation | M | PASS | Native invalid field then saved route |
| Edit and save | M | PASS | Updated values in reopened dialog |

### UI-33

**Programme information** · `/admin/programmes → Edit → Programme Information` · Logs: `adm`, `more`, `final`

Edited disposable linked programme without affecting active status. Catalogue preview accepted 100 test career entries, 101 rejected; student denied.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Add / required fields | M | PASS | Blank name invalid; test row created |
| University, pathway and status | M | PASS | Selections saved on synthetic record |
| Edit / save / back | M | PASS | View after refresh matched |
| Open sourced editor | M | PASS | Catalogue form loaded |
| Sourced edits, approval, imports and visibility changes | M | PASS | **A2.35** — Copied offering: confirmed reference edit and hide persisted as renamed non-active programme. Reviewed catalogue preview matched 422. Separate isolated missing-facts fixture: course import preview, Confirm updates → 200 and all supplied facts matched on reread. |

### UI-34

**Programme admission requirements** · `/admin/programmes → Admission Requirements → /admin/entry-requirements` · Logs: `more`, `edges`

LG120 offering 1707 STPM retained in manager. Copied rule duplicate 409, 101 groups rejected with 422 and student 403.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Programme tab, campus and STPM | F | PASS | STPM and offering 1707 retained from programme editor. |
| Manager search, university and qualification | M | PASS | Two rows at selected offering |
| Sort and pagination | R | PASS | **A2.36** — Ascending pages 1 and 2 had disjoint IDs. Descending returned to page 1 and reversed the visible range; all three lists matched API order. |
| View / close | R | PASS | Dialog opened; Escape dismissed |
| Add / nested conditions | R | PASS | Synthetic rule verified after save and reload |
| Edit | R | PASS | API read-back matched changes |
| Validation and authorization | M | PASS | 422, 409 and student 403 |
| Delete cancel / confirm | R | PASS | Delete history entry and unchanged fingerprint |
| Bulk import, approval, exception combinations | R | PASS | **A2.37** — Reviewed import preview matched 39 existing records. In a separate empty requirement table, confirmed all 39 new rows; after reload every rule tree and official text matched the fixture, including exception wording. Insert-only confirmation, not a new eligibility decision. |

### UI-35

**University information** · `/admin/universities → Edit → University Information` · Logs: `adm`, `more`

University editor opened. Empty or malformed website submission rejected, occupied code 409. Valid copied-provider edit evidence retained.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| Add / back | R | PASS | Add panel accessible |
| University API validation | M | PASS | 422 and 403; synthetic temporary table accepted valid POST |
| Edit and save in browser | R | PASS | **A2.38** — Copied provider: edited name, saved and reopened after refresh; value persisted. |

### UI-36

**General university requirements** · `/admin/universities → Edit → General Admission Requirements` · Logs: `adm`

General panel opened separately and linked to manager. Retained copied-row results cover save and cancellation.

| Control | Origin | Result | Observation (M/R: retained component) |
|---|---|---|---|
| General tab and manager link | M | PASS | Manager retained UiTM |
| General list API | R | PASS | Temporary table: blank rejected; list and empty list reread |
| UI add, change, remove, confirm and save | R | PASS | **A2.39** — Copied university: added text, confirmed removal, saved and reopened with expected count and new text. Independently edited a retained row, saved, refreshed and verified the changed text. |
