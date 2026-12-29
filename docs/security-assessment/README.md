# EduPath security assessment — Stage B.2

**Production release: HOLD.** Local authentication changes only. The original B.1 findings below are historical, not a fresh assessment. The Stage A.2 interaction audit has not been rerun.

## B.2 — Authentication and session controls

A1: per-process rolling limits. Configure positive integer `AUTH_RATE_WINDOW_SECONDS` (default 900, maximum 86400) and optional per-action `AUTH_<ACTION>_ACCOUNT_LIMIT` and `AUTH_<ACTION>_IP_LIMIT` (1–10000). Restart the API to pick up changes.

| ACTION | Per identity | Per network | What counts |
| --- | ---: | ---: | --- |
| LOGIN | 10 | 150 | Failed or in-flight requests; successful sign-ins release their own reservation |
| REGISTER | 5 | 60 | Student signup attempts including duplicate addresses |
| PASSWORD | 5 | 100 | Authenticated changes, including wrong current password |
| RESET | 20 | 100 | Administrator student updates containing a password, keyed by acting admin; ordinary edits excluded |

Public endpoints use trimmed lower-case email like the existing schema. Authenticated endpoints use the database user ID. Identity keys are keyed digests, not plaintext identifiers. The higher network thresholds accommodate shared school connections. Requests reserve both slots before expensive authentication work. Limits apply after JSON parsing; malformed JSON/body size errors retain the parser's responses. No persistent account lock: 429 AUTH_RATE_LIMITED includes Retry-After and retryAfter in seconds. Rejections do not renew the window. Both buckets must have space; continued activity may delay access. Expired entries are pruned on access and periodically on traffic. The 30,000-bucket cap can temporarily reject new keys under pressure.

Use the socket address by default. Only configure `AUTH_TRUSTED_PROXIES` with comma-separated known proxy IPs or narrow CIDRs after verifying the proxy sanitizes forwarding headers and direct API access is restricted. IPv4-mapped addresses share IPv4 keys; IPv6 uses /64. A proxy without attribution pools clients. No shared store: restarts clear limits, replicas have independent limits. Verify the public boundary and add shared enforcement, upstream capacity controls and monitoring before scaling. This is not full denial-of-service protection.

A2: eight-hour HS256 sessions include a domain-separated keyed credential tag computed from the user ID and current salted bcrypt value. Middleware checks signature, active database user and binding on every authenticated request; database roles remain authoritative. No migration or backfill. Older unbound JWTs require one fresh sign-in. Self-change checks the current password and conditionally updates only the matching active credential to avoid overwriting a competing reset. Only the replacement token issued to the changer is stored in the current Remember Me storage type. Admin reset does not issue a student session. Rehashing even a previous password changes the salt. Requests already authorized before a change are not cancelled. Logout remains client-side; browser storage remains script-readable. Deactivation blocks access while inactive, not permanent revocation on later reactivation. Deploy client and API together.

A5 (partial): public registration now returns the same 202 message for a new or existing email, without account details or automatic login. The existing login form shows a localized prompt. This intentionally replaces 201 + session versus 409 duplicate feedback. Invalid input and prohibited role requests are still rejected. Unknown user, wrong password and inactive user return the same 401; unknown users also incur bcrypt work. This is response normalization, not a guarantee of identical timing or email ownership verification. Profile email changes, protected storage, server-side logout, other B.1 findings and deployment checks remain separate work.

### Focused evidence

