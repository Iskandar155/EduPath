# C5-01 — session loss during Roadmap save

**High severity · resolved in focused retest · E2E-01 PASS · 2026-12-29 UTC.** Original C.5 FAIL preserved in [system report](system-testing-report.md) and local checkpoint b0c69715d4650b54e2f09b83d926d8b3f2d64e94. Original tmp/c5 evidence untouched. Provisional inventory references 2–10,16,18. Production HOLD.

## Reproduction and diagnosis

Expected: one signed-in Student throughout a committed save, bell refresh, history and subsequent navigation. Original: save 201, unread 500 then 401 and involuntary login redirect. The token later worked without repair. Original console included P2028, P2023 and P1017.

Fresh pre-fix reproduction: **1/1 failed**. Playwright/Edge, same built UI and real Express routes, isolated MySQL 8.4.3. Prepared five synthetic results (MATH/SCI/BI/BM/HIST A/A/C/C/B) and a completed Computing assessment. Sign in, update Mathematics to D, generate from assessment, Save Roadmap and click bell about 450 ms later. No injected outage in this run.

1. The Student lookup returned ACTIVE before the bell sync. withCourseSave holds the User lock while revalidating the snapshot and saving under Serializable. The unread route started system sync with a blocking FOR UPDATE on the same row. The save took 6,996 ms, longer than the default five-second interactive transaction budget for sync.
2. Prisma logged a 1,443 ms rollback, P2028 and unread HTTP 500 after 6,484 ms, immediately around the successful 201. The post-save unread refresh then received a **null** identity lookup for the same existing account. The middleware's combined missing/inactive branch returned 401 in 16 ms. src/api.js treated it as session expiry and the browser reached /login. Two subsequent /auth/me requests logged P2023 and HTTP 500; another null produced 401.
3. This separates the expired **database transaction** from the false **authentication decision**. No credential or revocation change was requested. P2023 indicates inconsistent column data; P1017 indicates a closed connection and was observed originally, not reproduced in this instrumented attempt. The precise driver/pool state after rollback is unproven. No packet-level attribution or assertion of actual stored corruption. The harness used real independent requests, no wrapping rollback transaction or mocked responses, and reproduced without a background worker. Local pool, host timing and shared process may affect incidence; this is not a deployment test.

## Narrow correction

- server/systemReminders.js and server/index.js: only polling/list reconciliation skips locked owner rows. It reads committed inbox data rather than exhausting a transaction waiting for a save. Mutation-driven synchronization retains its lock; the post-save refresh and subsequent polling reconcile deferred work.
- server/reminders.js: due delivery also uses FOR UPDATE SKIP LOCKED. A busy owner leaves the item due and unclaimed. After acquisition, preferences are reread and the conditional claim and notification insert remain atomic. A busy account may see a delay until refresh or the next 30-second tick. Requires MySQL support for SKIP LOCKED.
- server/index.js: an empty signed-token lookup requires an independent count confirming absence before returning 401. A conflicting result gives sanitized 503, never access. P1017/P2023/P2024/P2028 also return sanitized 503 with code-only diagnostics. This is not a retry or a cure for persistent infrastructure or data errors. A confirmed missing/inactive account and invalid credentials still fail authentication. No timeout increase, frontend exception suppression, recommendation changes or schema changes.
- tests/node/authSecurity.test.js and tests/node/reminders.test.js: added controlled lookup/error/recovery and owner-lock/claim regression cases. Documentation: this file, test-plan.md and system-testing-report.md.

## Retest evidence

Private, ignored tmp/c51 logs and screenshots; no production data or credentials required in this report. Browser evidence browser.log and beforeD.png (original reproduction); fixed.log and after{D,B,C}.png / retrieved{D,B,C}.png (corrected). No simultaneous injected fault in the three save attempts.

| Mathematics | Bell during save | Save | Session, history reload and saved grade |
|---|---|---|---|
| D | 200 / 27 ms | 201 / 7,746 ms | PASS |
| B | 200 / 26 ms | 201 / 7,139 ms | PASS |
| C | 200 / 24 ms | 201 / 7,046 ms | PASS |

**3/3** fresh overlaps passed in one Student browser session. For each, the same browser token remained, /auth/me matched owner, page remained on roadmap, history was refreshed, View Roadmap opened the returned ID, PDF action rendered and stored snapshot matched owner and grade. Three records. Dashboard navigation succeeded. Registration, profile, initial assessment, comparison, favorite and actual PDF content checks retained from C.5, not rerun.

- Outage controls: injected P1017 on the authenticated bell lookup produced 503, English retry and 200 with unchanged identity (recovery.png). A forced null lookup for a known existing Student produced 503 and BM retry, then the original token worked (bm.log, bm.png). No invalid session was accepted.
- Logout returned the Student to login and the prior token received 401. The temporary runner then stopped on an undefined base URL variable. A separate run repeated logout, confirmed protected history redirected to login, and verified Administrator login/dashboard, identity 200 and Student profile 403 (delivery.log). E2E-02 otherwise retained.
- Real owner lock via withCourseSave, one due reminder, concurrent worker and two unread requests: deferred without a claim in 36 ms. After release two workers and two refreshes produced exactly one matching delivery, visible in the bell (delivered.png). No duplicate in this scenario.
- node --test tests/node/authSecurity.test.js tests/node/reminders.test.js: 11/11 passed, no skips, including both C5-01 tests. Verified expired, revoked, outdated-version, inactive and missing users denied. Build passed with existing large chunk warning. Git whitespace check passed.
- Development fingerprint before, after baseline reproduction and after final cleanup: e9e3fd233a7a88faf497eb4fc3f46bbe769c9b5a6296ff41da1dc0a08b4cfe90 (15,850 rows). Isolated database identity checked before app startup, 29 FK mappings matched; zero personal rows and no reference-table differences after cleanup. No test photographs. Laragon 8080 root and API health, Vite 5173 root and API 4000 health returned 200.

This bounded retest does not establish immunity to every database outage. Monitor repeat transaction errors and transient nulls; investigate any recurring P2023 separately. No C.6, UAT, deployment or push.
