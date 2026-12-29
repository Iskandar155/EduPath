# EduPath C.3 — Formal integration testing

**2026-12-29 UTC · Local main checkpoint `37fe1a81070a334825c8f721581bfd13d6dcf810` · Public deployment HOLD**

| Planned | Executed | PASS | FAIL | BLOCKED | Execution coverage | Pass rate |
|---:|---:|---:|---:|---:|---:|---:|
| 3 | 3 | 3 | 0 | 0 | 3/3 = 100% | 3/(3+0) = 100% |

Coverage counts conclusive cases over planned cases; pass rate counts passes over conclusive cases. No required checkpoint blocked or failed. All three decisions use **fresh** application, database and browser observations. C.2 supplied the isolated catalogue and harness patterns, not substitute pass results. The [plan](test-plan.md) and [interface inventory](../interface-implementation-inventory.md) supply provisional references; numbered use cases and authoritative SRS mapping remain pending. The remaining 15 formal cases were not executed.

## Isolation and evidence

Before execution, checked the loopback MySQL source and a distinct, previously qualified test schema against the C.2 receipt. Compared all 29 FK mappings, nine migration receipts by count and all 11 reference tables by content; all personal/test tables started empty. The isolated copy included four universities, 473 programmes, 1,043 offerings and 7,118 requirement rows. No progression relationships were invented. The development client was used only for reads and connection-local fingerprint setup. Every test server used a verified isolated Prisma client. The second pool checked DATABASE() against the first, and each child API process checked its database before listening. Local loopback ports, synthetic student, peer and administrator identities, real login middleware and the existing built SPA in Edge were used. No deployment or schema changes.

Evidence paths below are relative to local ignored `tmp/c3/`. Tables record sanitized HTTP observations (paths relative to /api), values compared and outcomes, not raw user responses. Logs and screenshots stay outside the public repository. Each row is a checkpoint, not another case. Execution date above applies to every case. Defect reference: none for all three.

### INT-01

**Atomic snapshot · 6,18; A6 · PASS.** Student S, isolated subject reference H (MATH), administrator, empty history. Components: Express academic mutation, Prisma MySQL transaction, history endpoint and student history screen. Inject failure only on the transactional snapshot create, then race valid updates through two API servers with separate connection pools.

Expected: Failed change leaves neither write; successful states coherent; no duplicate consecutive snapshots.

| Step | Actual result | Status |
|---|---|---|
| POST student/academic-results with snapshot failure | 500; independent database reads found 0 current rows and 0 snapshots. | PASS |
| Add A, repeat, submit invalid grade | 201, 409 and 422 respectively. Only A preceded the two edits. | PASS |
| Race grade PUTs and GET history | Both 200. Newest first: A-, B+, A. Current grade equalled newest. Either serialized order was permissible. | PASS |
| Repeat final state concurrently | Two 200s; complete history matched prior read, including IDs. History page loaded against this account. | PASS |
| Delete final subject then attempt administrator deletion | 200 and empty snapshot items; account removal 409, all four snapshots retained. | PASS |
| Delete separate empty account and attempt orphan insert | 204; FK rejection P2003. | PASS |

Evidence: `atomic.log`, `INT-01.png`. The injected 500 is the expected negative path, not an application incident.

### INT-02

**Scheduler · 11,20,21; A.2 concurrent refresh · PASS.** Student S and scheduled fixture N, persisted browser login. Components: reminder API, production processDue routine, MySQL notification records, two browser tabs and history. Closed the original page before delivery and used a controlled server clock. Invoked the worker routine directly; this tests due boundaries and contention, not the 30-second timer or 15 minutes of wall time.

Expected: One current notification per task; no lost state; record unexpected conflicts separately.

| Step | Actual result | Status |
|---|---|---|
| Submit scheduled task; process without open pages | POST 200. At due minus 1 ms: 0. At due plus 1 ms competing pools returned 1 and 0. Replay 0; exactly one notification row. | PASS |
| Open two tabs then refresh concurrently | Both rendered the task. GET student/reminders/unread returned 200 on both, with the target exactly once per response and counts 3/3 including system tasks. | PASS |
| Read and reload both | PATCH 204; task still present with counts 2/2. | PASS |
| Snooze for 15 minutes | PATCH 204; notification relation cleared and target absent from active API. New due time at least 15 minutes later. | PASS |
| Redeliver at new boundary | Again 0 before, 1+0 at delivery, 0 on replay. One new ID, concurrent tabs 3/3, no 409. | PASS |
| Complete | PATCH 204. Removed from active list, read timestamp present and title rendered in history. | PASS |

