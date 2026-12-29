# Stage C.1 — Environment qualification

**Core smoke PASS. Formal execution pending.** Local main checkpoint `8ada8d66fd20f2bdc64a26bfe338795fb894daff` includes only [B.5](../security-assessment/final-verification.md); staged whitespace, privacy/secret and local identity checks clean. No C.1 commit or push. Public release HOLD.

## What was actually run

- Node 24.18.0 / npm 11.16.0. Two Node test-runner smoke checks passed, zero skipped. The first bound Express to ephemeral loopback and used Prisma on the existing empty B.4.3 schema. It created random synthetic Student and Administrator accounts inside one interactive transaction. For each role the normal login and the new fixture session reached /api/auth/me with matching identity. Revoking the fixture returned 204 then 401 on reuse; the independent login still returned 200. Rollback confirmed all 25 application tables empty before and after. No claims about sequence values, committed persistence or concurrent workers.
- Second smoke: existing external Playwright installation launched headless Microsoft Edge and read a minimal in-memory DOM. No application scenario or browser suite ran. Temporary server and browser closed; smoke upload folder removed.
- Python system alias unavailable. Project virtual environment Python 3.12.14 with unittest help and imports of scikit-learn 1.9.1, joblib 1.6.0 and numpy 2.5.5 succeeded. V2 tree, five-field bundle and frozen JSON inputs present locally. Existence is not artifact integrity verification, model execution or a public clone guarantee.
- Syntax checked all 38 changed/new JavaScript modules (35 existing and three new). Input factory lists five assessment variants of 15 answers and nine report definitions. No comprehensive regression, application build, training, test data import, database schema operation, formal case execution or UAT. Smoke does not qualify each historical script or a full browser/API deployment.
- Read-only post-smoke comparison to the B.4.3 private pre-migration receipt: 25 original tables / 15,849 rows, no differences, SHA-256 `75097d3413c9d1c0b5109bf18b384e9b77d64741bbdd740561d321b7887ae86d`. Same scope as B.5: excludes RevokedSession and its migration receipt. No development writes. All application code, UI files, model, academic data, manifests and migrations untouched.

## Safe setup and runner inventory

1. For smoke only: set EDUPATH_EMPTY_TEST_DB to an approved empty local synthetic schema (existing B.4.3 or Phase 4G naming guard), EDUPATH_PLAYWRIGHT_MODULE to the installed Playwright entry and EDUPATH_BROWSER_CHANNEL to msedge. Run `node scripts/qualify-testing.mjs`. No secrets in arguments. It verifies the actual database name differs from development and checks every application table before writes. Do not point it at a populated demo.
2. For future legacy runs use an approved ready **separate** Phase 4G private marker via EDUPATH_5C_ISOLATION (audit-phase5a uses EDUPATH_AUDIT_DEMO_ENV), synthetic @example.invalid accounts and an independent signing key. Set EDUPATH_ISOLATED_PORTS=true. The existing phase4g-isolation.mjs helper validates the local name and connection; its **creation** path uses CREATE DATABASE and Prisma db push, not migration rehearsal. Not invoked or approved as a C.1 smoke command. Never expose the marker, connection string or generated secrets. Do not use a normal site, real accounts or production key. The empty smoke database alone is not a populated catalogue fixture.
3. For remote-client tests use the matching phase4g-server.mjs marker on 127.0.0.1:4105 and isolated Vite 5275 with VITE_API_URL unset. Verify /api/demo-isolation identity directly and through Vite before credentials. Some historical scripts also probe normal non-authenticated health pages. Embedded Express tests use ephemeral ports. Do not share ports across runners or expose Vite. Use disposable workspaces: historical scripts can write screenshots or overwrite dated reports; keep outputs private. Review CORS, old selectors, browser executable discovery and route expectations per runner.
4. For **other scripts** including npm run test:integration and test:assessment-v2, a marker alone does not redirect default Prisma clients. Set process-only DATABASE_URL to a reviewed synthetic database, verify SELECT DATABASE(), marker, user domains, schema, FK and fixture counts; prohibit development fallback. Some scripts compare against .env, some require a different specific target. Confirm isolation before execution. Use fresh independent transactions for concurrency, rollback for disposable mutations, separate committed fixtures for refresh/restart. Capture scoped pre/post fingerprints and clean up only owned data.
5. Load actual reviewed reference IDs only in approved disposable environments. Phase 4G frozen offerings do not guarantee current paths, relationships, custom packages or report definitions. Verify provenance and supported visible targets before plan C/M/P cases. Generate snapshots, recommendations, bookmarks, reports and notification events via the existing workflows. No artificial official criteria or precomputed prediction results. The [input factory](../../tests/fixtures/formalData.mjs) is data preparation, not a seeder. Keep all evidence anonymized.

