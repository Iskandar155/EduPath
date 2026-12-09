# Entry Requirements implementation and coverage report

Date: 24 October 2026. Existing EduPath UI, student data and Decision Tree retained.

## Delivery status

The management, versioning, import, rule-checking and planning integration are implemented. **Official-data coverage is incomplete; this is not a completed admissions database.** All imported requirement sets are explicitly PARTIAL. A verified clause/source does not establish complete programme eligibility or an open intake.

423 catalogue programmes were inventoried (431 total including 8 untouched legacy programmes), with 424 offerings. 21 catalogue programmes have at least one requirement record; 402 have none. Only 15 programmes have any verified requirement record. Inventory checking is not a claim that all 423 programmes' admission conditions were researched and verified.

| Provider | Catalogue programmes | Programmes with any requirements | Requirement records | Verified records | Pending records |
|---|---:|---:|---:|---:|---:|
| UiTM | 217 | 1 | 1 | 0 | 1 |
| UPSI | 63 | 0 | 0 | 0 | 0 |
| UTHM | 64 | 7 | 7 | 7 | 0 |
| UTM | 72 | 6 | 20 | 20 | 0 |
| KPM | 7 | 7 | 11 | 6 | 5 |
| Total | 423 | 21 | 39 | 33 | 6 |

Of the 33 verified records, 19 are explicit-session 2026/2027 UTM bachelor routes; 14 are undated official-policy records and are labelled accordingly. None of the undated policies proves a current intake is open.

Detailed missing-programme inventory and before/after student-data fingerprint: `docs/entry-requirements-coverage.json`.

## Implemented behaviour

- Administrator programme/code search, institution/level/route/status filters, missing requirements, add/edit, verification, OUTDATED status, source details and version history.
- Existing verified records require explicit replacement confirmation and a matching version. Stale edits/previews return 409 rather than overwriting newer data.
- JSON/CSV imports require a dry-run preview bound to current database versions. Import is insert-only, idempotent, and audited. Programme/provider/code/session must match.
- Official PDF extraction is read-only and semi-automated: extract, inspect the original layout, review/normalize manually, then preview. Image-only pages and non-PDF error pages are flagged, not fabricated. Source pins detect changed inputs before preparing a fresh import.
- Recursive AND/OR/minimum-count groups; qualification-specific grades; credit/subject counts and exclusions; CGPA; scale-aware MUET; qualification type; manual checks for interviews, recognition, citizenship and other conditions that cannot safely be automatically evaluated.
- Missing/ambiguous results produce UNKNOWN, not pass. Form 3 results are used only for preparation targets, never university admission eligibility.
- Existing Decision Tree selects fields/pathways. The separate requirements system reads MySQL programme prerequisites and the authenticated student's currently saved subjects. It does not rewrite historical recommendations.
- Existing roadmap programme cards show detailed prerequisites/source links. The catalogue's Entry requirements tab also provides explicitly non-personalised reference access to pending/undated policies.
- BM/EN interface labels and explanatory warnings; official names and source wording are preserved rather than invented translations.
- STPM is a KPM pre-university level, not a university degree. Progression administration accepts STPM with the same verified-prerequisite safeguards as other pre-university routes. No unsupported programme-to-programme links were inserted.

## Database changes

No new models, schema changes or migrations in this task. Reused existing ProgrammeEntryRequirement conditions JSON, ProgrammeOffering, ProgrammeSource and ProgrammeImportLog. Qualification routes, nested subject groups and conditions are validated structured JSON, not new relational tables. Full before/after requirement versions are retained in audit logs.

Inserted two Form 6 programme/offerings (STEM and Social Sciences, no invented official codes), 39 requirement records and their audit/source-related records. Existing accounts, grades, assessments, recommendations, reports and favourites were not overwritten. No reset, destructive migration or seed was run.

Original 422-row programme manifest still previews as 422 MATCH, zero updates/new rows; the previous 56 approved UTM identity enrichments retain their IDs.

## Official sources reviewed

- UTM 2026/2027 admission book, pages 40, 42, 44–46: https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf
  Five computing bachelor programmes, STPM/Matriculation/Foundation routes; four reviewed Diploma routes. General university requirements remain additional manual checks; the sets are not complete admission decisions.
