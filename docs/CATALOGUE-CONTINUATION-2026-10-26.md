# EduPath university catalogue — 26 October 2026

## Outcome and limits

This continuation applied real MySQL updates and repaired catalogue publication consistency without rebuilding the application or changing its schema. **It is not a completed all-programme/all-prerequisite dataset.** Current-session evidence and complete admission requirements remain unavailable or unreviewed for many records. Missing facts are not invented.

The user's explicit approvals were applied to 57 UTM offerings, 21 new UTHM session offerings, and official code/faculty enrichment for 61 UTHM programme identities. The earlier approval of 217 UiTM offerings remains valid. All student/assessment/recommendation/report records were preserved.

## Counts from MySQL

Eight legacy non-catalogue programmes and seven separate KPM pathways are excluded from this university table.

| University | Sourced programme identities | Foundation | Diploma | Bachelor | Offerings | Approved identities | Approved offerings | Pending offerings |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| UiTM | 256 | 5 | 82 | 169 | 256 | 217 | 217 | 39 |
| UPSI | 64 | 0 | 14 | 50 | 64 | 0 | 0 | 64 |
| UTHM | 64 | 0 | 7 | 57 | 85 | 21 | 21 | 64 |
| UTM | 74 | 1 | 15 | 58 | 149 | 56 | 57 | 92 |
| Total | **458** | **6** | **118** | **334** | **554** | **294** | **295** | **259** |

- At least 458 sourced identities are represented in MySQL; the full universe of all official faculties, modes, campuses and specializations has not been proven complete. Do not add overlapping directory/offerings counts as new programmes.
- New identities in this continuation: **0**. New session offerings: **21**, reusing existing UTHM programme IDs. Cumulative expansion since the previous 416-identity baseline: **42 identities**. Cumulative new offerings from the expansion batches: **137** (116 earlier + 21 now).
- Unverified programme identity statuses among these 458: **0**. This is NOT a statement that their prerequisites or current availability are verified. There are **259 unverified-session offerings**, all pending display review, and **164 identities without an approved offering**.
- All 458 identities still have at least one optional-information gap or incomplete admission coverage. Record-level gaps are in `catalogue-completeness-audit.json`.
- Duplicate non-null official code + provider + level groups: **0**. Semantic award-name conflicts remain separately flagged.
- Programme/offering source links missing: **0**. Verified university prerequisite rows: UiTM **0**, UPSI **28**, UTHM **7**, UTM **20**. Six verified KPM requirement rows remain separate. A source link is not proof of full prerequisite coverage.

## Research and reconciliation

### UiTM

Rechecked current official Sesi 2 2026/2027 directories: 76 foundation/diploma and 141 bachelor offerings, all 217 previously approved. The e-Syarat directory has 254 code identities; its union with the intake list is 256 existing records, not 471.

Followed **every one of the 254 programme document links** from the official e-Syarat table. Each redirected through afb.my to Google Drive, which returned **HTTP 401** to the research client. No access restriction was bypassed and no document contents were falsely verified. Full per-code referral chains/statuses are saved in `uitm-source-link-audit.json`.

Alternative search found official 2020/2021/2022 documents and part-time requirements. Those were not substituted for current full-time 2026/2027 requirements. Accessible official current copies are needed for further verification. Programme-to-campus distributions remain unverified.

Official sources:

- https://online.uitm.edu.my/diploma.cfm
- https://online.uitm.edu.my/degree.cfm
- https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat

### UTM

Reviewed the complete two-page programme-code/campus list in the official 2026/2027 undergraduate requirements book: **56 identities**. Reconciled these with **57 existing full-time Perdana offerings**. The additional AI offering at Johor Bahru was cross-checked against the university's October 2026 news report confirming delivery at both campuses. No duplicate programme was inserted.

User approved the exact preview in `utm-display-approval-preview.json`; all 57 display approvals were applied. Unknown campus values for other records were NOT filled as a side effect of approval. Full route-specific prerequisites, duration/credit facts and the newer part-time/IDP session evidence are not complete.

Official sources:

- https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf
- https://admission.utm.my/wp-content/uploads/sites/461/2026/03/10032026-PANDUAN-KEMASUKAN-KE-PROGRAM-SARJANA-MUDA-PERDANA-UTM-SEMESTER-I-SESI-20262027-1.pdf
- https://news.utm.my/2026/10/utm-terima-4506-mahasiswa-baharu-perkukuh-nilai-adab-dan-kebolehpasaran-graduan/
- Earlier all-directory batches: https://space.utm.my/diploma-programme/ ; https://space.utm.my/degree-programme/ ; https://space.utm.my/utmidp/

### UTHM

Reviewed the entire official Semester II 2026/2027 intake poster: **22 rows**. Matched **21** to existing programme identities and inserted separate session offerings. **BIK** is held because the poster/book award is Software Engineering whereas the existing directory identity is Computer Science (Software Engineering). No silent rename, merge, duplicate award or deactivation was performed.

The 21 matched offerings were approved after user confirmation. Campus, mode and detailed prerequisites are not stated by the poster, so they were not inferred. Application channel is recorded; application URL/period still require a separate facts enrichment if they are to appear as structured CourseDetails fields rather than source evidence.

Re-reviewed all six list pages of the official 2026 requirements book. With separate user approval, **61 existing programme records** received official codes and faculties. Names, identity keys, campuses, modes, prerequisites, student data and history were unchanged. The **21 previously approved offerings were revalidated atomically** after code/faculty changes; other offerings remain pending. The book's semester-availability caveat was respected.

The web directory has 64 identities versus 62 in the book (7 diplomas + 55 bachelors). BIK, IoT and the older Furniture Design management award need explicit identity/lifecycle review. The indexed 112 prerequisite pages are not claimed fully reviewed or imported.

Official sources:

- https://www.uthm.edu.my/ms/latest-info/permohonan-kemasukan-program-pengajian-sarjana-muda-uthm-semester-ii-sesi-akademik-2026-2027
- https://www.uthm.edu.my/images/intake/Iklan-Pengambilan-Sem-II-Sesi-20262027_15102026.jpg
- https://amo.uthm.edu.my/images/UPKP/2026/BUKU%20-%20Syarat%20Kemasukan%20Penuh%20V3_.pdf
- https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma
- https://study.uthm.edu.my/en/programmes-and-courses/list-of-bachelor-degree

### UPSI

Preserved all 64 sourced identities and the earlier 28 general/specific prerequisite rows for all 14 diplomas. No current-session approvals were fabricated.

Attempted the official 2026 roadshow PDF and January pamphlet. Web retrieval returned 502; a direct download of the roadshow URL returned HTML instead of PDF and was rejected by PDF validation. The admissions homepage also timed out in web retrieval. Search snippets alone were not used to verify programme rows or current offerings.

Official sources/attempted documents:

- https://www.upsi.edu.my/fakulti/?lang=ms
- https://kemasukan.upsi.edu.my/wp-content/uploads/2026/07/SYARAT-DIPLOMA.pdf
- https://kemasukan.upsi.edu.my/wp-content/uploads/2026/03/Slide_Jerayawara_2026.pdf
- https://kemasukan.upsi.edu.my/wp-content/uploads/2026/01/pamplet_2026.pdf

## Bugs repaired and implementation

1. `/api/courses` correctly enforced approval, but older `/api/universities`, `/api/universities/:code` and student favourites still returned all active programme rows, including unapproved/legacy records. Added a shared publication filter for **student responses**, preserving admin visibility and university metadata.
2. Programme counts now distinguish distinct identities from campus/session offerings. A two-campus programme counts once as a programme and twice as offerings.
3. CourseDetails now exposes the separate official **code/identity source**, rather than showing only the intake-list source when those documents differ. The same component remains shared by Universities and Roadmap.
4. Integration tests previously approved fixture rows before testing pagination, which could hide a genuinely empty real published catalogue. New pre-fixture tests verify every currently persisted approved offering and its detail route, programme code/name, prerequisite visibility, search, all pages, university lists/detail/favourites and student approval denial.
5. Removed a hardcoded test assumption that UTHM must always have zero approved offerings. Expected results now come from the validated persisted set.
6. Added safe reviewed manifests, source-link auditing, explicit enrichment/approval previews, backup verification, atomic revalidation and provenance logs. No UI redesign, database reset, seed, migration, schema edit or destructive operation was performed.

