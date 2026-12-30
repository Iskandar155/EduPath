# C.7 — Formal security verification

30 December 2026 MYT · main · 877197be189928c15c90f5dc63b06227511cb331. [Plan](test-plan.md) references are provisional, not numbered SRS requirements. No deployment. **1 PASS, 0 FAIL, 1 BLOCKED**. Both cases attempted; conclusive coverage 1/2, pass rate 1/1. No new application security defect confirmed in this sample.

## SEC-01 — Auth integration · PASS

References **1,5,12,29; A1/A2/A5**. Combine rate and revocation controls. Preconditions: qualified S/S2 and A synthetic role fixtures, two independent logins, loopback API processes using the same isolated MySQL database and ephemeral signing key. Expected: **429 recovery works; revoked or stale sessions never regain access; independent session survives ordinary logout**.

| Step/control | Fresh outcome | Retained basis |
|---|---|---|
| Register, check storage and log in | Registration 202; stored bcrypt round count 12 and comparison passed; wrong passwords 401 twice, normalized account then 429. Waited Retry-After and obtained independent logins. Test-only two-attempt/two-second limits. | B.2 default limits and B.5 proxy and cooldown checks; no production threshold change. |
| Reject invalid credentials/tokens; distinguish outages | Auth tests passed legacy, expired, stale and deactivated cases. Injected uncertain identity and database failures including P1017/P2023/P2024/P2028 denied access with sanitized 503, not a false 401. Recovery accepted the original valid session. | B.5 isolated stale credential tag despite current version; C.5.1 BM/EN retry, C.6.1 save 201 with concurrent unread 200. Driver-level cause remains uncertain. |
| Rotate credentials, reset, reverse email and cycle status | Wrong proof rejected; valid password change replaced session. Administrator reset, A→B→A email reversal and inactive→active cycle kept earlier tokens invalid. Profile proof, conflict and privacy tests passed. | B.4.2 transactional version changes; B.5 combined MySQL rotations; binding covers ID, email and salted password. |
| Log out one device, restart API, then sign out all | First token 401 after process restart, independent token 200. Logout-all 200, both 401, unrelated admin 200. Node idempotency and digest checks passed. | B.4.3 concurrent/repeated logout and Remember Me on/off across reload; storage selection does not extend eight-hour expiry. |

## SEC-02 — Privacy boundary · BLOCKED

References **5,23,28; A3/A4/A6**. Review deployment-dependent risks. Preconditions: isolated staging, synthetic media. Expected: **No raw photo URLs or secrets; fail closed. Block if approved staging target unavailable.** No approved staging origin, proxy or release artifact was supplied or identified. Local safeguards below passed; they cannot satisfy the required actual proxy inspection.

| Check | Observed result and evidence |
|---|---|
| Roles and ownership | Fresh student → admin dashboard 403. Template created by owner; anonymous PUT 401, peer 404, admin on student endpoint 403, templateKey reassignment and injected owner 422. Row unchanged after every rejection. Owner update 204 retained provenance. C.6.1 also exercised foreign notification and read-state operations. |
| Historical data | Retained [INT-01/03](integration-testing-report.md): peer academic/assessment and saved recommendation/PDF requests 404. Admin deletion 409 after last subject removal, four snapshots retained. No relevant route changes. |
| Photos and input | Fresh legacy compatibility, private owner/admin reads, no public static access, detachment, malformed multipart, traversal, type/size, identifier and collection checks passed. B.5 verified anonymous 401, peer 404 and revoked 401. Unexpected errors and invalid fields did not echo private input. |
| Reports | Fresh selected report tests: private user fields excluded from query, CSV flattened and formula-safe. C.3 and C.6 retained for export authorization and downloads. |
| Production boundaries | Fresh startup rejection, simulated trusted/untrusted forwarding, TLS, CORS/preflight, cache and error checks passed. Reviewed explicit canonical origins, exact trusted proxy IP, HTTPS rejection, one-year HSTS, CSP, DENY, nosniff, no-referrer and private no-store in server/productionSecurity.js. Production validates environment, database URL and canonical high-diversity base64url signing material. Not proof of secret generation quality or actual edge behaviour. |
| Staging gate | **BLOCKED**. On a separately approved isolated HTTPS target inspect certificate and actual proxy forwarding, direct backend isolation, allowed/disallowed origins, HSTS/CSP, private caches and static upload aliases. Repeat synthetic photo and export checks through that edge. Record evidence against the exact artifact before reconsidering SEC-02. |