- UTM Foundation: https://space.utm.my/foundation/ — one SPM record retaining alternative branches; undated policy.
- UTHM: https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma — seven individual programme pages (civil, electrical, mechanical, IT, animation, chemical engineering technology, applied science). Individual source URLs are retained per record; seven distinct SPM rule sets, undated policies. APEL alternatives were not imported as SPM conditions.
- KPM Matriculation brochure: https://www.moe.gov.my/storage/files/shares/Bahagian%20dan%20Unit/Bahagian%20Matrikulasi/Program%20Matrikulasi%2013022025.pdf — five stream records remain PENDING because this 2025 document does not verify the current session. Science's two-/four-semester alternatives remain separate rule branches.
- KPM Form 6: https://www.moe.gov.my/index.php/syarat-kemasukan — general and stream-specific policies, kept separate.
- MPM STPM 2026 regulations: https://mpmweb.mpm.edu.my/images/dokumen/calon-peperiksaan/stpm/Peraturan_dan_skema/Peraturan_dan_Skema_STPM_2026_FINAL_752026.pdf — subject-selection conditions; no assumption that every centre offers the same package. Six Form 6 records total: general, stream-specific and subject-selection for each of two streams.
- UiTM Law Foundation PI005: https://asasi.uitm.edu.my/index.php/about-us/law-foundation — one PENDING record. The undated page and differing subject exclusions need clarification before verification.

Evidence review used PDF visual inspection as well as text extraction. Source document hashes/pages/titles, short recorded official excerpts, structured conditions and original links are retained. The database does not reproduce full copyrighted admission books. Full general conditions and omitted routes must still be read at the official source.

## Missing data and remaining limitations

- 402 catalogue programmes still have no requirements. The other 21 have partial coverage, not all qualification routes/general conditions. Missing records are explicitly shown as unverified, never treated as no conditions.
- UPSI's linked 2026 brochure returned HTML rather than a valid PDF in the local download; no guessed UPSI rules were imported. A valid current official document is needed. UiTM's inaccessible/undated sources and current KPM Matriculation session also need verification.
- Remaining UTM/UTHM/UiTM programme-by-programme extraction and review are unfinished; not all omissions are caused by inaccessible sources.
- No verified programme-to-programme progression links were added. A general admission route is not proof of progression from every particular foundation/diploma.
- Duration/module/campus details remain absent where not populated from reviewed evidence; no guessed values.
- Advanced structured-rule editing uses validated JSON, not a visual rule builder. Updating an academic session uses a new catalogue offering/import to retain old session history.
- Manual conditions (interviews, citizenship, age exceptions, accreditation, MUET validity period, etc.) remain explicit manual review. Numeric MUET CEFR bands 1–5 are supported; a 5+ value is not automatically evaluated. Unknown scales/values fail safely.
- Historical versions are retained in logs; history UI currently displays the latest 100 offering events. No hard-delete or automatic rollback-to-old-version action.
- Vite reports an existing large-bundle warning (~816 kB JS). This is not a build failure.
- Laragon/MySQL service or laptop restart was not performed. Persistence was checked after a fresh Prisma disconnect/reconnect, not an OS restart.

## Files added / modified

Application:

- `shared/entryRequirements.js` — separate three-valued rule engine and planning targets.
- `shared/requirementImport.js` — strict JSON/quoted CSV parser.
- `server/requirementSchema.js` — structured-rule, provenance and source validation.
- `server/requirements.js` — matching, insert-only preview/import, optimistic versioning/audit.
- `server/requirementRoutes.js` — protected student/admin endpoints and filtered planning.
- `server/catalogue.js` — reuse validator, STPM level, saved-academic integration.
- `server/catalogueRoutes.js` — register requirement routes and allow validated STPM progression.
- `server/assessmentRoutes.js`, `server/index.js` — pass saved academic results into programme preparation.
- `src/EntryRequirements.jsx` — bilingual admin/student management and rule details.
- `src/ProgrammeCatalogue.jsx` — requirements tab, enriched cards and access from existing admin controls.
- `src/catalogue.css` — scoped responsive styles.
- `src/App.jsx` — move existing catalogue import to the top; no redesign.

Data/tooling/testing:

- `prisma/import-requirements.js`
- `prisma/data/entry-requirements-reviewed.json`
- `prisma/data/form6-official-policy.json`
- `prisma/data/requirement-source-pins.json`
- `scripts/prepare-entry-requirements.js`
- `scripts/extract-requirement-pdf.py`
- `scripts/audit-entry-requirements.js`
- `scripts/requirements-integration-cases.js`
- `scripts/catalogue-integration-cases.js`
- `scripts/test-integration.js`
- `scripts/preview-academic-tests.js` — optional rollback-only administrator browser fixture.
- `tests/node/entryRequirements.test.js`
- `docs/entry-requirements-coverage.json`, this report, new `docs/screenshots/entry-requirements-*.png` QA evidence.
- Production build output regenerated under `dist/`; downloaded evidence/rendered review pages remain under `tmp/pdfs/`.

## Verification

- Unit suite: 47 passed, 0 failed. Integration: 272 HTTP assertions plus classifier, bcrypt, ownership, PDF, uploads and database checks passed. Vite production build passed (large-bundle warning only).
- Prisma schema validates; original UTM enrichment verification passes with no writes.
- Integration covers unauthenticated 401, student/admin 403, ownership, valid/invalid rules, stale previews/edits, insert-only repeat imports, replacement confirmation, version history, route filters and existing assessment/Decision Tree functionality.
- Real-MySQL integration and browser fixtures run in transactions that are explicitly rolled back. Whole-database fingerprints match after reconnect; temporary users and fixture requirements are not retained.
- Browser: student/admin login, roadmap access, programme-code search, qualification-route filter, UTM requirements rendering, current saved Form 3 grade display, BM/EN switch, administrator add/save/history. Browser console recorded no application errors during these checks.
- 390×844 mobile override: controls/rules remain usable, document width equals scroll width (no horizontal overflow). Viewport reset afterwards. This does not claim every device/browser was tested.
- Final browser-driven route-target mismatch was fixed with an integration regression assertion. The backend fix was tested by the subsequent HTTP suite, not a second browser session.

## Run locally

Start MySQL in Laragon, then in PowerShell:

```powershell
Set-Location C:\laragon\www\EduPath
npm run dev
```

Frontend: http://localhost:5173 ; backend health: http://localhost:4000/api/health . Existing reverse-proxy configuration was not modified by this task.

Final live HTTP checks returned 200 for both URLs above and http://edupath.test:8080 plus http://edupath.test:8080/api/health. Frontend responses contain the React entry point; both health responses report database connected. This task did not separately retest proxy WebSocket/HMR, although HMR worked in the isolated Vite browser QA server.

Administrator: Verified Programme Catalogue → Entry requirements. Student: Education Roadmap → Entry requirements.

Useful non-destructive commands:

```powershell
npx prisma validate
npm test
npm run test:integration
npm run build
node scripts/verify-utm-enrichment.js
node scripts/audit-entry-requirements.js
node prisma/import-requirements.js
node scripts/preview-academic-tests.js --history --admin
python scripts/extract-requirement-pdf.py tmp/pdfs/utm-requirements.pdf --pages 40,42,44,45,46
```

The optional Python extraction needs `pypdf`. It prints reviewed-page candidates only; it never imports or verifies them automatically. Browser QA is optional and stops/rolls back on Enter or after 15 minutes. Do not run simultaneous write tests while fingerprinting.

### Applied commands (already completed; do not replay blindly)

Dry-runs were displayed before each insert-only import:

```powershell
node prisma/import-programmes.js --file=prisma/data/form6-official-policy.json
node prisma/import-programmes.js --file=prisma/data/form6-official-policy.json --apply=e9087e9383ff911f75ddcd62ae240e767280f508b69e6a2df9a2b4d935ce8c2f
node prisma/import-requirements.js
node prisma/import-requirements.js --apply=173eb882ffc6d2cfbf313eb31aeae457b3f228865b4fe02c57862651b913ece2
```

The first inserted two offerings; the second inserted 39 requirement records. A subsequent requirement preview showed NEW 0, MATCH 39, replacement approvals 0, duplicates 0. Future manifests require a fresh dry-run hash and separate explicit approval for any replacement of verified records.