| Runner | Applicability and future command, not run here |
|---|---|
| Node built-in | 71 files under tests/node. Later: `node --test --test-concurrency=2 tests/node/*.test.js`. Separate current rules and historical experiment expectations. |
| MySQL/API | `npm run test:integration` rollback-only; `npm run test:assessment-v2` questionnaire. `node scripts/test-phase5c-api.mjs <isolated-name>` and `node scripts/test-phase5d-ui.mjs <isolated-name>` require a compatible Phase 5B schema, not the empty B.4.3 smoke schema. |
| Integration | tests/integration: fiveFieldLive (experimental preview), phase4f (legacy rollback), phase4gPersistence (fresh isolated committed restart). Review RUN_EDUPATH_LIVE_CATALOGUE_TESTS, RUN_EDUPATH_PHASE4F and RUN_EDUPATH_PHASE4G gates; creation or writes require separate authorization. |
| Browser | 12 files in tests/browser; later use `node --test --test-concurrency=1 tests/browser/*.test.js` with each file's prerequisites. Separate current dashboard, auth, roadmap and reminder journeys from legacy preview/demo cases. Verify port readiness, marker, feature flags and browser driver. Count skipped or missing prerequisites explicitly. |
| Python | 11 test files; use the project virtual-environment interpreter with `-m unittest discover -s machine_learning/catalogue_tree_v2 -p test_v2.py` first when approved; isolate each other directory and duplicate test_experiment module names. Older pilots, simulations, generation and ablation are not current prediction acceptance tests. No retraining. |
| Evidence | [A.2](../functionality-audit/README.md), [inventory](../interface-implementation-inventory.md), [Phase 5](../phase5e/README.txt), [security](../security-assessment/final-verification.md) are historic baselines, not C passes. Laravel sample tests do not exercise active Express/React paths. |

For catalogue-tree-v2 use isolated development configuration corresponding to scripts/local-dev.mjs: COURSE_RECOMMENDATION_PREVIEW_ENABLED=true, COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=true, COURSE_RECOMMENDATION_MODEL=five-field-v1, COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED=true and COURSE_RECOMMENDATION_CATALOGUE_VERSION=v2. The Phase 4G demo switch alone is not sufficient. Confirm matching manifest hashes, interpreter and per-request modelInvoked/version before attributing output to v2. Never change the production configuration or enable ML just to satisfy a test.

## Compatibility register

30/30 B.5 scripts reviewed and updated, zero removed. Two fixed-count historical scripts excluded from current acceptance, **not deleted**. No exact duplicate established. Other 28 are conditional candidates, not guaranteed runnable on current pages. New tests/fixtures/isolatedSession.mjs uses existing isolation checks, fresh persisted credential/role/version and production issueSession for unique signed jti and expiry. Middleware verifies the database and revocations. Use real login for authentication cases. No origin or account assumptions should override the isolation gate.

| scripts/ file | Intended coverage or disposition |
|---|---|
| audit-bulk-completion.js | Historical: bulk baseline requires 466 programmes |
| audit-coordinated-catalogue.js | Historical: coordinated baseline requires 466 programmes |
| audit-phase5a.mjs | Read-only data flow and isolated role checks; separate audit marker |
| audit-programme-data-flow.js | Programme details and data provenance |
| audit-reference-catalogue.js | Reference coverage; needs matching source set |
| audit-uitm-esyarat.js | UiTM-specific evidence; needs matching archive |
| smoke-planning-api.js | Planning API smoke; verify current route set |
| test-academic-roadmap.js | Rollback roadmap, ownership, legacy payloads and PDF |
| test-admin-programme-codes.js | Programme identifiers and rollback |
| test-admin-reports.js | Report calculations and exports; isolated report setup |
| test-admin-workspace.js | Admin navigation and CRUD; recheck frozen selectors |
| test-branding.js | Branding; compare with current interface inventory |
| test-bulk-browser.js | Bulk provider sample; dated selectors |
| test-catalogue-cleanup-live.js | Cleanup-specific identifiers; frozen reference data required |
| test-complete-catalogue-browser.js | Cross-provider and admin catalogue sample |
| test-coordinated-catalogue-browser.js | Coordinated campus samples; verify offering IDs |
| test-course-completion-browser.js | Course completion samples; confirm labels |
| test-live-requirements-browser.js | Requirements drill-down; confirm source fixtures |
| test-reference-admin-browser.js | Administrator source workflow |
| test-requirement-management.js | Requirement editor, owner roles and rollback |
| test-requirements-ui.js | Qualification panels; requires subject history |
| test-spm-preparation.js | School preparation and alternatives |
| test-student-dashboard.js | Dashboard activity; rollback synthetic users |
| test-student-navigation.js | Student menu and navigation |
| test-student-scope.js | Scope filters and API boundaries |
| test-uitm-esyarat-browser.js | UiTM-specific programme navigation |
| test-university-form.js | University editing; isolated rollback |
| test-university-images.js | Official image and link checks |
| verify-complete-catalogue.js | Complete catalogue verification; requires pinned manifest |
| verify-course-completion.js | Course completion evidence; requires pinned sources |

Ten all-model schema/fingerprint probes now use the declared Prisma primary key because RevokedSession has digest, not id. Five in the table (audit-phase5a, test-academic-roadmap, test-admin-programme-codes, test-requirement-management, test-requirements-ui), plus `scripts/preview-academic-tests.js`, `scripts/test-assessment-v2.js`, `scripts/test-four-university-facts-rollback.js`, `tests/integration/phase4f.test.js`, `scripts/test-integration.js`. No table excluded. The intentionally expired JWT in test-integration and local comparison stub remain separate from real auth acceptance. No expected statuses or application assertions relaxed.

New files: scripts/qualify-testing.mjs, tests/fixtures/{formalData,isolatedSession}.mjs and docs/formal-testing/{environment-qualification,test-plan}.md. Full inventory above. Changes intentionally unstaged.

## Entry conditions for C.2

Approve C.2 separately. Confirm canonical SRS/use-case crosswalk (not located locally), prepare a ready populated isolated environment matching each intended run, validate actual marker/server pairing, relationship completeness, source files, alerting and cleanup. Reconcile historical scope and selectors before scoring; environmental failures are not automatically product defects. No assurance of all-script compatibility until execution. No additional framework required.
