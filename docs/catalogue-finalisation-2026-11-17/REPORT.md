# EduPath catalogue finalisation

## Current status — 18 November 2026, Malaysia

The catalogue implementation and non-destructive imports were completed on 17 November. **Reconnected and verified on 18 November:** EduPath now uses Laragon MySQL 8.4.3 on port 3306, with data directory `C:/laragon/data/mysql-8.4/`. Prisma table/column checks and reconnect persistence passed. The live catalogue and browser checks also passed on this instance.

The earlier failure was caused by XAMPP MariaDB occupying port 3306. Its separate database named `edupath` had only 8 programmes and lacked AssessmentAttempt, EducationProvider, ProgrammeOffering, ProgrammeSource, ProgrammeEntryRequirement, PathwayProgrammeRelation and ProgrammeImportLog, causing Prisma P2021. Its data was not migrated, seeded, replaced or deleted. The latest read-only diagnostic in `database-current-diagnostic.json` now identifies the correct Laragon instance.

The user selected Laragon on 3306 and stopped XAMPP. The first recheck found no MySQL listener, so the existing Laragon executable was started with its existing `my.ini`, without initialization or configuration changes. SQL checks confirmed all original tables, 473 programmes (466 across the four universities plus 7 KPM), 1,043 offerings and 7,118 requirement rows. No unrelated service was stopped; `.env` is unchanged. No import, migration, reset or restore was performed during reconnection.

## Verified Laragon catalogue — rechecked 18 November

Counts are unique programmes, not campus offerings. A programme is complete only if at least one **single matched offering** has all required fields.

| University | Total | Complete / student-visible | Incomplete | Repaired to complete | Missing campus | Missing duration | Missing requirements | Confirmed duplicates | Archived | Previously hidden |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| UiTM | 259 | 238 | 21 | 231 | 19 | 3 | 6 | 0 | 0 | 1 |
| UPSI | 67 | 63 | 4 | 0 | 3 | 1 | 4 | 0 | 0 | 0 |
| UTHM | 65 | 61 | 4 | 0 | 3 | 0 | 4 | 1 | 1 | 0 |
| UTM | 75 | 69 | 6 | 11 | 6 | 0 | 1 | 0 | 0 | 0 |
| Total | 466 | 431 | 35 | 242 | 31 | 4 | 15 | 1 | 1 | 1 |

Missing-field totals overlap. They mean no usable field exists on any offering of the excluded programme; incomplete offering combinations are tracked separately. The 35 excluded programmes include the two previously hidden/archived records. Repaired counts use the final validator against the saved original facts and requirements, not the provisional validator's initial counts. Supported structured admission conditions count as actual requirements even when the short excerpt alone is generic. Availability of one route never claims all admission routes are complete or establishes eligibility.

There are **674 complete student-visible offerings**: UiTM 463, UPSI 63, UTHM 67, UTM 81. These include distinct campuses/modes, not duplicate programmes.

## Problems corrected

1. Active-record visibility previously allowed missing campus, duration and programme-specific requirements.
2. Many UiTM campus offerings had campus/duration, but their programme-wide official requirements were stored only on a separate generic offering. Backend display must not combine unrelated modes/sessions opportunistically.
3. UTM full-time foundation campus references lacked their own requirements. The official foundation page establishes the programme and campuses.
4. Part-time UTM diploma durations were missing even though the official 2025/2026 academic guidebook explicitly states them. Full-time values were not substituted.
5. Roadmap fetch failures rendered empty programme cards. They now show a preserved historical reference notice; transient network failures offer retry.
6. University summaries used the base programme duration, which can be null even when an offering has the real duration in metadata. They now expose facts from a complete offering.
7. Old tests asserted that all active/legacy references should be visible. Fixtures and expected visibility were updated to test the requested completeness policy without introducing an intake-approval gate.

## Database changes

- 3,601 new requirement rows on 457 existing campus offerings, matched to the exact university/programme/qualification scope. Existing route/scope rows were skipped, not overwritten.
- 28 missing duration facts for 10 UTM part-time diploma programmes.
- 2 new complete UiTM Jasin campus references, CS251 and CS253, with 24 route/scope requirement rows. The campus evidence is historical educational reference, not a current-intake assertion.
- All 3,493 pre-existing requirement rows and all protected student/account/profile/result/assessment/favourite/recommendation/report records matched their original fingerprints after import and verification.
- No schema changes, migrations, seeds, physical deletes, programme merges or history rewrites.
- Confirmed duplicate UTHM ID 22 remains archived; official ID 326 remains retained. No references were migrated. UiTM ID 24 remains in its pre-existing hidden state.