- `node --test tests/node/authSecurity.test.js tests/node/validationMigration.test.js`: 7/7, no skips. Express with synthetic repositories, real bcrypt/JWT, parallel attempts, clock-controlled expiry, trusted and untrusted forwarding, both roles, legacy token rejection, deactivation, reset and password changes.
- Edge against the compiled app on loopback, isolated MySQL schema with empty table structures and synthetic records only: new/duplicate signup, 401 → 429, localized BM/EN feedback, real cooldown (two attempts / four seconds in this fixture), Student and Admin redirects, remembered vs tab storage, password changes, reload, old-token rejection and administrator reset. Initial cold Vite navigation timed out before submission; compiled verification used a separate process. No live deployment or public proxy verification.
- Production build passed with existing large-chunk warning. No broad regression run. Test signers below were adapted to the binding; old standalone scripts that mint bare JWTs are not supported authentication clients and must use synthetic login before reuse. No legacy-token bypass.
- Scope: `docs/security-assessment/README.md`, `scripts/test-integration.js`, `scripts/test-phase5c-api.mjs`, `scripts/test-phase5d-ui.mjs`, `server/authSecurity.js`, `server/index.js`, `src/App.jsx`, `src/AuthScreen.jsx`, `src/ManageStudents.jsx`, `src/StudentSettings.jsx`, `src/api.js`, `src/auth.jsx`, `tests/browser/authScreen.test.js`, `tests/browser/fiveFieldIntegration.test.js`, `tests/browser/roadmapPhase4.test.js`, `tests/browser/studentDashboard.test.js`, `tests/browser/systemReminders.test.js`, `tests/fixtures/courseRecommendation.js`, `tests/fixtures/session.js`, `tests/integration/fiveFieldLive.test.js`, `tests/integration/phase4f.test.js`, `tests/node/authSecurity.test.js`, `tests/node/courseRecommendation.test.js`, `tests/node/fiveFieldIntegration.test.js`, `tests/node/phase5e.test.js`, `tests/node/validationMigration.test.js`, `tests/node/workflowConsistency.test.js`.

## Original Stage B.1 assessment

**Production release: HOLD.** Assessment only, 2026-12-29 (local system date). Application baseline `2f1e7ca33160ce4b9c7ea1cc7cb9ce1457ba0ede`; [functionality audit](../functionality-audit/README.md) checkpoint `a75c9553025f016056f49c57518f96d7552e9626`, local main. Visual and interaction approval does not certify security.

## Decision and priority

1. **Before public traffic:** address or demonstrate equivalent controls for authentication abuse, session revocation, avatar privacy and production configuration (A1–A4). Verify at the final public boundary, not just Laragon.
2. **Before release approval:** close the deferred 5F.4 decision. Resolve affected dependency paths or demonstrate exclusion from the deployable runtime, contain offline exposure and obtain explicit risk acceptance with owner and review date. No automatic exception for tooling.
3. **Before final sign-off:** review A5–A6, rerun targeted checks on the release candidate, then complete the separately planned formal system testing. No system test, deployment, dependency edit or application fix performed here.

## Fresh dependency evidence

Node 24.18.0, npm 11.16.0. Inspected package.json, package-lock.json, installed manifests and npm ls --all --json (exit 0, no tree problems). Root direct specifications matched the lock, as did installed direct packages and all reported affected paths. Selected unaffected versions: Express 5.2.1, bcryptjs 3.0.3, jsonwebtoken 9.0.3, Multer 2.5.0, Zod 4.6.7, React Router DOM 7.18.5, Vite 6.4.6, @prisma/client 6.19.3. Not having an advisory is not a safety guarantee.

| Fresh npm audit | Critical | High | Moderate | Low / info | Affected entries | Exit |
|---|---:|---:|---:|---:|---:|---:|
| Full (--json) | 0 | 12 | 1 | 0 | 13 | 1 |
| --omit=dev --json | 0 | 12 | 1 | 0 | 13 | 1 |

Identical vulnerability maps, not 26 issues. Same totals as [5F.3](../phase5e/dependency-review.md), verified anew. **12 distinct advisories (5 high, 7 moderate) in 5 transitive packages; 8 other entries are inherited.** npm aggregates at package level using dependency relationships. No finding appeared exclusively in the full tree. Omit-dev inclusion is not proof of public request reachability. No public API exploit was established for these advisories.

### Advisory register

All five originating packages are transitive and included by both audits. The path key links each advisory to exposure, impact, action and checks below. Patch = first published stable version outside the reported affected range above the installed version, checked against official npm metadata, not a compatibility guarantee or an installation instruction.

