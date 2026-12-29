# EduPath C.4 — Decision Tree functional verification

**2026-12-29 UTC · main · C.3 checkpoint `d0455a507db123bb752bfe9540adc45f0344a58c` · Public release HOLD**

| Planned | Executed | PASS | FAIL | BLOCKED | Execution coverage | Case pass rate |
|---:|---:|---:|---:|---:|---:|---:|
| 8 | 8 | 8 | 0 | 0 | (8+0)/8 = 100% | 8/(8+0) = 100% |

All observations below are fresh, on the date above. [Plan](test-plan.md) IDs, expected outcomes and provisional references are unchanged. Authoritative SRS and numbered use cases pending. Seven other cases remain pending. Counts of site comparisons and unit tests are not extra formal cases.

## What the application actually runs

1. [Local launcher](../../scripts/local-dev.mjs) selects the five-field experiment infrastructure and validates private dependencies. The [automatic gate](../../server/roadmapCandidates.js) additionally requires local development, preview, experiment and catalogue ML enabled, with V2 selected. Ordinary requests omitted any ranking override. The unified generate API reported **catalogue-tree-v2** and matched the local model digest on invocation. The retired POST student/recommendations/generate returned 409. This is evidence for the isolated local configuration, not other deployments.
2. [Student scope](../../shared/studentScope.js) resolves a selected field or an assessment leader. Interest chooses candidates; it is not a numeric predictor. Active references require reviewed scope, supported levels, matching identity evidence and visible status. UiTM, UPSI, UTHM and UTM supply university references; KPM can supply general routes. Missing campus, duration or requirements need not exclude an otherwise sourced reference. Withdrawn, archived or insufficiently identified items cannot acquire predictions by name similarity.
3. [Registry](../../server/catalogueTree.js) joins exact programme/offering keys to reviewed mappings. It reuses earlier profile and feature definitions, not the earlier predictor. [Ranking adapter](../../server/courseRanking.js) checks fingerprints and subject availability; duplicate or invalid grades cannot substitute for missing grades. The adapter supplies MATH, SCI, BI, BM, HIST with missing entries null. The [feature extractor](../../machine_learning/catalogue_tree_v1/predict.py) uses only mapped groups. Encoding: A+ 10, A 9, A− 8, B+ 7, B 6, C+ 5.5, C 5, D 3, E 1, F 0. Missing is not F.
4. [V2 engine](../../machine_learning/catalogue_tree_v2/engine.py): scikit-learn 1.9.1 DecisionTreeClassifier, recorded depth 5, eight leaves, `machine_learning/catalogue_tree_v2/run-v2/tree.joblib`, SHA-256 `12d182570a49149d934c926737b81d03240305ff918fd3fccbe9466374ceeb23`. Inputs in order: central mean, supporting mean (−1 only if no supporting group), central count, supporting count, degree flag. Missing mapped subjects cause abstention upstream. The estimator returns a provisional class per exact site. No student identifiers, institution names or career-interest codes as features.
5. [Unified roadmap](../../server/unifiedRoadmap.js) is not a tree prediction alone. For a programme the highest priority wins, then lower offering ID on a tie. Display order uses descending tier, then official code, name and programme ID. Equal classes are not a statement of comparative merit. Packages use field-parent mappings. Route-only alternatives use qualification evidence or broad context. Post-SPM and degree pages show up to three each; additional options remain discoverable. Output also includes selection, academic evidence, school packages, preparation, careers, ranking traces, coverage and revision. Unranked references are not negative classifications. Compare is descriptive, not a second classifier.

## Evidence protocol

Paths below are local under ignored `tmp/c4/`. No model, grade records, private evidence or credentials are embedded in Git. Synthetic users authenticated against the real isolated Express application, Prisma and MySQL. The independent oracle read reviewed emphasis groups and the published [policy](../phase5f/README.txt), not saved predictions or the fitted tree's split thresholds. It wrote expected values for all vectors **before** calling the engine. The plan supplied the application-level expectations. Fixed counts below are observations, not success criteria.

Grade order throughout: **Mathematics / Science / English / Bahasa Melayu / History**. A dash denotes omission. P = PREPARATION_PRIORITY (0), D = DEVELOPING_FOUNDATION (1), S = STRONG_FOUNDATION (2). These are research assumptions, not admission decisions.

### DT-01