## Database writes and safety

- Inserted 21 new UTHM `ProgrammeOffering` rows; existing programme IDs reused.
- Added 57 UTM and 21 UTHM display approvals in existing programme JSON metadata.
- Updated only `officialCode`, `faculty`, identity-evidence metadata and edit timestamps on 61 UTHM identities, with 21 approved offerings revalidated in the same transaction.
- Added source/import/approval audit logs. No existing prerequisites were replaced.
- Student, profile, academic results, answers, attempts, recommendations, favourites and reports fingerprint remains `c681d257ccf7e7c00a039498d07df20a0fb8ae00282da1119e4dd68d96aba7c8`.
- SQL backups are private and outside the web root at `C:\Users\user\AppData\Local\EduPath\backups`.
- Backup files: `edupath-2026-10-26T06-29-55-049Z.sql`, `edupath-2026-10-26T06-34-03-056Z.sql`, `edupath-2026-10-26T06-38-47-294Z.sql`, each with a checksum receipt. Restore has NOT been tested.

## Test results

| Test | Result |
|---|---|
| Node unit tests | PASS: 63 |
| Real MySQL/HTTP integration | PASS: 689 HTTP assertions plus classifier, bcrypt, ownership, PDF, upload and persistence checks |
| Current catalogue before fixture approvals | PASS: UiTM 217/19 pages; UTM 57/5 pages; UTHM 21/2 pages; UPSI 0 with pending message |
| Every persisted approved detail endpoint | PASS: all 295 offerings, expected names/codes and verified-only requirements |
| University list/detail/favourites approval consistency | PASS |
| Unauthorized student approval/update | PASS: 403 |
| Unverified/stale/missing-confirmation bulk updates | PASS: rejected |
| Identity enrichment / programme ID retention | PASS: 61 updated, 21 revalidated; source records retained |
| UTHM import rerun after enrichment | PASS: 21 MATCH, 0 NEW, 0 updates, 0 duplicates |
| Database records after test rollback/reconnect | PASS: unchanged full-database fingerprint |
| Protected student records after actual writes | PASS: unchanged protected fingerprint |
| Vite production build | PASS; existing ~842 KB chunk warning |
| Prisma schema validation | PASS; existing package.json config deprecation warning |
| localhost frontend/API health | PASS: 200, React/Vite and MySQL connected |
| edupath.test:8080 frontend/API health | PASS: 200 on recheck; one initial 5-second frontend request timed out during concurrent build |
| New UI browser click-through / mobile visual regression | NOT TESTED in this continuation |
| Full Laragon/laptop restart | NOT TESTED; database reconnect tested |
| SQL backup restore | NOT TESTED |
| Full content correctness for every admission route | NOT COMPLETE; missing/unreviewed requirements explicitly flagged |

## Files added/modified in this continuation

Application:

- `server/universityCatalogue.js` (new)
- `server/index.js`
- `server/courseDetails.js`
- `src/UniversityCourses.jsx`
- `src/CourseDetails.jsx`

Tools/tests:

- `scripts/current-catalogue-integration-cases.js` (new)
- `scripts/test-integration.js`
- `scripts/course-details-integration-cases.js`
- `scripts/prepare-utm-display-approval.js` (new)
- `scripts/prepare-uthm-current-intake.js` (new)
- `scripts/prepare-uthm-display-approval.js` (new)
- `scripts/enrich-uthm-identities.js` (new)
- `scripts/verify-uthm-identities.js` (new, read-only post-commit check)
- `scripts/audit-uitm-source-links.js` (new)
- `scripts/audit-university-completeness.js`
- `tests/node/universityCatalogue.test.js` (new)
- `tests/node/catalogueExpansion.test.js`

Data/evidence/reports:

- `prisma/data/uthm-current-intake-reviewed.json`
- `docs/utm-display-approval-preview.json`
- `docs/uthm-current-intake-review.json`
- `docs/uthm-current-intake-batch-preview.json`
- `docs/uthm-current-intake-batch-result.json`
- `docs/uthm-current-intake-repeat-preview.json`
- `docs/uthm-display-approval-preview.json`
- `docs/uthm-code-faculty-preview.json`
- `docs/uthm-code-faculty-result.json`
- `docs/uitm-source-link-audit.json`
- `docs/catalogue-completeness-audit.json`
- `docs/CATALOGUE-EXPANSION-2026-10-25.md` (stale approval status corrected)
- This report; `dist/` regenerated. Research downloads retained under `tmp/pdfs/`.

## Exact commands and local URLs

Run normally (start Laragon MySQL/Nginx first; avoid a duplicate existing dev server):

```powershell
cd C:\laragon\www\EduPath
npm run dev
```

Verification commands used:

```powershell
npm test
npm run test:integration
npm run build
npx prisma validate
node scripts/audit-university-completeness.js
node scripts/verify-uthm-identities.js
node scripts/audit-uitm-source-links.js
node prisma/import-all-university-programmes.js --file=prisma/data/uthm-current-intake-reviewed.json --out=docs/uthm-current-intake-repeat
```

Reviewed preparation and backup commands used:

```powershell
node scripts/prepare-utm-display-approval.js
node scripts/prepare-uthm-current-intake.js
node scripts/prepare-uthm-display-approval.js
node scripts/enrich-uthm-identities.js
node scripts/backup-database.js
```

Applied commands below are historical receipts, **not commands to replay** against changed records:

```powershell
node scripts/approve-catalogue-display.js --preview=docs/utm-display-approval-preview.json --apply-approved=828a9641520f27927a4d698cfafbf07e8e70f4933e0aadd7a9e248030ba4ae06 --backup="C:\Users\user\AppData\Local\EduPath\backups\edupath-2026-10-26T06-29-55-049Z.sql.receipt.json"
node prisma/import-all-university-programmes.js --file=prisma/data/uthm-current-intake-reviewed.json --out=docs/uthm-current-intake-batch --apply-insert-only=2014091ed39fed49876369c567aa9122777d3e0dc7d56f39a06f207ac95638d3 --backup="C:\Users\user\AppData\Local\EduPath\backups\edupath-2026-10-26T06-29-55-049Z.sql.receipt.json"
node scripts/approve-catalogue-display.js --preview=docs/uthm-display-approval-preview.json --apply-approved=c847d631a15b7d5b567c56d434bd67a8f2f72c304befdbfbe2a5431c53fd7424 --backup="C:\Users\user\AppData\Local\EduPath\backups\edupath-2026-10-26T06-34-03-056Z.sql.receipt.json"
node scripts/enrich-uthm-identities.js --apply-approved=997465d1e143988141c8486f0e647622d7c5a5d8987fb92829f8a7b1b361376d --backup="C:\Users\user\AppData\Local\EduPath\backups\edupath-2026-10-26T06-38-47-294Z.sql.receipt.json"
```

URLs: http://edupath.test:8080 ; http://edupath.test:8080/api/health ; http://localhost:5173 ; http://localhost:4000/api/health . No Windows Administrator step is needed for the catalogue changes.

## Remaining work (not claimed complete)

1. Obtain accessible current UiTM prerequisite documents; retain official referral chains for externally hosted copies. Finish all route-specific conditions and campus distributions.
2. Obtain a readable UPSI current-session programme list before approving current offerings; complete bachelor prerequisites and campus verification.
3. Finish full UTHM/UTM prerequisite-page review and per-route AND/OR modelling. Indexed text alone is not verified admission logic.
4. Resolve BIK and the two UTMSPACE part-time award-name differences, plus UTHM directory/book discrepancies, with explicit identity evidence and permission before changing records.
5. Enrich remaining verified duration, credits, application fields, campus/mode facts and relevant recommendation classifications using reviewed sources and separate update approval.
6. Verify current KPM Matriculation/STPM sessions and supported progression links separately; they remain government pathways, not university programme identities.
7. Complete browser UI/mobile QA, restart persistence test and backup restore in a separate safe environment. Admin full standalone campus/faculty CRUD and all import-report detail interactions have not been demonstrated as complete; existing reviewed JSON/fact editing remains available.
