# Phase 5J validation record

Baseline: 57b3c8ca66b3fc560a1b2cd0611f5269b9bb6734. Catalogue and integration runs: 16 December 2026. Direct Mathematics-only inference repeated on 18 December without MySQL. No classification changes, new model, hash updates, student migrations or application features.

## Current catalogue, read only

473 programme records and 1,043 offerings. 209 in scope (204 named programmes, five general records), 197 outside, 67 unresolved. Of the offerings, 538 named candidates and seven general sites are in scope; 498 are excluded. The following counts overlap across fields.

| Field | Named post-SPM | Degrees | Named sites | Profiled post / degree programmes |
|---|---:|---:|---:|---:|
| Computing | 5 | 23 | 72 | 1 / 3 |
| ICT | 5 | 12 | 41 | 0 / 2 |
| Business Studies | 19 | 49 | 229 | 7 / 7 |
| Accounting | 5 | 3 | 35 | 2 / 2 |
| Engineering | 16 | 68 | 164 | 6 / 6 |

The [catalogue check](../../scripts/check-final-catalogue.mjs) compared every field's full candidate ID list with displayed named options plus Explore, then every offering, campus, prediction presence and admission status against the coverage inspector. General sites were compared separately across post-SPM pages. This checks reachability against the current scope, not independent validation of each field classification. The 30 first pages (five fields × six runs) each had three distinct choices per stage. General routes count as options, not fake programme IDs. Each field had identical first-page summaries in Custom without an assessment and Assessment with the same AAABB grades.

Admission evidence: **0 fully verified, 541 partially verified, 4 not verified**. Outstanding: UTHM IoT 294, UTM AI 416/417 and UTM KL 546. See [source and identity gaps](../phase5i/README.md). Individual verified clauses are not a complete route. This phase checked display and associations, not current intake validity or external link availability.

## Interpreting predictions

Only 36 programmes / 62 exact sites have profiles. The remaining 168 named programmes are still accessible. Both workflows supply MATH, SCI, BI, BM and HIST by code. The integrity-checked sklearn tree uses the means and counts of mapped central/supporting grade points plus the degree indicator. Unmapped subjects do not automatically affect predictions. Missing required grades, stale fingerprints or absent profiles do not generate scores. History is retained even if a specific profile does not use it.

The best matched offering represents its programme; no prediction transfers to another campus. Strong precedes Developing, then Preparation priority. Tied classes have display order only. Other candidates remain unranked; post-SPM references are spread across route types before filling more slots. ICT's first page included no predicted post-SPM options. CCCCC and EEEEE produced Developing and Preparation priority respectively on the predicted first-page examples, not forced changes within ties. The relative revision prompt highlights the weakest recorded related subjects if grades differ; structured SPM alternatives can guide reference-only revision. No admission test is performed. Some groups have no sourced career examples, including demo C; show the unavailable message.

## Executed checks

- Node: 369/369. Python: 158/158 across eleven scripts, including historical preservation. Production build passed with a bundle-size warning (>500 kB).
- Browser suite: six passed, isolated test gated; ran that seventh test separately and it passed. Includes admin coverage inspection, opt-in/off, ties, mobile, older course workflows, authenticated persistence and access denial for a second student. Search now includes full university names, bilingual names and provider codes. Tested searches for name, official code, university code/name, campus and no matches. Tested Next options and reopening page two.
- Additional [Edge journey](../../scripts/validate-student-5j.mjs): registered a fresh synthetic account, logged back in, added grades, submitted 15 answers, opened the assessment roadmap, checked v2 and all five stages, saved, reopened via History and downloaded both PDFs using the actual buttons. Download bytes matched API responses. No console errors, key warnings, failed HTTP responses or uncaught page errors detected on the final journey. An initial test read the review list before navigation finished; now it waits for the submit button before counting all 15.
- Local npm dev startup on 5275/4105 with isolated MySQL succeeded and offered the tree by opt-in. Repeated Save reused the ID, an existing saved snapshot remained equal after downloads, and the second user received 404 for both record and PDF. Only synthetic records were written. The two persistence-test PDFs had ten pages each. Text extraction and sample renders showed grades, stages, campus references, sources and the conditions appendix. Link annotations used HTTPS. Original catalogue text can remain in its source language.
- Checked representative pages at 390/768/1440 px and 73 admission notes at 360/768/1440 px in both languages. Not an exhaustive accessibility, device, external-link or every-admin-form certification. The isolated fixture is not a copy of live student data. Private evidence is not distributed with Git.

## Repeat on the prepared machine

Use the [demo instructions](README.md) for the read-only checks and isolated server. Configure the local Playwright module and Edge, and set EDUPATH_DEMO_ENV to a separate ready synthetic marker for the launcher test. In a second CMD window from the project directory:

```cmd
node --test --test-concurrency=3 tests/node/*.test.js
for /f "delims=" %f in ('rg --files machine_learning -g "test*.py"') do @machine_learning\.venv\Scripts\python.exe "%f"
node --test --test-concurrency=1 tests/browser/*.test.js
node scripts\check-admissions-5i.mjs
set /p "EDUPATH_5C_ISOLATION=Same isolated environment.json path as dev: "
set EDUPATH_ISOLATED_PORTS=true
set EDUPATH_TEST_CATALOGUE_TREE=true
node --test tests/browser/unifiedPersistence.test.js
node scripts\validate-student-5j.mjs
npm run build
node scripts\audit-public-stage.mjs --local-identity-check
```
