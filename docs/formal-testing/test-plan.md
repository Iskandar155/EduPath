# EduPath formal testing plan — C.1 through D.1, with E.3 engine verification

## E.3 current recommendation checkpoints

30 December 2026 MYT · implementation 50d076c. This versioned update takes precedence for the active engine. The original 54-row register below is the **historical** C/D baseline. Preserve its IDs, outcomes and retests; DT-01–08 apply only to the retired fitted classifier. Do not transfer a tier threshold, model agreement rate or historical group PASS to DeepSeek. These are focused checkpoints under existing case references, not new SRS IDs or a new 54-case run.

Use S in the isolated synthetic schema, C and five grades AACCB in H order. Record the V2 questionnaire Q with Computing 15 and the others 6. Use the authenticated browser for live tasks; verify provider usage, saved revisions and catalogue joins independently. See the [E.3 results and evidence](final-testing-report.md#e3-deepseek-verification) and [E.2 controls](../deployment/deepseek-integration.md).

| Affected case / historical analogue | Current steps and expected result | E.3 outcome (checkpoint only) |
|---|---|---|
| UI-04, UI-16; DT-01/02 | Generate from Q, then compare with manual Engineering on the same grades. Require field-scoped options, validated choices, at most three per layer, local facts and no eligibility assertion. | PASS live: Computing and Engineering, each 2 packages / 3 post-SPM / 3 degrees. All five fields exercised in both modes with mock transport, not five live pairs. |
| UI-04; DT-03/04/05 | Change Mathematics A to E in memory, then omit grades. Check provider inputs, cache separation and explanations; do not require an invented tier or a forced order change. | PASS for controlled inputs: revised grade and explanation, different revision, empty grades and no invented Mathematics reason. Live grade-only ranking sensitivity not measured. |
| UI-04, UI-16; DT-06 | Reject unsupported field and require a choice for tied leaders before inference. | PASS offline: HEALTH rejected, Computing/ICT tie unresolved, no model calls for either. |
| UI-04, UI-14; DT-07 | Validate saved names, campuses, scopes, routes, source URLs, nested conditions and verification status by offering. Compare BM/EN reasons with permitted codes. | PASS: 9 and 25 offering references, 39 and 147 applicable requirement rows respectively; 16 bilingual card checks. No admission guarantee. |
| UI-04, UI-09, UI-13; DT-08 | Save, revisit in a separate session, export, change the compared pathway and open classic comparison. Check no further inference; check coalescing with a mock. | PASS: two distinct saved plans reopened, PDF signature verified, comparison changed, classic view accessible. No deterministic promise across fresh calls. |
| INT-03, E2E-01, REG-01, UAT-01 | Recheck changed boundaries before renewed full acceptance. | Focused persistence and Student workflow steps passed. Peer/restart checks on AI saves, C5-01 with provider latency, full candidate regression and repeated simulated acceptance are not credited here. |
| SEC-02 | Retain HTTPS/proxy criteria and evaluate provider data flows separately before real use. | Originally BLOCKED; [F.7 restricted HTTPS retest](security-testing-report.md#f7--sec-02-staging-retest) PASS. No clearance for real-student inference or public deployment. |

## Original formal register and procedures (pre-migration)

**C.2, C.3, C.4 and C.5 executed.** See [functional evidence](functional-testing-report.md), [integration evidence](integration-testing-report.md) and [Decision Tree evidence](decision-tree-testing-report.md). [System evidence](system-testing-report.md): originally one pass and one failure; [C.5.1 retest](defect-C5-01-resolution.md) brings the current total to two passes. [C.6 regression](regression-testing-report.md) original REG-01 FAIL; [C.6.1 retest](regression-defect-resolution.md) PASS. [C.7 security](security-testing-report.md): SEC-01 PASS; SEC-02 BLOCKED pending approved staging. [C.7 baseline](final-testing-report.md) predates [D.1 simulated UAT](uat-testing-report.md). 54 cases: 36 UI workflows (2 authentication, 19 student, 15 admin), 8 Decision Tree, 3 integration, 2 cross-role journeys, 2 combined security, 1 regression gate and 2 UAT scenarios. The 218 control checkpoints below belong to the 36 UI cases; do not add them to 54 as independent tests.

## Requirements and procedure

- Numeric references are actual entries of the [approved inventory](../interface-implementation-inventory.md) and matching [Stage A.2 named use cases and routes](../functionality-audit/README.md). Follow the referenced route/dialog. A1–A6 refer to the [original security findings and verification matrix](../security-assessment/final-verification.md); A.2 refers to the interaction audit. Scope = [enabled student fields](../../shared/studentScope.js); V2 = [documented tree policy](../phase5f/README.txt), [roadmap contract](../../README.md), [grade scale](../../shared/academics.js) and [existing automatic ranking expectations](../../tests/node/automaticRoadmap.test.js).
- No standalone SRS or numbered use-case register located in this workspace. These are provisional, traceable use-case references, **not SRS IDs**. Reconcile the authoritative SRS and use cases with the supervisor before claiming requirements coverage. UI/DT/etc. are new test IDs only.
- Start on the pinned candidate, with [qualified isolation](environment-qualification.md), synthetic data and the recorded role. For each UI workflow execute its named checkpoints below, compare the displayed outcome to the expected API response and an independent read where applicable. For writes capture before/after, reload, verify scope and roll back or remove only disposable records. Check cancellation and failed submissions leave data unchanged. For visible state variants cover loading, empty and controlled failure/retry, keyboard focus, BM/EN and desktop/tablet/mobile widths. Do not contact real applicants or submit to external portals.
- Capture sanitized observations in a private case directory with timestamps, versions, status and DB comparisons. Do not publish credentials or private images. Never label historical passes as fresh execution. C.2 explicitly permits retained evidence for unchanged individual controls: see the report for attribution and the registration contract change. A missing or failed required checkpoint prevents a group pass. Keep the 10 intentionally disabled and 8 unsupported controls outside the pass count.
- Sequence: isolated UI and data workflows, integration, journeys, regression/ML and focused security evidence review, then consented UAT after defects are triaged. Stop on unintended writes, wrong target, access violations or sensitive output. Release is separate: require explicit risk decisions and evidence on the real target.

## Fixture key

[Formal input factory](../../tests/fixtures/formalData.mjs) supplies disposable data, not expected outputs. Create fresh per case and never serialize returned credentials. Use [existing isolation fixtures](../../scripts/phase4g-isolation.mjs) only after inspecting their schema and source requirements.

- S = synthetic owner, S2 second session, peer distinct student, A/A2 administrator and second login. Guest has fresh browser state. Disposable = otherwise empty synthetic student; add only snapshot history for guard case.
- H = real isolated subject IDs resolved by code through academicInputs. Save baseline then mathOnly, repeat, remove all through actual CRUD, not a fabricated history insert. Check internal 75% bands in priority order: three A of four excellent, A/B/B/D good, A/B/C/D satisfactory, C/C/D/E needs improvement, empty unavailable. Missing subjects are omitted, not zero. Keep prior snapshot ID, name and grade for comparison.
- Q = V2 15 answers, three per field; leaders get 5 per item (15), others 2 (6), explicit Computing/ICT tie. Repeat each field: COMPUTING, ICT, BUSINESS_STUDIES, ACCOUNTING, ENGINEERING. Health is not an additional enabled field. Preserve historical-only evidence separately.
- C = approved frozen catalogue rows and offering identities, reviewed mapping and available real pathways in isolation. Select one visible offering and same-university target, including distinct campuses when available. Pass to bookmarkTargets with a valid pathway. Do not infer missing source mappings. R = save two actual generated journeys with distinct interests and record returned IDs, not hand-entered recommendations.
- N = factory near/future Asia/Kuala_Lumpur inputs; use an isolated worker and genuine due events. Prepare completed/read/disabled/snoozed examples and more than one page via supported actions. No invented notifications.
- M = administrator and disposable copies of one linked and one unlinked permitted entity, use supported catalogue values. Use only reviewed source material for admission operations, preserving nested alternatives. If reference fixtures lack a relationship, provenance or an unused supported university code, block that variant rather than invent data or alter scope.
- P = nine report types from shared/reports.js, empty range, valid and inverted ranges, matching role and supported filters only. Use known synthetic roster before changes; count independently at preview time.
- Grade strings use MATH/SCI/BI/BM/HIST. Freeze hashes and compute expected policy from documented central/support groups independently of prediction code. Do not treat an absent support group as F. Include B+ (7), C (5), D (3), adjacent lower grades and unsupported/missing mappings. Separate the subject-sensitivity comparisons from an actual change of career field or generation mode. Compare only mapped items, not arbitrary favourite titles. A policy mismatch is a research discrepancy to investigate, not evidence of actual student aptitude. No training, model changes or predictive accuracy claim.

## Cases

| Test ID | Use case / source | Module | Objective | Preconditions | Data | Steps | Expected | Actual | Status | Evidence ref |
|---|---|---|---|---|---|---|---|---|---|---|
| UI-01 | 1 | Login | Check sign-in and recovery | Guest | S/A | Submit empty and wrong passwords; toggle visibility; sign in each role with Remember Me on/off; reload | Errors generic; matching dashboard and storage; no recovery dispatch | Empty prevented; wrong password 401; both roles reached own dashboards on refresh. Both storage choices worked per role. Logout rejected old bearer. | PASS | [2026-12-29 UI-01](functional-testing-report.md#ui-01) |
| UI-02 | 2 | Student registration | Check signup privacy | Guest | fresh and duplicate S | Try mismatch, missing consent and admin role; register valid student twice then sign in | Student only; no extra account; same generic 202 for accepted and duplicate | Mismatch and missing consent rejected; ADMIN 403. Password eyes worked. Fresh and duplicate requests returned identical 202 responses; one Student could sign in. | PASS | [2026-12-29 UI-02](functional-testing-report.md#ui-02) |
| UI-03 | 3 | Student dashboard | Check personalized guidance | S | empty then active | Compare progress before and after H/Q; navigate all shortcuts and sign out | Only own saved milestones; correct links and sign-out | Empty and populated dashboards loaded; five subjects reflected after assessment. Student logout returned to login and revoked the session. | PASS | [2026-12-29 UI-03](functional-testing-report.md#ui-03) |
| UI-04 | 4 | My Roadmap | Inspect journey and saving | S | H/Q/C | Generate assessment and custom journeys; inspect all stages, details, alternatives and PDF; save twice | Valid scoped ranked items only, at most three per supported group; no duplicate snapshot | Assessment and custom saves returned stable IDs on repeat; saved plan rendered and PDF opened. Tied selection required explicit input. | PASS | [2026-12-29 UI-04](functional-testing-report.md#ui-04) |
| UI-05 | 5 | My Profile | Maintain private profile | S | peer and image | Cancel edit; save phone; change email with proof; upload, replace and detach raster | Only confirmed changes persist; protected avatar follows current reference | Cancel restored name; malformed email blocked. Phone and reauthenticated email survived reload; old token 401. Two different images decoded after reload; guest 401, peer 404, admin allowed, detached URL 404. | PASS | [2026-12-29 UI-05](functional-testing-report.md#ui-05) |
| UI-06 | 6 | Academic Results | Maintain grades and standing | S | H | Add and edit supported grades; try duplicate and invalid subjects; cancel then confirm deletion | Current rows match valid saves only; no invented marks; internal bands per H | Five subject adds, edits and removals succeeded. Duplicate 409, invalid 422. Empty and four exact grade vectors displayed expected standing labels. | PASS | [2026-12-29 UI-06](functional-testing-report.md#ui-06) |
| UI-07 | 7 | Career Assessment | Complete assessment | S | Q | Answer partly, go back, reload, try incomplete submit, finish all 15 | Draft resumes; incomplete rejected; one completed attempt | Partial answer survived reopening; incomplete submit 422. Completed two 15-answer attempts and checked scores in separate runs. | PASS | [2026-12-29 UI-07](functional-testing-report.md#ui-07) |
| UI-08 | 8 | Universities overview | Browse approved providers | S | C | Switch each university; toggle heart; open official links and listing | Correct provider, domain, favourite and catalogue context | Four providers switched with corresponding official domains. University heart API returned true, false, true for each. | PASS | [2026-12-29 UI-08](functional-testing-report.md#ui-08) |
| UI-09 | 9 | Recommendation History | Recover original recommendations | S | R | Check empty state then search, sort and select older save after changing grades; open PDF | Dates, groups, offering IDs and PDF match original save | After changed grades the older database row was identical, BM export began %PDF, peer 404. Saved plan opened by ID. | PASS | [2026-12-29 UI-09](functional-testing-report.md#ui-09) |
| UI-10 | 10 | My Favorites | Persist favourite targets | S | C and peer | Star university, offering and pathway twice; refresh; open and remove; compare peer | Unique owned references, correct details, no loss of roadmap history | Four universities and seven unique programme/pathway bookmarks persisted after repeat requests and peer deletes; peer list empty. Owner removals cleared both lists. | PASS | [2026-12-29 UI-10](functional-testing-report.md#ui-10) |
| UI-11 | 11 | My Reminders | Manage reminder lifecycle | S | N | Activate template; edit, snooze, complete, disable and delete separate tasks; resolve system condition | Statuses and list filters agree with saved Malaysia times; no duplicate system task | Template completed; future edit visible, disable and delete succeeded. Snooze hid due event. Academic save reduced two active system types to one. | PASS | [2026-12-29 UI-11](functional-testing-report.md#ui-11) |
| UI-12 | 12 | Student Settings | Update student settings | S | S2 | Reject invalid current password; save valid change; switch language and notification options | Replacement session persists; old login rejected; preferences and header synchronize | Incorrect proof returned 401. Password replacement survived reload; previous login and bearer rejected. Language and both switches persisted; popup matched unread API. | PASS | [2026-12-29 UI-12](functional-testing-report.md#ui-12) |
| UI-13 | 13 | Compare Pathways | Compare pathways | S | two supported options | Choose two distinct options; switch one and compare again; return | Updated strengths, weaknesses, challenges and alignment; no scores or automatic winner | Two selectors rendered. Changing one and comparing changed output rows including challenges; retained evidence covers return and favourite action. | PASS | [2026-12-29 UI-13](functional-testing-report.md#ui-13) |
| UI-14 | 14 | Programme details & requirements | Check admission evidence | S | C | Select one offering then switch recorded routes, expand evidence, inspect links and return | General and specific conditions separated; unsupported evidence labelled; campus retained | Offering selected by actual provider and ID displayed its requirement panel. Route-specific evidence and links retained from the same catalogue workflow. | PASS | [2026-12-29 UI-14](functional-testing-report.md#ui-14) |
| UI-15 | 15 | Programme listing | Find offerings | S | C | Change provider, level and field; search, clear, page and open a long title | Correct visible subset and offering ID; no hidden entries | Reached second page, matched DIPLOMA PERAKAUNAN, saw no-match state, cleared and combined engineering with bachelor filter successfully. | PASS | [2026-12-29 UI-15](functional-testing-report.md#ui-15) |
| UI-16 | 16 | Assessment result | Interpret actual scores | S | Q | Inspect result and tie; switch language and explicitly choose leader for roadmap | Totals match answer sums; no forced tie winner | Five independent leader vectors scored 15 versus 6. Computing and ICT tied at 15 with null primary. Neither radio preselected; selecting one produced a snapshot. | PASS | [2026-12-29 UI-16](functional-testing-report.md#ui-16) |
| UI-17 | 17 | Assessment history | Read older attempt | S | Q two attempts | Sort, search, select older attempt, reset and inspect latest | Selected scores preserved without changing active latest assessment | Newer and older attempt IDs returned in reverse order. Earlier attempt still displayed both tied fields after subsequent completion. | PASS | [2026-12-29 UI-17](functional-testing-report.md#ui-17) |
| UI-18 | 18 | Academic Result History | Protect immutable history | S | H and peer | Check empty; create versions including empty; load next cursor, retry error and inspect earlier record | Newest first with stable tie-break, no duplicates; earlier version unchanged; no peer access | Empty history, disjoint cursor pages, final empty items and unchanged first detail after further saves; peer detail 404. | PASS | [2026-12-29 UI-18](functional-testing-report.md#ui-18) |
| UI-19 | 19 | Add/Edit Reminder | Validate reminder dialog | S | N | Try invalid schedule and cancel; add then edit a future task | Validation and cancel cause no write; single saved task updated | Invalid time 422. Created future item, updated same ID and found edited title on page reload. | PASS | [2026-12-29 UI-19](functional-testing-report.md#ui-19) |
| UI-20 | 20 | Notifications | Check active notifications | S | N two tabs | Trigger due event; inspect bell and toast; read, mark all, follow and dismiss | One delivery; reading alone retains active task; unread count synchronized | Due reminder visible. Read reduced unread by one without dropping active item, read-all reached zero. Four simultaneous reads agreed. | PASS | [2026-12-29 UI-20](functional-testing-report.md#ui-20) |
| UI-21 | 21 | Notification history | Inspect historical events | S | N completed rows | Search and filter by date/category, sort, page, open linked task, dismiss | Only genuine historical events and matching statuses; task preserved | Completing reminder removed active notification and showed its title in history. | PASS | [2026-12-29 UI-21](functional-testing-report.md#ui-21) |
| UI-22 | 22 | Admin dashboard | Inspect overview | A | S denied | Compare cards, chart and recent entries to DB counts; follow shortcuts, change language and log out | Matching aggregates and role-only access | Student denied. Student count matched DB; four universities, seven trend entries and recent activity present. Admin logout invalidated bearer. | PASS | [2026-12-29 UI-22](functional-testing-report.md#ui-22) |
| UI-23 | 23 | Manage Students | Manage student accounts | A | disposable S and H | Search, sort, add and view; cancel deletion, try snapshot-only deletion, delete empty fixture | 409 and history retained for protected account; empty deletion succeeds | Added and opened synthetic student, cancelled then deleted after confirmation. Snapshot-only account deletion 409; both snapshots retained. Student list request forbidden to student. | PASS | [2026-12-29 UI-23](functional-testing-report.md#ui-23) |
| UI-24 | 24 | Manage Subject Packages | Find and protect packages | A | M packages | Filter, sort, page, view; cancel, confirm disposable deletion; try linked deletion | Only unreferenced synthetic package removed | Five packages at baseline; disposable package removed with 204 and mapped package deletion rejected with 409. | PASS | [2026-12-29 UI-24](functional-testing-report.md#ui-24) |
| UI-25 | 25 | Manage Education Pathways | Check route safeguards | A | M pathways | Search, filter, view and delete disposable vs linked route | Referenced routes protected; original codes intact | Six original routes; disposable edit persisted then deletion 204; protected code edit and original removal 409. | PASS | [2026-12-29 UI-25](functional-testing-report.md#ui-25) |
| UI-26 | 26 | Manage Programmes | Manage programme directory | A | M/C | Search by university and level; sort, page and select two campuses; test deletion guard | Offerings remain distinct; linked programme protected | 473 programmes; pagination and editor opened. Source-linked deletion 409; disposable programme removed. | PASS | [2026-12-29 UI-26](functional-testing-report.md#ui-26) |
| UI-27 | 27 | Manage Universities | Manage university directory | A | C | Filter location, sort counts, view selected provider, cancel and attempt linked removal | Four scoped providers; matching counts and protected references | Four universities. Editor opened; linked removal 409. No fifth university created. | PASS | [2026-12-29 UI-27](functional-testing-report.md#ui-27) |
| UI-28 | 28 | Generate Reports and Report Results | Generate and export reports | A | P | Run supported filters per type; reset, empty range, preview, back, export PDF/CSV; test expired key | Totals match independent query; same filters and owner; stale preview refused | All nine types produced PDF and CSV. Wrong admin 403, unknown key 410, invalid range disabled. Empty range zero, UiTM 259 matched DB and filter survived Back. | PASS | [2026-12-29 UI-28](functional-testing-report.md#ui-28) |
| UI-29 | 29 | Admin Settings | Maintain admin account | A | A2 | Inspect read-only values; try invalid password then valid rotation; reload, change language | Authenticated identity unchanged, old session rejected, new one valid | Invalid password rejected. New password and replacement token worked after refresh; old credentials failed. BM restored and EN selectable. | PASS | [2026-12-29 UI-29](functional-testing-report.md#ui-29) |
| UI-30 | 30 | Edit Student | Validate student edits | A | disposable S | Try malformed fields, cancel, then change name; attempt email update with and without admin proof | Only authorized validated fields persist | Invalid edit cancelled. Missing or wrong proof returned 409 without changed email. Valid administrator proof saved name and email, confirmed after reload; former bearer rejected. | PASS | [2026-12-29 UI-30](functional-testing-report.md#ui-30) |
| UI-31 | 31 | Add/Edit Subject Package | Maintain subject membership | A | M packages | Add unique package; add duplicate then remove subject; edit and save | Unique supported subjects; invalid inputs rejected | Empty creation 422. Created inactive package with existing subject list. Name edit persisted without reactivation; removed fixture. | PASS | [2026-12-29 UI-31](functional-testing-report.md#ui-31) |
| UI-32 | 32 | Add/Edit Education Pathway | Maintain route identity | A | M pathways | Create disposable route with required fields; edit description; try protected code change | Only allowed edits persist | Empty input 422; synthetic route created, code replacement rejected, allowed edit persisted without reactivation. | PASS | [2026-12-29 UI-32](functional-testing-report.md#ui-32) |
| UI-33 | 33 | Programme information | Maintain programme identity | A | M/C | Validate relationships, edit synthetic record, compare campus rows; inspect sourced workflow | No cross-campus overwrite, internal code and links preserved | Edited disposable linked programme without affecting active status. Catalogue preview accepted 100 test career entries, 101 rejected; student denied. | PASS | [2026-12-29 UI-33](functional-testing-report.md#ui-33) |
| UI-34 | 34 | Programme admission requirements | Maintain requirement routes | A | M/C evidence | Follow offering link; filter, view, validate nested alternatives, edit and confirm deletion only in disposable copy | Route, provenance, verification and AND/OR semantics preserved; invalid or linked changes rejected | LG120 offering 1707 STPM retained in manager. Copied rule duplicate 409, 101 groups rejected with 422 and student 403. | PASS | [2026-12-29 UI-34](functional-testing-report.md#ui-34) |
| UI-35 | 35 | University information | Check supported provider fields | A | M university | Try missing fields and occupied code; edit disposable copy and return | No fifth scoped university; saved legal changes only | University editor opened. Empty or malformed website submission rejected, occupied code 409. Valid copied-provider edit evidence retained. | PASS | [2026-12-29 UI-35](functional-testing-report.md#ui-35) |
| UI-36 | 36 | General university requirements | Keep general rules separate | A | M university | Read list, cancel then save changes to copied text; follow manager link | Correct university context; no general rule misclassified as programme-specific | General panel opened separately and linked to manager. Retained copied-row results cover save and cancellation. | PASS | [2026-12-29 UI-36](functional-testing-report.md#ui-36) |
| DT-01 | 4; V2 | Classification | Check independent tier oracle | S | H/C reviewed profile | Map central/support codes; calculate means manually; compare recorded label and model version | Strong when central ≥7 and support absent or ≥5; priority if central <5 or present support <3; else developing. Investigate deviations, never train to fit | 17 vectors × 62 sites matched independently calculated tiers, including central and support boundaries. | PASS | [2026-12-29 DT-01](decision-tree-testing-report.md#dt-01) |
| DT-02 | 4,7; scope | Five fields | Verify interest coverage | S | Q/C | Run custom and assessment for each Q field; compare eligible reference set and trace | Correct field in each mode; only reviewed references; no assumed fixed count | All five fields resolved through both modes with identical ordered references per field and v2 trace. | PASS | [2026-12-29 DT-02](decision-tree-testing-report.md#dt-02) |
| DT-03 | 4; V2 | Grade sensitivity | Isolate mathematics effect | S | H/C | Hold mode and catalogue fixed; compare AACCB then EACCB and revert | Mapped CS110 mathematics tier changes where supported; no blanket rejection; restored inputs reproduce original | CS110 strong → priority → strong; restored order and unchanged tiers for History-only edit. | PASS | [2026-12-29 DT-03](decision-tree-testing-report.md#dt-03) |
| DT-04 | 4; V2 | Subject specificity | Distinguish mappings | S | H/C | Compare AECCB and EACCB with same field and comparable mapped candidates | EE112 follows Science, CS110 Mathematics, EM110 uses both where mapped; unsupported mappings abstain | Opposite Mathematics/Science inputs switched CS110 and EE112 in opposite directions; EM110 developing for both. | PASS | [2026-12-29 DT-04](decision-tree-testing-report.md#dt-04) |
| DT-05 | 4; V2 | Missing grades | Verify abstention | S | H | Repeat with incomplete then empty grades; inspect trace | No inferred missing grades; affected mapping abstains; empty reference-only with no invocation | Empty: reference only. Partial: only complete profiles predicted. Invalid grade rejected. | PASS | [2026-12-29 DT-05](decision-tree-testing-report.md#dt-05) |
| DT-06 | 4; scope | Unsupported input | Reject unsupported field | S | Q | Supply unlisted field to current exploration schema; compare saved rows | Validation rejection, no generated save or silent substitution | Unsupported HEALTH rejected with 422, no snapshot or saved row. | PASS | [2026-12-29 DT-06](decision-tree-testing-report.md#dt-06) |
| DT-07 | 4,14; V2 | Evidence integrity | Check eligibility boundary | S | C | Join displayed items to frozen source and offering IDs; inject mismatched fingerprint only in in-memory fixture | No unverified predictions or campus transfer; tiers are not eligibility or probability | 62 exact predicted sites. Stale campus abstained. Source and qualification joins matched; no current eligibility. | PASS | [2026-12-29 DT-07](decision-tree-testing-report.md#dt-07) |
| DT-08 | 4,9,13; V2 | Consistency | Check repeatability and isolation | S | R | Generate identical requests twice, compare ordered IDs and labels excluding times, switch comparison and read earlier save | Deterministic results with fixed bundle; saved payload unchanged | Repeated snapshots equal, two saves one ID. Compare changed; original save intact after grade edit. | PASS | [2026-12-29 DT-08](decision-tree-testing-report.md#dt-08) |
| INT-01 | 6,18; A6 | Atomic snapshot | Exercise rollback and concurrency | S | H | Force failed snapshot insert in disposable harness; race two valid saves on independent connections | Failed change leaves neither write; successful states coherent; no duplicate consecutive snapshots | Forced insert failure rolled back both writes; concurrent updates preserved both grades and repeating the final state added no history. | PASS | [2026-12-29 INT-01](integration-testing-report.md#int-01) |
| INT-02 | 11,20,21; A.2 concurrent refresh | Scheduler | Confirm idempotent delivery | S | N | Close clients before due time, run worker, open two tabs and refresh concurrently; snooze and redeliver | One current notification per task; no lost state; record unexpected conflicts separately | Two concurrent workers delivered once per due time; two tabs agreed on delivery, read and redelivery. Snooze suppressed the first event. Completion moved the event to history. | PASS | [2026-12-29 INT-02](integration-testing-report.md#int-02) |
| INT-03 | 9,10,23; A2 | Ownership | Verify API and persistence boundaries | S | peer; R | Try peer IDs for snapshots, favourites and saved reports; restart isolated API and reread owner data | No cross-owner data; committed records survive restart | Peer access denied or owner-scoped no-op. Owner snapshots, bookmarks, roadmap, report definition, session version and revocation survived API restart. | PASS | [2026-12-29 INT-03](integration-testing-report.md#int-03) |
| E2E-01 | 2–10,16,18 | Student journey | Connect modules end to end | Guest | C | Register, sign in, save grades, submit Q, save and favourite roadmap, reload and export | Single identity throughout; stored references and downloaded contents match | C.5 FAIL: C5-01 interrupted the session. C.5.1 PASS: 3/3 concurrent saves, unchanged session, history retrieval and recovery verified; unaffected evidence retained. | PASS | [Original](system-testing-report.md#e2e-01) · [Retest](defect-C5-01-resolution.md) |
| E2E-02 | 22–28,33–36 | Administrator journey | Check management propagation | A | M/P | Edit disposable programme through authorised route; inspect corresponding offering, report and student scope | Only permitted records change; no unapproved offering becomes public | Programme edit persisted without public offering; pathway visibility and report exports verified. | PASS | [E2E-02](system-testing-report.md#e2e-02) |
| SEC-01 | 1,5,12,29; A1/A2/A5 | Auth integration | Combine rate and revocation controls | S/S2 and A | Role fixture | Review B.5; check cooldown, rotate credentials, revert email, cycle account status and compare two devices after logout/restart | 429 recovery works; revoked or stale sessions never regain access; independent session survives ordinary logout | 2026-12-30: cooldown recovery, credential/status rotation and restart isolation verified | PASS | [SEC-01](security-testing-report.md) |
| SEC-02 | 5,23,28; A3/A4/A6 | Privacy boundary | Review deployment-dependent risks | Isolated staging | synthetic media | Inspect actual proxy HTTPS, origin allowlist, private headers, upload rejection and export field allowlists | No raw photo URLs or secrets; fail closed. Block if approved staging target unavailable | 2026-12-30 BLOCKED: local checks only. 2026-12-31: restricted Railway HTTPS, synthetic media and export checks passed. | PASS | [SEC-02](security-testing-report.md#f7--sec-02-staging-retest) |
| REG-01 | 1–36; audit | Release regression | Detect regressions beyond workflow cases | Qualified pinned runner | Role fixture | Run approved suites in isolation; compare failures and skips with baseline and integrity receipts | No unexplained failure, hidden skips, accidental writes or evidence drift | C.6 FAIL: Edge 10/12 after targeted reruns: template PUT 422 (C6-01), cross-tab timing unresolved (C6-02). User fingerprint drift after pause; C5-01 checks passed. C.6.1: 11/12 full run, 12/12 after affected retests; original drift explained, 26/26 unchanged during retest. | PASS | [C.6](regression-testing-report.md) · [C.6.1](regression-defect-resolution.md) |
| UAT-01 | 1–21; audit | Student acceptance | Simulate the student journey | Isolated browser | S | Save and revisit a roadmap; inspect requirements and sources | Distinguish guidance from official admission using displayed evidence | 14/14 simulated tasks; no human comprehension claim | PASS (simulated) | [D.1](uat-testing-report.md#uat-01) |
| UAT-02 | 22–36; audit | Admin acceptance | Simulate safe administration | Isolated browser | A/M | Filter roster, attempt protected deletion and interpret report scope | Guard preserves history and report matches synthetic roster | 10/10 simulated tasks; no administrator sign-off claimed | PASS (simulated) | [D.1](uat-testing-report.md#uat-02) |

## UI checkpoints by case

Derived from the applicable A.2 controls. Check current security contracts even where historical messaging differs. For the notification concurrency check use independent database connections; a shared rollback connection is not equivalent.

| Parent | Control / action | Expected checkpoint |
|---|---|---|
| UI-01 | Empty submit | Reject missing credentials |
| UI-01 | Show password | Reveal password |
| UI-01 | Forgot password | Explain recovery |
| UI-01 | Registration link | Open registration |
| UI-01 | Login / redirect | Match authenticated role |
| UI-01 | Remember Me | Keep browser login on refresh |
| UI-01 | Invalid password feedback | Show rejection |
| UI-02 | Back to login | Return to login |
| UI-02 | Name, email, password and confirmation | Reject mismatch |
| UI-02 | Terms checkbox and Register | Create student after acceptance |
| UI-02 | Terms and privacy notice buttons | Show notices |
| UI-02 | Password eyes / duplicate email | Toggle both; identical public 202 for new and duplicate, only one account |
| UI-03 | Sidebar destinations | Navigate to all ten student routes |
| UI-03 | Account menu / logout | Return to login |
| UI-03 | Account shortcuts | Open profile and settings |
| UI-03 | Desktop rail | Collapse and reopen |
| UI-03 | Dashboard links: explore, academics, assessment and reminders | Reach each target |
| UI-03 | Progress and next-step links | Use correct action per state |
| UI-03 | Activity expand / collapse | Show older activity |
| UI-03 | Existing interest shortcut | Open matching attempt |
| UI-03 | Skip link / mobile overlay | Focus main or close drawer |
| UI-04 | Assessment generation | Use saved results and assessment |
| UI-04 | Journey and Why bar | Show full plan |
| UI-04 | Form 4/5 details and Escape | Open and close package |
| UI-04 | Save to Favorites dialog | Persist selected target |
| UI-04 | Download PDF | Export saved plan |
| UI-04 | Compare and return | Keep saved selection |
| UI-04 | Change Interest and Explore | Switch field |
| UI-04 | Standalone save / saved link | Persist or reopen directly |
| UI-04 | Custom generation, alternatives, Next Options, course details | Open correct contextual choices |
| UI-04 | Missing prerequisites / retry | Provide recovery |
| UI-05 | Edit and cancel | Discard draft |
| UI-05 | Email validation | Reject malformed input |
| UI-05 | Name and phone save | Keep changes |
| UI-05 | Photo validation and upload | Reject text and store image |
| UI-05 | Avatar reload | Restore saved photo |
| UI-05 | Other personal fields | Validate and persist individually |
| UI-05 | BM / EN | Switch labels |
| UI-06 | Add subject / select grade / submit | Create current result |
| UI-06 | Edit and reset | Discard draft |
| UI-06 | Save grades | Update current state |
| UI-06 | Delete cancel / confirm | Keep then remove |
| UI-06 | Results and History tabs | Change view only |
| UI-06 | Custom subject / duplicate validation | Accept only valid additions |
| UI-06 | Standing / next-step link | Reflect grade and open roadmap |
| UI-07 | Start and answer | Record selected choices |
| UI-07 | Next, Previous and resume | Restore draft |
| UI-07 | Review and submit | Finish questionnaire |
| UI-07 | Language | Translate question controls |
| UI-07 | Unanswered question / review edit | Reject incomplete submission and revise |
| UI-08 | University switcher / overview | Display selected provider |
| UI-08 | Heart | Update favorite |
| UI-08 | Official websites | Reach university |
| UI-08 | Programmes tab | Open courses |
| UI-09 | Empty history | Explain no saved plans |
| UI-09 | Select record | Bind detail to saved ID |
| UI-09 | Search | Filter by interest |
| UI-09 | Sort ascending | Oldest first |
| UI-09 | BM download | Export selected report |
| UI-09 | View Roadmap | Open saved plan |
| UI-10 | Category tabs | Separate three types |
| UI-10 | Search / clear | Hide nonmatches and restore |
| UI-10 | Name sort and clear search | Restore and alphabetize |
| UI-10 | View Details links | Open saved item |
| UI-10 | Star toggles | Unsave then save |
| UI-10 | Remove and refresh | Persist removal |
| UI-10 | Ownership and duplicate checks | Reject invalid targets and isolate users |
| UI-11 | Agenda search | Filter tasks, including no matches |
| UI-11 | Completed filter / status reset | Show finished tasks then return |
| UI-11 | Sort by name | Order titles |
| UI-11 | Template and complete | Populate and complete task |
| UI-11 | Edit schedule | Update due state |
| UI-11 | Snooze | Defer due task |
| UI-11 | Disable / enable | Switch state |
| UI-11 | Delete and confirm | Remove task |
| UI-11 | Reload and timed redelivery | Retain changes and notify again |
| UI-12 | Password eye | Show current password |
| UI-12 | Mismatch / incorrect old password | Block update |
| UI-12 | Update password | Authenticate with replacement |
| UI-12 | Language and header switch | Persist preference |
| UI-12 | Reminder switch | Pause and resume delivery |
| UI-12 | Popup switch | Suppress only toasts |
| UI-13 | Compare tab | Load comparison |
| UI-13 | Two selectors and Compare | Update both columns |
| UI-13 | Pathway heart | Store association |
| UI-13 | Return to roadmap | Preserve saved selection |
| UI-13 | Assessment shortcut / retry | Open assessment or reload |
| UI-14 | Offering detail | Preserve selected campus |
| UI-14 | STPM tab | Show matching evidence |
| UI-14 | Matriculation tab | Filter by route |
| UI-14 | Foundation tab | Filter by route |
| UI-14 | Diploma tab | Filter by route |
| UI-14 | Back | Return to grid |
| UI-14 | Bookmark | Reflect current offering |
| UI-14 | Source, application and expandable evidence | Reach correct documents |
| UI-15 | Provider switch | Change university scope |
| UI-15 | Programme search and clear | Filter names |
| UI-15 | Field and level filters | Restrict results |
| UI-15 | Next page | Advance grid |
| UI-15 | Details action | Open correct record |
| UI-15 | Heart | Synchronize with details |
| UI-16 | Scores and language | Show submitted result |
| UI-16 | History navigation | Open attempt list |
| UI-16 | Retake | Restart |
| UI-16 | View roadmap | Enter planning |
| UI-16 | Custom and alternate mode links | Use correct planning mode |
| UI-17 | Select attempt | Use historical scores |
| UI-17 | Tie display | Preserve equal leaders |
| UI-17 | Oldest sort | Update selected item |
| UI-17 | Interest search | Narrow records |
| UI-17 | No matches / latest shortcut | Restore list |
| UI-18 | No snapshots | Truthful empty state |
| UI-18 | Select snapshots | Show immutable grades |
| UI-18 | Empty version | Represent final deletion |
| UI-18 | Load more | Fetch next cursor |
| UI-18 | Load failure and retry | Recover without writing |
| UI-19 | Title, description and category | Populate custom task |
| UI-19 | Date, time and Save | Schedule in local time |
| UI-19 | Cancel | Dismiss dialog |
| UI-19 | Invalid time / server error | Keep draft and explain |
| UI-20 | Bell and Escape | Open without redirect and close |
| UI-20 | Bell mark read | Keep actionable row |
| UI-20 | Bell delete | Dismiss notification |
| UI-20 | View all | Reach inbox |
| UI-20 | Select and mark read | Show status |
| UI-20 | Mark all | Clear unread |
| UI-20 | Open reminder | Select linked task |
| UI-20 | Toast preference | Deliver new alert |
| UI-20 | Toast close / follow / cross-tab dedup | Dismiss independently or navigate |
| UI-20 | Inbox filters / detail delete / bell open and read all | Act on correct subset |
| UI-20 | Concurrent unread refresh | Return current unread count |
| UI-21 | Next page | Display remaining records |
| UI-21 | Search and linked task | Find and open completed item |
| UI-21 | Date and category filters | Restrict events |
| UI-21 | Oldest first | Reverse timeline |
| UI-21 | Previous page / record dismissal | Return or dismiss where offered |
| UI-22 | Role gate | Admin only |
| UI-22 | Overview, bars and recent activity | Reflect database |
| UI-22 | More analytics | Reveal expanded chart |
| UI-22 | Four shortcuts | Navigate to management |
| UI-22 | Mobile drawer / Escape | Open then close |
| UI-22 | BM / EN | Translate dashboard |
| UI-22 | Admin account menu, logout, rail, chart tooltips | Expose account and chart details |
| UI-23 | Search / page | Filter synthetic accounts |
| UI-23 | Assessment filter | Separate completion states |
| UI-23 | Sort name | Reorder roster |
| UI-23 | Add student | Save user |
| UI-23 | View and Escape | Inspect record |
| UI-23 | Delete cancel / confirm | Keep then remove empty account |
| UI-23 | Snapshot guard | Reject linked deletion |
| UI-24 | Package search and pagination | Find exact package |
| UI-24 | Field and status | Narrow packages |
| UI-24 | Sort | Order by name |
| UI-24 | View / cancel | Read saved subjects |
| UI-24 | Delete / cancel | Keep or remove synthetic row |
| UI-24 | Protection fixture | Block referenced packages |
| UI-25 | Search / page | Locate route by code |
| UI-25 | Type and status filters | Narrow routes |
| UI-25 | Sort | Order by name |
| UI-25 | View / close | Inspect saved data |
| UI-25 | Cancel and confirm delete | Remove only disposable row |
| UI-25 | Linked deletion | Reject referenced route |
| UI-26 | Search and pagination | Find programme |
| UI-26 | University filter | Limit provider |
| UI-26 | Level, page size and recent sort | Reshape results |
| UI-26 | View and campus selection | Preserve offering identity |
| UI-26 | Delete cancel / confirm | Remove test programme only |
| UI-26 | Linked deletion | Protect offering and history |
| UI-26 | Other status / field filters | Combine filters |
| UI-27 | List and location search | Show four providers |
| UI-27 | Status, count sort and page size | Filter and order rows |
| UI-27 | View / edit / back | Open identity panel |
| UI-27 | Delete / Escape | Cancel without writing |
| UI-27 | Referenced university delete | Reject linked removal |
| UI-28 | Report access | Require admin |
| UI-28 | Date validation and reset | Block inverted interval |
| UI-28 | Generate empty range | Show zero |
| UI-28 | Type and university | Scope totals |
| UI-28 | Preview and Back | Return to same result |
| UI-28 | PDF | Download preview |
| UI-28 | CSV | Download tabular output |
| UI-28 | Saved report View / PDF | Reopen from list |
| UI-28 | Delete record | Remove report only |
| UI-28 | BM / EN | Change result language |
| UI-28 | Other report types, status, description, pagination and expired preview | Respect all filters and expiry |
| UI-29 | Sidebar / identity | Show signed-in admin |
| UI-29 | Password eye | Reveal and hide |
| UI-29 | Mismatch / length / incorrect current | Reject invalid change |
| UI-29 | Change and reload | Replace credentials |
| UI-29 | Language | Persist locally |
| UI-29 | Student navigation guard | Deny settings |
| UI-30 | Edit name and save | Retain changed name |
| UI-30 | Other fields, invalid values and cancel | Preserve valid record |
| UI-31 | Add and validate | Require subject |
| UI-31 | Edit / add subject | Retain name and subject |
| UI-31 | Remove subject / duplicate subject | Maintain unique list |
| UI-32 | Add / validation | Require name |
| UI-32 | Edit and save | Keep details |
| UI-33 | Add / required fields | Require valid identity |
| UI-33 | University, pathway and status | Accept existing links |
| UI-33 | Edit / save / back | Persist changed name |
| UI-33 | Open sourced editor | Use catalogue workflow |
| UI-33 | Sourced edits, approval, imports and visibility changes | Keep official data intact |
| UI-34 | Programme tab, campus and STPM | Keep offering and route |
| UI-34 | Manager search, university and qualification | Find requirement set |
| UI-34 | Sort and pagination | Change result order or page |
| UI-34 | View / close | Inspect evidence |
| UI-34 | Add / nested conditions | Persist rules |
| UI-34 | Edit | Update test rule |
| UI-34 | Validation and authorization | Reject bad source, grade and duplicates |
| UI-34 | Delete cancel / confirm | Remove only test evidence |
| UI-34 | Bulk import, approval, exception combinations | Protect reviewed content |
| UI-35 | Add / back | Show supported codes |
| UI-35 | University API validation | Reject bad website and student writes |
| UI-35 | Edit and save in browser | Persist provider details |
| UI-36 | General tab and manager link | Scope by university |
| UI-36 | General list API | Validate, save, clear |
| UI-36 | UI add, change, remove, confirm and save | Maintain text rows |