**4; V2 · PASS.** Across all five fields and 62 exact mappings, calculate arithmetic means independently. Expect S when central ≥7 and supporting absent or ≥5; P when central <5 or present support <3; D otherwise. Compare by site key, version and artifact digest. Each row gives the independently expected distribution and observed distribution in P/D/S order. Per-site equality checked, not just totals.

| Input | Expected P/D/S | Actual P/D/S | Result |
|---|---|---|---|
| AAAAA | 0/0/62 | 0/0/62 | PASS |
| BBBBB | 0/62/0 | 0/62/0 | PASS |
| EEEEE | 62/0/0 | 62/0/0 | PASS |
| AACCB | 0/1/61 | 0/1/61 | PASS |
| EACCB | 51/6/5 | 51/6/5 | PASS |
| AECCB | 5/7/50 | 5/7/50 | PASS |
| AACCF | 0/1/61 | 0/1/61 | PASS |
| B+ A C C B | 0/2/60 | 0/2/60 | PASS |
| CACCB | 0/51/11 | 0/51/11 | PASS |
| DACCB | 50/7/5 | 50/7/5 | PASS |
| AADDB | 1/12/49 | 1/12/49 | PASS |
| AAEEB | 13/0/49 | 13/0/49 | PASS |
| AABDB | 1/12/49 | 1/12/49 | PASS |
| AABEB | 2/11/49 | 2/11/49 | PASS |
| AACEB | 2/11/49 | 2/11/49 | PASS |
| AADEB | 13/0/49 | 13/0/49 | PASS |
| A+ F C+ C+ B | 5/7/50 | 5/7/50 | PASS |

Evidence: oracle.py, expect.json, actual.json. All 1,054 comparisons matched. For programme 413 (central MATH, supporting BI/BM), B+ A C C B gives 7 and 5 → S; AACEB gives 9 and 3 → D; AADEB gives 9 and 2 → P. For CS110, central C = 5 → D and D = 3 → P. No label inferred from a missing support group.

### DT-02

**4,7; scope · PASS.** AACCB; submit all 15 responses (5 for each target-field item, 2 elsewhere), generate ASSESSMENT, then CUSTOM with the matching field. Expect correct selection, identical ordered candidate IDs, offering IDs and labels between modes and no arbitrary minimum. All ten runs used V2. Counts include ranked options beyond the first page; they are not admission counts.

| Field | Ranked degrees / post-SPM in each mode | Observed packages | Result |
|---|---:|---|---|
| COMPUTING — Computing | 3 / 1 | SP003, SP001 | PASS |
| ICT — ICT | 2 / 0 | SP003, SP001 | PASS |
| BUSINESS_STUDIES — Business | 7 / 7 | SP004 | PASS |
| ACCOUNTING — Accounting | 2 / 2 | SP004 | PASS |
| ENGINEERING — Engineering | 6 / 6 | SP001, SP003 | PASS |

Evidence: api.log, custom0–4.json, assessment0–4.json, verify.mjs. ICT post-SPM options were references, not fabricated classifications.

### DT-03

**4; V2 · PASS.** Computing CUSTOM, same site CS110 79:1648 (MATH). Expect AACCB → EACCB → AACCB to move S → P → S. Observed exactly that, with CS110 retained and original ordering restored. For degree 417, the two central grades moved from A/A (9) to E/A (5); S became D rather than excluding the programme. **PASS** non-decisive control: AACCF changed only History; ordered IDs, sites and labels matched AACCB as expected. Evidence: AACCB, EACCB, restored and AACCF JSON captures, verify.mjs.

### DT-04

**4; V2 · PASS.** CUSTOM, matched sites even outside the first three. Expected and observed:

| Field / site | Central group | AECCB | EACCB | AACCB | Result |
|---|---|---|---|---|---|
| Computing CS110 79:1648 | MATH | S | P | S | PASS |
| Engineering EE112 87:1672 and 1673 | SCI | P | S | S | PASS |
| Engineering EM110 89:1678 | MATH and SCI | D | D | S | PASS |

EM110 averages (9+1)/2 = 5 in both swapped vectors. Unmapped neighbouring sites did not inherit labels. Evidence: AECCB, EACCB, engAECCB, engEACCB, custom4, actual and expect JSON captures.

### DT-05

**4; V2 · PASS.** Computing CUSTOM; compare returned grade codes to actual input, never impute. Evidence: api.log, empty.json, A----.json, A-CCB.json, verify.mjs.

