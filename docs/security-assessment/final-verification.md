# EduPath — B.5 final security verification

Local candidate: main, 2026-12-29. Approved B.4.3 checkpoint `212e90f8a764d073bcefc5e476a9598d8a1d9313`, 14 files. Staged whitespace, standard privacy/secret and local identity checks passed (zero findings); four local-only artifacts excluded. No push, deployment, source or fixture edits, migrations or dependency changes in B.5.

## Decisions

| Gate | Decision | Reason |
|---|---|---|
| Planned implementation | PASS | Approved controls present; combined checks below passed. Not a blanket security certification. |
| Start formal system testing | READY, pending authorization | Begin with fixture qualification on isolated systems. Do not interpret incompatible clients as product failures. No Stage C execution here. |
| Controlled FYP demonstration | CONDITIONAL, not cleared | Requires explicit acceptance and rehearsal of the restrictions below. |
| Public production | HOLD | Real artifact and edge unverified, risks pending approval or remediation, formal testing and UAT outstanding. |

## Traceability

Source: [original B.1 findings and historical results](README.md#original-stage-b1-assessment). B.1 assessment of 2f1e7ca; B.2 88a6932; B.3 faad1fd; B.4.1 (recorded as B.4) 50ab7a9; B.4.2 2ebae4e; B.4.3 212e90f. Earlier implementation evidence is retained, not rerun or summed. F = fresh selected Node checks, I = fresh isolated HTTP sequence, R = runtime check, D = database check below.

| Finding | Correction | Verification | Residual |
|---|---|---|---|
| A1 high: unbounded auth attempts | B.2 rolling account/network limits; B.3 email throttle; B.4 exact production proxies | B.2 Edge recovery and proxy cases; F normalized identity; I 401 twice → 429 → valid login after cooldown | Process memory resets; proxy attribution depends on deployment |
| A2 high: stolen or stale bearer | B.2 credential binding; B.3 email binding; B.4.2 atomic version; B.4.3 signed jti digest and expiry, separate logout-all | Earlier races, resets, reversals, restart, expiry, cascade and Edge failure feedback; I stale credential with current version, revocation vs profile access, status cycle and logout-all | Eight-hour bearer, script access, requests in flight and offline logout |
| A3 high: public images | B.3 restricted owner/admin reads, safe filenames, decoding/re-encoding, 3 MiB/64 MP limits, private cache | Earlier legacy reads, replacement and detachment; F invalid multipart; I synthetic PNG → WebP, anonymous 401, peer 404, owner/admin 200 and revoked 401 | Retained files, previous caches, public edge |
| A4 medium: weak deployment defaults | B.4 production launcher, config validation, HTTPS proxy checks, explicit origins, security headers and restricted static paths | Prior static path and preflight checks; F startup and proxy rejection; I allowed/disallowed origins and headers | No real TLS/proxy or final target proof |
| A5 medium: email disclosure and changes | B.2 generic signup 202; B.3 reauthentication, normalized identity, generic conflict; B.4.2 invalidation | Prior duplicate/signup and admin changes; I missing proof 409, unchanged email, valid change, replacement token | No verification of mailbox ownership; valid actor can infer availability |
| A6 medium: input bounds and error disclosure | B.3 strict schemas, bounded arrays and JSON, role-specific responses, sanitized errors | Prior bounds and malformed payloads; F unexpected errors; I rejected version injection 422, checked sensitive keys and errors | Future imports and new fields need review |
| F-02 / C1–C3, T1–T2: vulnerable transitive paths | B.4 development-only collection tools and lock-based runtime isolation | R below; advisory identifiers reconciled with B.1 | Contained locally, not patched or accepted |

## Fresh focused evidence

- **F: 5/5 selected Node checks**, no skips. Name-filtered authSecurity, productionSecurity and profileSecurity: normalized account cooldown, invalid production setup, trusted TLS proxy, unsafe file submissions, sanitized upstream errors. Deliberate error-path logging was generic.
- **I: 39 HTTP responses checked**, not 39 independent suites. Packaged server on ephemeral loopback with simulated HTTPS forwarding, synthetic signing key, origin and production config; explicit isolated MySQL client. Two students and one administrator inside a rolled-back transaction. Checked health, CORS 200/403, no-store, nosniff, frame denial, HSTS, normal CSP and special sandbox image CSP. Exercised test-only two-attempt/two-second limit, recovery, student/admin boundaries, upload and protected reads, logout of one login while the second retained access, unexpected fields and missing reauthentication, email and password rotations, independently stale credential tag, deactivate/reactivate and logout-all. Older tokens stayed rejected; administrator retained authorized photo access. All 25 isolated application models empty before and after; synthetic photo removed.
- Harness diagnostics: initial copied-source assembly omitted JSON then src/coursePreparation.js. Added tracked inputs to the temporary assembly only. Corrected an invalid test GET construction and checked the actual image-specific sandbox CSP separately from ordinary CSP; frame denial required for both. No application changes. No confirmed combined-control failure in this sample.
- **D:** Prisma status current; nine completed migration checksums match SQL (line endings normalized). Before and after I, original 25 tables / 15,849 rows matched the private B.4.3 baseline, SHA-256 `75097d3413c9d1c0b5109bf18b384e9b77d64741bbdd740561d321b7887ae86d`. Compared all prior columns including sessionVersion, excluding the new revocation table and ninth receipt, not claiming those are frozen. No genuine record or catalogue writes.
- Production build passed (large chunk warning; Prisma configuration deprecation). Laragon login and API health 200, anonymous auth/me and admin dashboard 401, Vite 5173 and API 4000 reachable. No interface or model change in B.5. [36-interface inventory](../interface-implementation-inventory.md) and [218 applicable controls](../functionality-audit/README.md) retained, not visually or functionally recertified. Since approval at 2f1e7ca, nine frontend files changed for approved security integration, not byte-identical UI source. No changes to public assets, CSS, inventory, ML files or Decision Tree algorithms. No tracked development .env, private mockups, temporary test files or uploads beyond the empty upload marker in the checked locations. Scans cannot guarantee absence across all history.

## R — Dependency and runtime evidence

| Fresh npm audit | Critical | High | Moderate | Low/info | Entries | Exit |
|---|---:|---:|---:|---:|---:|---:|
| Full | 0 | 12 | 1 | 0 | 13 | 1 |
| --omit=dev | 0 | 4 | 0 | 0 | 4 | 1 |

Unchanged from B.4. Counts overlap. Full: 12 distinct IDs on five packages plus eight inherited package entries. Production-filtered: two IDs on deepmerge-ts and effect plus @prisma/config and prisma propagation. Neither audit is clean. No new critical entry and no direct sharp advisory reported.

| Locked transitive package | Fresh advisory IDs |
|---|---|
| css-what 6.2.2 | [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) (moderate), [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) (moderate), [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) (moderate) |
| deepmerge-ts 7.1.5 | [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) (high) |
| domutils 3.2.2 | [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) (high), [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w) (moderate), [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762) (moderate), [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj) (moderate), [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp) (moderate), [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) (high) |
| effect 3.21.0 | [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) (high) |
| parse5 7.3.0 | [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) (high) |

- C1–C3: css-what, domutils and parse5 through offline Cheerio. Remote HTML still poses parsing/resource risk. T1–T2: deepmerge-ts and effect via Prisma CLI configuration. Limit builder inputs to reviewed files. [Parent paths, inherited findings and patch candidates](README.md#dependency-reassessment). No upgrade or advisory suppression.
- Ran `node scripts/package-runtime-deps.mjs <new-directory>` against current installed dependencies, Windows x64. 169 packages, lock version checks, generated schema agreement, required module resolution and output manifest scan passed. Excluded standalone Cheerio, Prisma CLI, @prisma/config and all five affected packages. Prisma Client 6.19.3 executed actual queries; sharp 0.35.6 WebP round trip passed. Not an npm ci rebuild, bundled-code audit or final release artifact.
- API smoke assembly required tracked package.json, server and shared JS/JSON, src/coursePreparation.js and included docs/phase5d/programmes.json. The dependency-only directory is insufficient by itself. Assemble the actual approved web assets, runner and required evidence separately, then verify target OS/architecture, native modules, lazy imports, PDF and ML paths. Do not ship the workspace or ordinary production npm tree. Temporary package copies and tracked source archives remain outside Git in Windows Temp (EduPathB5-*); recursive cleanup blocked. No .env, database or user uploads copied.

## Residual risk decisions

No risk accepted automatically. None prevents starting **isolated synthetic testing**. Public HOLD means remediation, evidence or explicit review is required before release; a controlled demo is not public clearance.

| Risk | Testing | Controlled demo conditions | Public release gate / next decision |
|---|---|---|---|
| Browser-readable bearer | Proceed | Dedicated trusted browser, no third-party scripts, clear storage | HOLD: XSS can read tokens. Approve risk or separately design HttpOnly + CSRF and expiry controls |
| Offline logout | Proceed | Stay online, confirm revocation, invalidate all sessions after an outage | HOLD: local clearance cannot revoke an offline copy; review recovery procedure and session lifetime |
| Process-local limits | Proceed | One worker, supervised, avoid restarts | Conditional single instance only; restart resets counters. Require shared enforcement before scaling |
| Email ownership | Proceed | Synthetic addresses, no public signup exposure | HOLD: reauthentication is not mailbox proof; decide verification or restricted enrollment |
| Detached photos | Proceed | Synthetic images, private storage only | HOLD: approve retention, access logging, cache purge and backup lifecycle; no unapproved deletion |
| Open advisories | Proceed with trusted inputs | Use isolated runtime, no live collectors or CLI | HOLD: contain builders/offline jobs, reassess parent fixes and accept or remediate remaining risk |
| Target artifact | Proceed locally | Rehearse exact demo machine and assets | HOLD: inspect real artifact and dependency paths, native codecs/engine and evidence availability |
| TLS and proxy | Proceed in isolation | Localhost only; no external HTTP access | HOLD: test real certificate, origin, forwarding, socket isolation, caches, upload aliases and headers |

## Stage C preparation only

**Fixture gap, not an application defect.** Static review identified 30 scripts minting subject-only tokens (some also set expiry). Where used against current protected endpoints these lack credential binding, version and/or signed jti. Not executed; review retired scripts before reuse. Under scripts/:

- `audit-bulk-completion.js`
- `audit-coordinated-catalogue.js`
- `audit-phase5a.mjs`
- `audit-programme-data-flow.js`
- `audit-reference-catalogue.js`
- `audit-uitm-esyarat.js`
- `smoke-planning-api.js`
- `test-academic-roadmap.js`
- `test-admin-programme-codes.js`
- `test-admin-reports.js`
- `test-admin-workspace.js`
- `test-branding.js`
- `test-bulk-browser.js`
- `test-catalogue-cleanup-live.js`
- `test-complete-catalogue-browser.js`
- `test-coordinated-catalogue-browser.js`
- `test-course-completion-browser.js`
- `test-live-requirements-browser.js`
- `test-reference-admin-browser.js`
- `test-requirement-management.js`
- `test-requirements-ui.js`
- `test-spm-preparation.js`
- `test-student-dashboard.js`
- `test-student-navigation.js`
- `test-student-scope.js`
- `test-uitm-esyarat-browser.js`
- `test-university-form.js`
- `test-university-images.js`
- `verify-complete-catalogue.js`
- `verify-course-completion.js`

Use synthetic login or issueSession with a fresh complete user, current email/hash and version. Auth repository doubles must honor the filtered revokedSessions relation, including empty arrays, and support writes when exercising logout. Refresh tokens after rotation and avoid sharing revoked tokens between cases. No fixture changes here. Preserve intentional negative tokens in scripts/test-integration.js and tests/node/authSecurity.test.js. tests/node/phase4Compare.test.js has its own local auth stub and is not production auth evidence. Existing session helpers, phase5c API, phase5d UI and systemReminders signers already use issueSession; qualify them on the isolated database before relying on them.

1. After approval, qualify fixtures, disposable environments, available private evidence and cleanup checks. Establish separate Student/Admin identities.
2. Functional: use the existing inventory and control IDs; prioritize changed auth, settings, photos, navigation and failure states in both languages.
3. Integration: rollback-only MySQL/API, ownership, concurrency, snapshot integrity, reminders, reports and recommendation inputs.
4. End-to-end: browser journeys from registration to saved roadmap, PDF, history and administration; responsive widths and cross-session behaviour.
5. Regression: Node concurrency 2, ML, applicable browser and integration suites. Record exclusions, skips, fixture failures and genuine regressions separately.
6. Security and UAT: attach this matrix, retest changed controls on the exact candidate, verify target gates separately. Prepare anonymized scenarios, consent, roles, expected outcomes, defect triage and sign-off. No formal tests or UAT started.
