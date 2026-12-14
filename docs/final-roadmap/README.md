# Unified planning audit · 15 December 2026

Local catalogue, not a national programme inventory. No SQL patch, migration, new model or external AI service. No claim that a public clone contains this database or the private integrity evidence. See also [public repository policy](../PUBLIC-REPOSITORY.txt) and [model provenance](../phase5f/README.txt).

## Scope and access

Read-only audit: 473 programme rows and 1,043 offering rows. The previous 148 named awards / 270 sites become **165 named awards / 437 offerings**. Another **5 general records / 7 offerings** supply stream context, not predicted awards. 183 outside-scope and 120 review cases are not candidates (599 non-candidate offering rows). The latter comprise 112 requiring field evidence, two identity conflicts, two inactive/historical and four with no offering. They are not a finding that all 120 are irrelevant. No official publication states were changed.

|Field|Diploma|Matriculation|Foundation|Degree|Named offerings|ML programmes (Diploma / Degree)|
|---|---:|---:|---:|---:|---:|---:|
|Computing|4|1|0|19|60|1 / 3|
|ICT|4|0|0|10|37|0 / 2|
|Business Studies|13|0|0|34|162|7 / 7|
|Accounting|3|2|0|2|31|2 / 2|
|Engineering|14|1|1|58|150|6 / 6|

AC120 (three offerings) appears twice as a field link; totals count each identity once. The Accounting model is **not** transferred to ICT. General KPM context including STPM uses route IDs and the original source records. A route mentioned in a degree condition is not itself a named feeder programme.

[Inventory](inventory.json) is a safe ID-only audit including scope, reason, qualification, code, field links, named candidate sites, general route sites, matched profile sites and incomplete requirement indicators. Review any new export before publishing. The admin coverage inspector provides current provider, source links, publication, missing metadata and field filters. The reversible scope policy lives in shared/studentScope.js, shared/studentProgrammeScope.json, shared/coverageEvidence.json and [planningFields.json](../../shared/planningFields.json). Remove or correct a reviewed extension by source review and re-test; no approval or database flag is changed. The historical exclusion triage in server/coverageReview.js checks prior identities; this is not independent official certification of every field assignment.