Each import was previewed, checksum-pinned and rollback-tested, then applied in a transaction with backup validation and student-data assertions. Unique requirement keys and an import-log manifest hash make each import repeat-safe. Do not regenerate or execute import previews as part of application startup.

Original pre-change backup:
`C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-16T20-35-17-780Z.sql`

Size: 26,783,794 bytes. SHA-256: `995952bad21beb0cc3ec1cbcc437d71195092106240637fae54a55604a160c5d`.

The separate 18 November diagnostic backup is of the **wrong XAMPP instance**, only 41,197 bytes. It must not be mistaken for the Laragon catalogue backup. No restore has been performed; restore testing is not claimed.

Correct Laragon post-reconnection backup (18 November, Malaysia):
`C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-17T18-44-56-610Z.sql`

Size: 47,436,264 bytes. SHA-256: `9ef6a7549b51ec3b085d3c62bc27514c5591a64986db238a2321820641c893fe`. Created with `mysqldump --single-transaction`; restore not tested.

## Official evidence

- UiTM e-Syarat: https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat . Reused the already downloaded, extracted and checksum-pinned programme PDFs rather than repeating the full import. Only exact code/award matches were used.
- UTM foundation: https://space.utm.my/foundation/ . The page was fetched again and its actual programme/campus conditions checked.
- UTM diploma guidebook: https://studentdiploma.utmspace.edu.my/wp-content/uploads/2025/07/buku-akademik-2025-_compressed.pdf . Downloaded and extracted all 333 pages. Programme-specification tables identify part-time minimum/maximum years. Semester inconsistencies are retained in evidence rather than silently corrected.
- UiTM Jasin: https://melaka.uitm.edu.my/index.php/en/component/content/category/12-en-gb/147-kampus-jasin/205-pengenalan-kampus?Itemid=102 . Explicit full-time CS251/CS253 campus listing, not a general footer address.

`remaining-review.json` explains each of the 35 excluded programmes, existing relationship checks, source URLs and retained evidence. Research reused earlier inspected sources and targeted follow-ups; it is not represented as a fresh exhaustive internet search for every award. Unsupported code mappings, mismatched award links, office addresses and fabricated thresholds were not used to fill gaps.

## Display and administration

- Shared validator: valid name/university, actual campus, meaningful duration, applicable official-source admission conditions on the same offering and qualification route.
- Rejects null/blank/placeholders, homepages, generic disclaimers and mismatched codes/sessions. Actual structured grades/CGPA/MUET conditions remain usable.
- Applied before student pagination on courses, catalogue and entry-requirement APIs, university summaries, new favourites selection and new Decision Tree candidate pools. Existing history/favourites stay stored unchanged.
- Admin retains original records and existing editors. Offering cards show computed VISIBLE / INCOMPLETE / HIDDEN / ARCHIVED, a field checklist and visibility filter. Legacy programmes without offerings remain accessible through Manage Degree Programmes.
- Completing missing fields automatically makes an otherwise active offering eligible for display; no intake approval or bulk VERIFIED status change.
- The Decision Tree scoring and academic analysis were not modified. Empty catalogue matches show the educational field and a clear no-complete-programme message.
- Existing UI, branding and responsive layout were preserved.

## Test results

### Passed against Laragon on 17 November

- 116 Node unit/regression tests.
- 1,534 HTTP integration assertions, plus authentication/bcrypt, ownership, assessments, classifier, reports/PDFs and uploads. All fixtures rolled back; the full database fingerprint matched after reconnecting.
- Exhaustive live-catalogue check: 1,159 requests, every one of 674 visible offerings compared across MySQL/list/detail APIs, and every excluded offering checked for HTTP 404.
- 1,348 BM/EN React renders of all complete offerings; exact four fields and stored conditions checked.
- Student catalogue and entry-requirement pagination, university summaries, candidate pools and empty-field handling checked.
- 15 read-only browser cases at widths 360, 768 and 1440, covering all four Universities sections and Roadmap. No page runtime errors or horizontal overflow. The saved roadmap showed 17 current complete cards and 48 preserved historical notices.
- Production build passed, with the existing large-bundle warning (~843 kB JavaScript).
- CSV: 466 rows, ten requested columns; Artifact Tool inspection and CSV round-trip verified.

### Current recheck on 18 November