| Path | Installed | Severity | Advisory | Issue | Affected | Patch | Major change? |
|---|---|---|---|---|---|---|---|
| C1 | css-what 6.2.2 | moderate | [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) | css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers) | `>=3.0.0 <8.1.0` | 8.1.0 | Yes |
| C1 | css-what 6.2.2 | moderate | [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) | css-what: Deeply nested selectors overflow the parser call stack | `>=2.0.0 <8.1.0` | 8.1.0 | Yes |
| C1 | css-what 6.2.2 | moderate | [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) | css-what: Serializing deeply nested selector ASTs exhausts the call stack | `>=3.0.0 <8.1.0` | 8.1.0 | Yes |
| T1 | deepmerge-ts 7.1.5 | high | [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) | DeepmergeTS has stack exhaustion when merging recursive object graphs | `<8.0.0` | 8.0.0 | Yes |
| C2 | domutils 3.2.2 | high | [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) | domutils: Many nodes from deeply nested or wide documents cause excessive CPU use in removeSubsets() | `>=1.3.0 <=4.0.2` | 4.1.0 | Yes |
| C2 | domutils 3.2.2 | moderate | [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w) | domutils: Deeply nested documents make find() and findAll() take quadratic time | `>=3.1.0 <=4.0.2` | 4.1.0 | Yes |
| C2 | domutils 3.2.2 | moderate | [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762) | domutils: Deeply nested documents overflow the call stack during text extraction | `>=1.1.0 <=4.0.2` | 4.1.0 | Yes |
| C2 | domutils 3.2.2 | moderate | [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj) | domutils: Deeply nested documents overflow the call stack in findOne(), existsOne() and getElementById() | `>=1.0.0 <=4.0.2` | 4.1.0 | Yes |
| C2 | domutils 3.2.2 | moderate | [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp) | domutils: Comparing the positions of deeply nested nodes takes quadratic time | `>=1.5.0 <=4.0.2` | 4.1.0 | Yes |
| C2 | domutils 3.2.2 | high | [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) | domutils: Nested feed items multiply media objects in getFeed() | `>=2.8.0 <=4.0.2` | 4.1.0 | Yes |
| T2 | effect 3.21.0 | high | [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) | Effect: ReDoS in Schema.TemplateLiteral compiled regex | `<=3.22.0` | 3.22.1 | No; pinned |
| C3 | parse5 7.3.0 | high | [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) | parse5: denial of service through incorrect low-surrogate pairing | `>=7.0.0 <8.1.1` | 8.1.1 | Yes |

### Inherited findings

Each row below is high in npm's package summary. These packages inherit the exposure and remediation of the named child paths above. There is no separate GHSA or independent patch threshold for these rows in this audit.

| Parent and installed version | Relationship | Via |
|---|---|---|
| @prisma/config 6.19.3 | Transitive | deepmerge-ts, effect |
| cheerio 1.1.2 | Direct production | cheerio-select, domutils, htmlparser2, parse5, parse5-htmlparser2-tree-adapter, parse5-parser-stream |
| cheerio-select 2.1.0 | Transitive | css-select, css-what, domutils |
| css-select 5.2.2 | Transitive | css-what, domutils |
| htmlparser2 10.1.0 | Transitive | domutils |
| parse5-htmlparser2-tree-adapter 7.1.0 | Transitive | parse5 |
| parse5-parser-stream 7.1.2 | Transitive | parse5 |
| prisma 6.19.3 | Direct dev; optional peer path via @prisma/client | @prisma/config |

### Applicability and proposed dependency plan

**Cheerio branch — P1 contain now, P2 replace after validation.** Direct production dependency but imported by 31 scripts, including scripts/collect-programmes.js and scripts/bulk-catalogue-discovery.js. No import of the flagged HTML tools located in server, shared or src. External HTML is untrusted even when retrieved from an official domain. Reviewed administrative JSON/CSV ingestion is not itself a Cheerio parse. Keep collectors in a separate restricted environment with input size, time and memory limits, reviewed sources and no automatic promotion of extracted data. Prove the runtime image excludes optional collection tools before changing classification. An omit-dev collector installation could otherwise break.