Evidence: `clock.log` (timestamps after clock activation are simulated), `INT-02.png`. The first harness used a single-page browser context which could not create two pages. Low-severity fixture issue: repeated with a fresh synthetic account and explicit shared context restored from in-memory browser state. No application changes or retries of failed API requests.

### INT-03

**Ownership · 9,10,23; A2 · PASS.** Independent synthetic owners and peers per subflow, administrator pair, real subject and catalogue references, submitted assessment and generated saved roadmap R. Components: browser settings, authentication, historical APIs, Prisma, roadmap generation, catalogue, favourites and report exports. Restart means terminating the isolated API child process and launching a fresh one with the same lab database and ephemeral signing configuration. No normal development service was restarted.

Expected: No cross-owner data; committed records survive restart.

| Step | Actual result | Status |
|---|---|---|
| Add five grades and submit 15 responses | History detail matched the submitted attempt analysis and every answer; peer requests for grade snapshot and assessment history both 404. | PASS |
| Generate from assessment | POST student/course-recommendations/generate 200. Selection matched COMPUTING; all five subject ID/grade pairs matched saved inputs. Model invocation recorded, basis DECISION_TREE, both ranking statuses EXPERIMENTAL_PREDICTIONS. | PASS |
| Save the returned format, request and revision twice | 201 then 200 with same ID. Full saved roadmap JSON matched generated output. Saved route and Compare opened with pathway selectors. | PASS |
| Change current grade, test peer, restart and reopen history | Peer record and PDF both 404. Owner reread identical grade snapshot, historical answers and original roadmap JSON; owner download returned PDF signature. | PASS |
| Administrator CRUD and student visibility | Student create 403. Disposable inactive pathway 201, absent to students; activation exposed the correct name, deactivation hid it. DELETE 204, still absent. | PASS |
| Resolve UiTM programme and offering | Detail matched MySQL provider and programme IDs. Four returned requirements matched offering records by ID, qualification route and source URL. | PASS |
| Save university, offering and pathway; repeat bookmark PUTs; peer attempts removal | Peer DELETEs were scoped no-ops. After restart owner had both distinct keys and the same university; peer lists empty. Favourites screen loaded. | PASS |
| Generate student summary and preview | 201/200. Preview total 9 matched independent synthetic student count at preview time. | PASS |
| Export with preview key | CSV 200 (3,306 bytes) included matching total; PDF 200 (94,547 bytes) had PDF signature. Another administrator using the same preview key and a student requesting exports each received 403 for both formats. | PASS |
| Change preview filters, restart and reopen | Changed language with same key 409. Old in-memory preview key 410 after restart; persisted report reopened with same total. Student preview 403. Owner removed test report 204. | PASS |
| Submit Settings in BM and EN | Observed PUT auth/password with only currentPassword, password and confirmPassword. Wrong current password 401 with localized error, session remained usable. Correct password 200 with localized success, replacement login state persisted on reload in each language. | PASS |
| Check session boundaries across processes | Version reached 2; three pre-change tokens rejected. POST auth/logout 204 produced one revocation. After restart revoked and old-version tokens returned 401; sibling session 200. | PASS |
| Reload with revoked and expired sessions | Browser returned to login and cleared session storage for both. Expiration used an isolated signed expired fixture, not an eight-hour wait. | PASS |

Evidence: `history.log`, `catalog.log`, `report.log`, `session.log`; `INT-03-history.png`, `INT-03-compare.png`, `INT-03-favorites.png`, `INT-03-settings-BM.png`, `INT-03-settings-EN.png`. Report definitions are administrator resources; preview keys are actor-bound. This does not claim administrator-private report definitions or byte-identical regenerated PDFs.

## Preservation and disposition

- Development database before and after: **26 tables, 15,850 rows**, including migration ledger; zero differing table counts or digests. Both aggregate SHA-256 values: `e9e3fd233a7a88faf497eb4fc3f46bbe769c9b5a6296ff41da1dc0a08b4cfe90`. Repeatable-read UTC row JSON hashes, sorted per table, combined with counts as in C.2. Measures row contents, not engine counters.
- Verified synthetic account domains before isolated cleanup. Zero remaining non-reference model rows, no differences in the 11 catalogue digests. No test photos created or left. Temporary API processes and browser contexts closed. Local Laragon root and API health on 8080, frontend 5173 and backend health 4000 returned HTTP 200.
- No confirmed integration defect, persistent environment blocker or obsolete application expectation. Keep the explicit multi-page browser context for future scheduler checks. No 409 was observed on concurrent unread reads; the report filter mismatch and protected deletions are intentional conflicts.
- This verifies representative transfers, not prediction correctness, exhaustive contention, deployed proxy behaviour or complete export layout. No classification evaluation, full regression or UAT. **Public deployment remains HOLD.** Await approval before C.4.