- Restored previously incomplete EH230, EH253, 361, 394 and 395. The [UTHM software award](https://study.uthm.edu.my/en/programmes-and-courses/list-of-bachelor-degree?view=article&id=89:bachelor-of-computer-science-software-engineering&catid=10) is identifiable without assigning a code or importing the requirements of a differently titled degree.
- 12 new curriculum links: UiTM HM112, HM252, HM260, HM261, HM262 (sector operations and business); SI110, SI144, SI260, SI261, SI263 (applied ICT); UPSI AT20 and AT46 (ICT within education). AC120 also supports exploring ICT. Exact URLs and reasons are attached to the matching cards. These are guidance interpretations, not official field classifications, admissions conditions or new subject weights.

## What determines the first three?

1. Authenticated Generate resolves either the most recent valid completed current assessment (explicit choice among tied leaders) or the manual field. Academic grades never switch fields.
2. Active, identified sites with programme evidence are considered, even with missing duration, campus or requirements. Explicit withdrawals, unsupported providers and unreviewed identities are not promoted. Group by programme ID before pagination. Campus siblings remain separate.
3. Opt-in catalogue-tree-v2 uses the existing checked Python sklearn tree. Subject codes and valid Form 3 grades are paired with reviewed experimental subject profiles. Missing/duplicate necessary grades, changed fingerprint, different field, unknown profile or unavailable model cannot produce a new course prediction. 16 diplomas / 36 offerings and 20 degrees / 26 offerings match. **129 named programmes and 375 named sites have no matching profile.** Synthetic policy agreement is not success prediction, entry probability or validation by a university.
4. Within each layer higher predicted foundation classes appear first. Each programme uses its strongest supported site and names it. Equal classes stay tied; display order never means extra merit. Without a prediction, stable catalogue order and post-SPM route variety supply references, not a grade rank. No fake rotation to force an unmodelled option into the first page. Next options pages the groups of three. Search in Explore filters the entire remaining named list by name, code, provider or site.
5. Subject guidance uses the exact predicted profile or structured SPM mentions including alternatives. A revision prompt compares lower recorded grades only against the student's other linked grades, never SPM thresholds. Missing grades remain missing. No inferred compulsory stream. Degrees are independent options, not guaranteed progression. Sourced careers only; otherwise unavailable.
6. Saved JSON freezes the displayed evidence, planning notes, alternatives, preference and explorer digest. Existing revision, ownership and idempotency checks remain. History and PDF read snapshots, not the live catalogue. The appendix groups matching conditions by programme, session, source, verification, route and scope. Original reference language is retained. Earlier snapshots without planning notes do not receive today's notes or conditions.

## Admission evidence

170 in-scope records: **0 complete verified, 74 partially verified, 96 not verified** (named only: 0 / 70 / 95). A partial result requires at least one verified applicable condition or a separately reviewed programme reference; never infer all routes from one clause. Unknown sessions, campus/mode applicability, additional tests, exemptions and unconfirmed alternative pathways still need review. A source URL alone does not certify completeness. Raw reference text may remain in BM in an English report.

Additional evidence is a read-only overlay bound to specific identities, not an update to the official MySQL record. Of 52 candidate offerings without an applicable stored set:

- Nine undated UTHM offerings: [2026 book](https://study.uthm.edu.my/images/requirement/2026/BUKU%20-%20SYARAT%20KEMASUKAN%20FULL%20VERSION%20-%2020260315_compressed.pdf#page=17), PDF pages 17, 19–21, 48, 50–51, 71, 73–74. Separate STPM general and science example, Matriculation/Foundation and Diploma page links; always read continuation pages. Not a campus/session confirmation.
- Six UTM part-time diplomas: [SPACE brochure, p.2](https://space.utm.my/wp-content/uploads/2025/10/Diploma-Separuh-Masa-Terkini_compressed.pdf#page=2), general and group-specific SPM guidance including reinforcement caveats. Alternative certificates and current intake conditions require confirmation.
- 23 full-time [IDP](https://space.utm.my/utmidp/) sites: general route example only, not programme verification. 13 [SPACE degree](https://space.utm.my/degree-programme/) sites: 2023/24 archive link only. UTHM 361 remains unverified. Do not substitute standard UPU rules for direct intake or part-time entry.

This is an inventory-wide database audit plus targeted primary-source research, **not** an exhaustive fresh verification of every condition in every session. Confirm programme, mode, campus, intake, general and special rules, alternatives, MUET and exceptions with the institution and [UPU](https://upu.mohe.gov.my/) before marking anything complete.

## Windows CMD · trusted local installation

Start Laragon MySQL with the existing catalogue and local environment. Use a disposable synthetic student for demonstrations. Do not seed, reset or import private evidence from untrusted sources.

```bat
cd /d C:\laragon\www\EduPath
npm run dev
```

Open Education Roadmap, select From Career Assessment or Create Custom Roadmap. The local launcher checks trusted files and Python; tick the experimental checkbox for the Decision Tree. COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false disables inference. COURSE_RECOMMENDATION_PREVIEW_ENABLED=false restores the legacy entry. API-only launches do not implicitly enable the experiment.

```bat
node scripts\check-final-catalogue.mjs
node --test --test-concurrency=3 tests/node/*.test.js
for /f "delims=" %f in ('rg --files machine_learning -g "test*.py"') do machine_learning\.venv\Scripts\python.exe "%f"
npm run build
```

The catalogue check uses only catalogue reads plus synthetic in-memory academic and assessment inputs. Optional --export writes a fresh local tmp/final-roadmap-inventory.json and refuses overwrite. Tests compare exact returned IDs in displayed groups and Explore, site facts, ML status, route pagination and history scope. For browser writes use the existing marker-checked isolated workflow only; see tests/browser/unifiedPersistence.test.js. Never point an isolated marker at a student database.

## Executed checks

- Full Node suite: 362 passed. The original synthetic preview example needed a new scope version and the corresponding preview digest. No trained-model manifest was changed.
- All 11 Python test files: 156 passed, 1 failed. Both catalogue tree suites passed. The older experimental_academic_interest preservation test checks the whole application against its frozen research-era hashes. It stops at src/adminPresentation.js, last changed in Phase 5B (88f29f5), not changed here. Do not regenerate that historical manifest to hide drift.
- Live read-only audit and both synthetic entry modes: exact sets matched for all five fields. Example in MATH, SCI, BI, BM, HIST order: AECCB put Computing 414 and 413 together above 417. EACCB put 417 above those two. Grades and mode both changed in this check; separate fixed-mode grade tests in the regression suite test the counterfactual. This is not a performance estimate.
- Browser suite: six passed plus one isolation-gated case run separately. Final isolated case passed with synthetic authentication, five stages, idempotent Save, ownership denial, History, preferred extra, search/no match, UB6526001 offering 288 and UTHM guide link, next page and PDFs. Harness explicitly opens the other offerings before inspecting a secondary site and waits for the saved URL before counting stages. Desktop, tablet and mobile width checks passed. Browser suites ran during development; only the isolated workflow was repeated after the last evidence edits.
- npm run dev on isolated ports 5275/4105 and npm run build passed (Vite large chunk warning). Local test server stopped. Checked BM and English synthetic PDFs for student, CS110, UT6481002, 414/376, Johor Bahru, route text, IDP notice and conditions appendix. Sample pages visually inspected, not every possible PDF. Real student writes were not tested.