## Evidence and scope

- Fresh: node --test --test-concurrency=2 for authSecurity, profileSecurity, productionSecurity and reminders under tests/node (19/19, zero skipped; securityC7.log). Two named reports.test.js checks (2/2 selected; exportC7.log). Private c7check.mjs and c7api.mjs exercised real Express, registration, reminder and session requests across child process replacement. No raw credentials or photos in this report.
- Retained: [B.1–B.4.3](../security-assessment/README.md), [B.5 traceability](../security-assessment/final-verification.md), [C5-01](defect-C5-01-resolution.md), [C.6](regression-testing-report.md) and [C.6.1](regression-defect-resolution.md). Since B.5 only server/index.js, server/reminders.js, server/systemReminders.js and src/Reminders.jsx changed in the application paths reviewed. Fresh checks target those boundaries. Earlier browser storage, protected history and packaging evidence is not a new browser or deployment certification.
- Private tmp/c6 labC7 receipt: confirmed distinct loopback schema via SELECT DATABASE(), 11 matched reference sets, 29 matching foreign keys and zero initial personal rows. Temporary accounts removed by synthetic email and their related rows cleaned up. No personal rows left; references and all 26 development table counts/hashes unchanged (15,857 rows including receipts; SHA-256 b7bb0c28a352fd82ef7381227d04adef5af508518293da4c056529b598ac5430). Nine migration checksums matched in each database.

## Dependency exposure and release constraints

Fresh results on the checkpoint lockfile (30 December MYT). Both commands exited 1. Counts are affected package entries, not proof of exploitability; the trees overlap.

| Command | Critical | High | Moderate | Total | Compared with B.5 |
|---|---:|---:|---:|---:|---|
| npm audit --json | 0 | 12 | 1 | 13 | unchanged |
| npm audit --omit=dev --json | 0 | 4 | 0 | 4 | unchanged |

Same [B.5 advisory IDs and package paths](../security-assessment/final-verification.md): 12 distinct advisories across five packages, eight additional propagated entries. Offline Cheerio pulls css-what 6.2.2, domutils 3.2.2 and parse5 7.3.0 (development only; bound and isolate external HTML processing). The production-filtered graph includes deepmerge-ts 7.1.5 (GHSA-ggr8-5vv4-36mx) and effect 3.21.0 (GHSA-7589-6fvf-x4pw) through Prisma tooling, propagating to @prisma/config and prisma. Use only trusted builder inputs. No direct sharp finding reported. Neither audit proves reachability from the running API.

B.5 Windows x64 dependency package (169 packages) excluded those standalone modules, Cheerio, Prisma CLI and configuration; Prisma Client 6.19.3 queried MySQL and sharp 0.35.6 processed WebP. This is isolation, **not patching**. Check the real target manifest, bundles, native modules, API assets, PDF, ML and evidence paths. Do not deploy the workspace or assume omit-dev provides this isolation.

| Open risk | Decision needed before release |
|---|---|
| Script-readable bearer tokens; offline logout cannot confirm revocation | XSS could expose tokens and local removal alone cannot revoke copies. Review storage/CSRF trade-offs and retry online or use logout-all. |
| In-memory throttling resets on restart | Single process only; no cross-instance protection. Review distributed limits before scaling. |
| Email changes; detached media | Password proof is not mailbox verification. Retain detached files privately; proposed 30-day policy is not an authorized purge. Review retention, recovery and ownership controls. |
| Database availability | C5-01 denial and recovery verified, not elimination of the underlying Prisma connection fault. Monitor sanitized failure and recovery events. |
| Dependencies and edge | Reassess outstanding advisories, verify the actual packaged runtime and complete SEC-02 including real HTTPS/proxy testing. |

No residual risk accepted on the owner's behalf. Public production **HOLD**; no Stage D or E activity.