- **C1 css-what** via cheerio-select/css-select: selectors appear developer-controlled; no student-controlled selector or serialized CSS sink identified. Injection, parsing and serialization advisories are conditional. Major parser changes can change matching. Check fixed selectors and escaping against archived samples.
- **C2 domutils** via Cheerio and adapters: remote trees can reach traversal and text extraction. CPU or stack exhaustion is plausible in offline tasks; feed processing specifically was not established. Compare extracted text, ordering and deduplication on bounded local fixtures; verify failed collection cannot publish partial changes.
- **C3 parse5** via Cheerio, stream and adapter: untrusted HTML decoding is relevant to collection. A parser change can affect encoding, tree shape and module compatibility. Verify Unicode, streams and known catalogue field outputs offline.
- [Cheerio 1.2.0 metadata](https://registry.npmjs.org/cheerio/1.2.0) still requests domutils ^3.2.2 and parse5 ^7.3.0, with cheerio-select ^2.1.0. Installed selector parents request css-what ^6.1.0. No verified compatible parent fix. Do not adopt npm's 0.22.0 downgrade or force incompatible child majors. Evaluate a maintained parent or isolate and replace the collector separately.

**Prisma branch — P1 isolate build inputs, P2 plan supported parent migration.** Prisma CLI is a dev dependency, also an optional peer of the production client. The lock marks prisma devOptional; both audits include its config branch. API queries use Prisma Client. No direct config, deepmerge-ts or Effect imports in runtime source, nor an identified route turning user data into tooling configuration. Prior 5F.3 startup tracing supports this distinction but did not cover every lazy path. Keep CLI, Studio, configs and build credentials away from public services. Verify the actual installed production artifact separately.

- **T1 deepmerge-ts**: recursive graph merge exhaustion depends on config inputs; no attacker-controlled merge identified. Config 6.19.3 pins 7.1.5. A major merge change can alter environment/config resolution. Compare resolved config without logging secrets and validate schema/generation.
- **T2 effect**: template-regex resource exhaustion requires the affected schema operation and input. No request-controlled template decoder identified. 3.22.1 is same-major but outside Prisma config's exact 3.21.0 pin. Check config decoding, CLI startup and bounded validation cases after a supported update.
- 6.19.3 was the latest stable CLI/client 6.x found. [Config 7.10.1](https://registry.npmjs.org/@prisma%2fconfig/7.10.1) depends on deepmerge-ts 8.0.2 **but Effect 3.20.0**, still affected. Not a complete remedy. Seek an aligned supported CLI/client/config set; review major-version changes to client generation, imports, adapters, environment handling and MySQL transactions in isolation. Verify Prisma validate/generate, isolated connectivity, one owner-scoped read and rollback, and snapshot retention. No migration against development data.

After any approved dependency change: verify clean installation in a disposable environment, inspect runtime tree and startup, rerun both npm audits and tree integrity, build once and check only affected workflows before wider testing. Recheck advisory versions at that time.

## Focused application review

Severity is a qualitative release priority, not a claim of demonstrated exploitation. Confirmed means observable in this code or local configuration. Proxy controls and production reachability were not assumed.

| ID / priority | Evidence and risk | Proposed action and expected impact | Minimum focused verification after approval |
|---|---|---|---|
| A1 High, release gate | No in-process login, registration or password throttling found in server/index.js:44–96. External limits unknown. Unlimited attempts could consume bcrypt capacity or facilitate abuse. | Add account-aware and network-aware throttling, bounded cooldowns and monitoring. Configure trusted proxy hops deliberately. Shared school networks must not be locked out as a group. | Use synthetic identities to verify normal access, bounded 429 response, cooldown, independent accounts and proxy attribution. |
| A2 High, release gate | server/index.js:51–66,92–96 and src/auth.jsx:13,22. Eight-hour HS256 bearer tokens. Logout clears browser state; password changes replace the hash but do not invalidate previously issued tokens. Remember Me uses localStorage, otherwise sessionStorage. Both are readable by page scripts. No token theft or XSS demonstrated. | Revoke sessions on logout and password reset/change, including admin resets; shorten bearer lifetime and minimize claims. Evaluate protected cookies separately with CSRF controls. May require a session store, reauthentication and changes to cross-tab behavior. | Two synthetic sessions: password change invalidates old credentials and issued tokens; logout, expiry, disabled accounts, Remember Me and legitimate re-login behave as specified. |
| A3 High privacy priority, release gate | server/index.js:43–48,107–116: upload requires student role, MIME allowlist, 3 MB file limit, signature check and random filename, but static uploads have no owner check. Anyone with a working URL could retrieve a student image. Original bytes retained, no replacement cleanup shown. No private image requested. | Authorize reads or issue short-lived scoped URLs, prevent shared caching, validate dimensions and re-encode, limit multipart parts/fields and retire replaced images safely. Existing avatar URLs, storage and CPU budget affected. | Synthetic PNG/JPEG/WebP, invalid and oversized input, anonymous/other-student denial, owner display after refresh, legitimate admin policy and safe replacement. |
| A4 Medium, production configuration gate | server/index.js:39–51,502 onward; vite.config.js and package scripts. Missing JWT key fails startup but no enforced minimum strength. Missing CLIENT_ORIGIN defaults to origin reflection with credentials; current local list exists and includes HTTP. Bearer tokens are not automatically attached cross-origin. Direct server start does not specify a host. Local responses exposed Express identification on API and lacked CSP, frame and nosniff headers in samples. Production edge unknown. | Require production HTTPS, restricted API binding, explicit permitted origins, strong managed keys and rotation, appropriate security headers and no-store on sensitive content. Keep Vite and tooling private. Test CSP in report-only mode first; deployment clients or assets could otherwise break. | Check missing config fails closed, permitted versus unrelated origins, TLS, headers, private caching, proxy boundaries, images, PDF/CSV and login on production-like staging. |
| A5 Medium | server/index.js:74–88,99–105. Registration explicitly reports an existing address; profile updates can change login email without fresh proof. A stolen session increases impact. | Normalize recovery/registration responses where practical, require reauthentication and verify address changes. Affects duplicate-email feedback and profile UX. | Synthetic duplicate registration, legitimate new registration, email collision, proof failure with no saved change, successful verified change. |
| A6 Medium, conditional | Zod handles API shapes; JSON cap 1 MB. Some administrative arrays still lack explicit item-count limits. safeUser removes password but includes profile data. JWT includes email. Global handler hides 5xx details but returns err.message for other statuses. No confirmed leak of credentials. | Review response allowlists, minimize claims, sanitize non-5xx errors and agree measured import limits. May affect large trusted imports and UI fields. | Check representative valid imports, bounded malformed requests, 400/413/422 behavior, no partial writes, role-specific field lists and sanitized logs. |

### Controls and evidence retained

- Fresh read-only Laragon checks: login page 200; anonymous auth/me, admin dashboard and student academic history each 401. Config check returned only booleans: development context, JWT key present and at least 32 bytes (not proof of entropy), client origins configured, Roadmap preview enabled. Local .env ignored. No security settings changed.
- Public registration rejects ADMIN and forces STUDENT. Middleware restricts algorithms, validates subject, reloads active user and checks current role. Passwords use bcrypt cost 12; new passwords require at least eight characters and at most 72 UTF-8 bytes. Current password checked for self-service changes. No fresh credential tests run.
- server/academicResults.js:66–84 uses session ownership on list/detail, strict cursor and bounded limit. server/academicResultSnapshots.js validates historical items. Admin resources use scoped lookups and schemas. server/reportRoutes.js checks admin role and binds cached previews to actor, report and filters. Prior A.2 protections and [5F.1–5F.3 evidence](../phase5e/README.txt) retained, not rerun: F-01 deletion interlock, F-03 synthetic identifiers, F-04 configuration cleanup. Earlier ML Phase 5F documentation is distinct from release clearance.
- Prisma parameter binding and tagged raw queries used in reviewed paths; no unsafe raw-query helpers found in server. No direct innerHTML assignment or dangerouslySetInnerHTML found in the inspected React source. No confirmed SQL injection, student-to-admin bypass or cross-student snapshot disclosure identified by this limited review. This does not prove absence.
- Staged checkpoint: only two Markdown files; standard public-stage and local identity scans returned no findings, cached whitespace check clean. No private artifacts included. No public push.

Guidance: [OWASP authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [REST session handling](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html), [upload protection](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [Express production security](https://expressjs.com/en/advanced/best-practice-security.html). Advisory links above come from the fresh npm audit. The npm review does not cover Python, infrastructure or OS dependencies.