- **Passed:** `npm run db:check`, all expected tables/columns and reconnect persistence on Laragon MySQL 8.4.3.
- **Passed:** renewed audit confirms the 431 complete programmes / 674 complete offerings shown above.
- **Passed:** live-catalogue verifier, 1,159 requests and 1,348 BM/EN React renders; all 3,493 pre-existing requirements and protected student data unchanged.
- **Passed:** 16 browser cases, including all four university sections and Roadmap at 360/768/1440 widths, plus the Admin missing-field checklist and INCOMPLETE filter. Zero page errors, horizontal overflow or database writes.
- **Passed:** rerun of all 116 unit/regression tests and production build (existing bundle-size warning only).
- **Passed:** rerun of 1,534 HTTP integration assertions plus classifier, bcrypt, ownership, PDFs, uploads and database checks. All temporary fixtures rolled back and the existing-record fingerprint matched after reconnect. Output saved in `tmp/catalogue-integration-recheck.log`; unit/build outputs in `tmp/catalogue-unit-recheck.log` and `tmp/catalogue-build-recheck.log`.
- The earlier P2021 and browser timeout were resolved by using the correct database instance, not by rebuilding tables or suppressing errors.

### Remaining limitations

- 35 programmes remain excluded from student catalogue display because of incomplete supported facts or pre-existing hidden/archive status. Records and historical references remain intact; see `remaining-review.json`.
- MySQL starts successfully but reports existing nonfatal warnings for a missing `component_reference_cache.dll` and insecure `secure-file-priv`. No system-component or security configuration changes were made in this task.
- The production bundle-size warning remains; no design or dependency overhaul was attempted.

## Files added or modified

Application:

- `shared/catalogueCompleteness.js`
- `server/catalogue.js`
- `server/catalogueRoutes.js`
- `server/courseDetails.js`
- `server/universityCatalogue.js`
- `server/requirementRoutes.js`
- `server/requirementSchema.js`
- `server/index.js`
- `src/StudentProgrammeCard.jsx`
- `src/ProgrammeCatalogue.jsx`
- `src/EducationRoadmap.jsx`

Audit, repair and verification:

- `scripts/audit-clean-catalogue.js`
- `scripts/inspect-catalogue-completeness.js`
- `scripts/prepare-complete-catalogue.js`
- `scripts/extract-finalisation-pdfs.py`
- `scripts/prepare-utm-parttime-durations.js`
- `scripts/prepare-jasin-references.js`
- `scripts/verify-complete-catalogue.js`
- `scripts/test-complete-catalogue-browser.js`
- `scripts/review-catalogue-exclusions.js`
- `scripts/diagnose-catalogue-database.js`
- `scripts/current-catalogue-integration-cases.js`
- `scripts/reference-admin-integration-cases.js`
- `scripts/course-details-integration-cases.js`
- `scripts/approval-integration-cases.js`
- `scripts/catalogue-integration-cases.js`
- `scripts/requirements-integration-cases.js`
- `tests/node/catalogueCompleteness.test.js`
- `tests/node/catalogue.test.js`
- `tests/node/courseDetails.test.js`
- `tests/node/universityCatalogue.test.js`

Generated evidence/results: this directory, the three `docs/catalogue-cleanup/finalisation-*` result sets, extracted official sources under `tmp`, and the production `dist` output. No package changes or `.env` changes.

## Run and verify with Laragon MySQL

```powershell
cd C:\laragon\www\EduPath
npm run db:check
npm run dev
```

Start only one dev process; ports 5173 and 4000 are already in use while the current services run. Do not start a second copy.

```powershell
npm test
npm run test:integration
npm run build
node scripts/audit-clean-catalogue.js
node scripts/verify-complete-catalogue.js
$env:EDUPATH_PLAYWRIGHT_MODULE='C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
node scripts/test-complete-catalogue-browser.js
```

Verified URLs: http://edupath.test:8080 , http://localhost:5173 , http://localhost:4000/api/health , http://edupath.test:8080/api/health . The live verifier confirms the domain serves the React frontend. Keep Laragon MySQL on 3306; do not simultaneously start XAMPP MySQL on that port.

Reconnection commands (executed once, only after confirming port 3306 was free):

```powershell
Start-Process -FilePath 'C:/laragon/bin/mysql/mysql-8.4.3-winx64/bin/mysqld.exe' -ArgumentList '--defaults-file=C:/laragon/bin/mysql/mysql-8.4.3-winx64/my.ini','--console' -WorkingDirectory 'C:/laragon/bin/mysql/mysql-8.4.3-winx64' -WindowStyle Hidden -RedirectStandardOutput 'C:/laragon/www/EduPath/tmp/mysql-laragon-startup.out.log' -RedirectStandardError 'C:/laragon/www/EduPath/tmp/mysql-laragon-startup.err.log' -PassThru
node scripts/diagnose-catalogue-database.js
npm run db:check
node scripts/backup-database.js
node scripts/audit-clean-catalogue.js
node scripts/verify-complete-catalogue.js
$env:EDUPATH_PLAYWRIGHT_MODULE='C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
node scripts/test-complete-catalogue-browser.js
npm run test:integration
```