| Check | Expected | Actual | Result |
|---|---|---|---|
| Invalid grade Z | Reject without persist | POST 422; zero current rows | PASS |
| No grades | No invocation or labels | REFERENCE_ONLY; both modelInvoked false | PASS |
| A---- | Only complete Mathematics mapping | CS110 S; zero ranked degrees, one ranked post-SPM | PASS |
| A-CCB | Missing Science blocks joint mapping, not unrelated profiles | 417 abstained, 414 and 413 S, CS110 S | PASS |

### DT-06

**4; scope · PASS.** Empty account, CUSTOM HEALTH. Expected out-of-scope validation without fallback. POST student/course-recommendations/generate returned 422 with no snapshot, recommendation count stayed zero. No extra field introduced. Evidence: api.log and api.mjs.

### DT-07

**4,14; V2 · PASS.** All five fields in both modes with AACCB plus sensitivity and incomplete runs above. Evidence: verify.mjs, integrity.mjs, captured API JSON and frozen V2 site inventory.

| Check | Expected | Actual | Result |
|---|---|---|---|
| Identities and sources | Active, correctly linked references | 207 distinct programmes, 541 offerings including context; provider and source joins matched. Packages resolved to active parent mappings. | PASS |
| Qualification evidence | Route references belong to the offering, no promotion to eligibility | 3,531 distinct requirement IDs matched source URL, scope, route, verification status and offering. Route-only references checked separately. | PASS |
| Uncertainty | Partial and unavailable evidence never imply admission | VERIFIED, UNVERIFIED and PENDING_VERIFICATION rows retained; planning reviews PARTIALLY_VERIFIED or NOT_VERIFIED, never complete. Current eligibility null. | PASS |
| Campus isolation | Only mapped sites predicted | Exact set of 62 approved site keys across baseline API outputs, not every campus of 36 mapped programmes. CS110 1648 predicted, 1647 not predicted. | PASS |
| Evidence drift | Abstain before model call | Confirmed 79:1648 fingerprint, altered only in-memory campus, observed COURSE_EVIDENCE_CHANGED and no invocation. Mismatched returned model hash separately rejected by Node test. | PASS |

These joins check consistency with recorded evidence, not independent recertification of university policy. Broad route references are not invented direct progression links.

### DT-08

**4,9,13; V2 · PASS.** Computing CUSTOM AACCB then EACCB. Evidence: saved.log, confirm1.json, confirm2.json, saved.mjs; browser screenshots DT-08-roadmap.png, DT-08-compare.png and DT-08-history.png.

- **PASS — repeat and order:** Two identical requests yielded equal complete snapshots. First-page ranked order and uniqueness checked across scenarios; baseline degree codes UT6481002, UT6481003, UT6481006 all S. No duplicate programme/route IDs in the returned page plus explorer.
- **PASS — save:** POST save returned 201 then 200, same ID, one database row. Browser opened saved roadmap with CS110.
- **PASS — comparison:** Changed a pathway selector and clicked Compare; rows changed and challenges rendered.
- **PASS — isolation:** After the Mathematics edit, GET saved recommendation indicated regeneration needed; stored unified snapshot still equal to the original. History and saved route reopened, one record retained.

## Verification, triage and limitations

- Existing Python catalogue_tree_v2/test_v2.py: 4/4 passed. Node tests/node/automaticRoadmap.test.js: 4/4 passed, zero skipped. These supplements do not replace the independent oracle. No training, dependency changes or unrelated regression runs.
- No confirmed application defects. Low-severity local harness issue: the first lifecycle attempt omitted a browser helper import after save. Corrected only the disposable harness and repeated from a fresh account, preserving the same assertions. No application failure screenshot was needed.
- Preflight verified separate loopback schema and database identity, empty personal tables, nine migration receipts per database, 29 matching FK mappings and 11 identical catalogue digests. Only the isolated Prisma client was given to the test API. Development database before and after: 26 tables, 15,850 rows; identical aggregate SHA-256 `e9e3fd233a7a88faf497eb4fc3f46bbe769c9b5a6296ff41da1dc0a08b4cfe90` using C.3's repeatable-read method. Isolated cleanup confirmed no personal/test rows and zero catalogue differences. Laragon root and API health on 8080 and services on 5173/4000 returned 200.
- **No predictive performance claim.** Labels are synthetic policy outputs; programme emphasis mappings are research assumptions. No independent real-world labelled evaluation set was established. Passing these functional checks demonstrates agreement on tested scenarios, not educational outcomes, admission likelihood, generalization or a substitute for external evaluation. Deployment and subsequent stages require separate approval.
