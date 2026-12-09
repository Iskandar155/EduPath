# EduPath catalogue expansion — 25 October 2026

Historical batch report. **Superseded status (26 October 2026):** 217 UiTM, 57 UTM and 21 UTHM offerings are now approved; 61 UTHM identities have approved code/faculty enrichment. See `CATALOGUE-CONTINUATION-2026-10-26.md` and the current completeness audit. Comprehensive prerequisites and all-campus/session coverage remain incomplete; no claim of 100% coverage.

## Database results

Counts exclude eight legacy non-catalogue programmes and seven separate KPM pathways.

| Provider | Sourced programme identities in MySQL | Foundation | Diploma | Bachelor | Offerings | New identities this task |
|---|---:|---:|---:|---:|---:|---:|
| UiTM | 256 | 5 | 82 | 169 | 256 | 39 |
| UPSI | 64 | 0 | 14 | 50 | 64 | 1 |
| UTHM | 64 | 0 | 7 | 57 | 64 | 0 |
| UTM | 74 | 1 | 15 | 58 | 149 | 2 |
| Total | 458 | 6 | 118 | 334 | 533 | 42 |

- Imported this task: 42 programme identities, 116 offerings, 28 UPSI requirement records. Existing records were not replaced or deleted. Requirement insertion advances the containing offering's edit timestamp for concurrency protection.
- Official discovery: at least these 458 distinct sourced identities are represented. Do NOT add raw directory counts together: part-time/IDP/campus entries and bilingual names overlap. Two UTMSPACE award-name variants and UTHM BIK still need identity review.
- 274 offerings have a verified academic session (217 UiTM, 57 UTM). 259 university offerings do not. Identity verification is NOT proof of current availability.
- The initial approval stage was subsequently completed with explicit user approval: 217 UiTM offerings. The next continuation added 57 UTM and 21 UTHM display approvals. Current student lists are populated; old snapshots/history remain intact.
- All 458 identities have at least one incomplete optional field or incomplete prerequisite coverage. This does not invalidate verified identity. It does prevent any claim of a complete admissions dataset.
- Missing source links: 0. Duplicate non-null official code + provider + level groups: 0. This is not proof that all semantic duplicates have been resolved.
- Verified university requirement rows: UiTM 0; UPSI 28; UTHM 7; UTM 20. Complete admission coverage is not claimed. Six verified KPM requirement rows remain separate.

Machine-readable record-level gaps: `docs/catalogue-completeness-audit.json`.

## Discovery and verification

### UiTM

- Fresh intake directories reconciled all 76 foundation/diploma and 141 degree rows against published badges: 217 Sesi 2 2026/2027 offerings.
- e-Syarat yielded 254 programme-code identities across its faculty tables, including foundation and dual-degree entries. The union with existing intake identities is 256, not 217 + 254.
- All 39 missing code identities were inserted. Their sessions are unknown; they were not marked active verified offerings.
- Individual linked prerequisites, campus distribution, credits, descriptions and application facts remain incomplete. Short-link destinations must be independently checked; they were not treated as official requirement evidence merely because a link exists.

Sources:

- https://online.uitm.edu.my/diploma.cfm
- https://online.uitm.edu.my/degree.cfm
- https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat

### UPSI

- Existing all-faculty directory: 63 identities. Reviewed every page of the six-page official 2026 diploma requirements document: 14 diploma programmes.
- Added missing Diploma Bahasa Etnik (UA4222001 / A2151).
- Added general and programme-specific SPM requirements for all 14 diplomas (28 rows). Exact condition text, source hash, printed page and manual-review conditions are stored.
- Complex sports/language/portfolio/subject-alternative conditions remain manual checks, not invented automatic eligibility. Sports also describes a pre-diploma alternative; splitting all OTHER-route conditions is still pending. Existing schema supports it.
- Document says 2026, not an explicit 2026/2027 intake. Requirement evidence is labelled policy without a specific academic session; current offering approval remains pending.
- Bachelor prerequisites and definitive campus/intake coverage are unfinished.

Sources:

- https://www.upsi.edu.my/fakulti/?lang=ms
- https://kemasukan.upsi.edu.my/wp-content/uploads/2026/07/SYARAT-DIPLOMA.pdf
- January pamphlet URL returned a web-tool 502: https://kemasukan.upsi.edu.my/wp-content/uploads/2026/01/pamplet_2026.pdf

### UTHM

- Reconciled existing web directory: seven diplomas and 57 bachelors.
- Downloaded and indexed the 146-page official requirements book; visually checked all six programme-list pages. It contains seven diplomas and 55 bachelors.
- 61 identities have an explicit proposed code/faculty/campus mapping in `docs/uthm-identity-enrichment-preview.json`. This is a preview only: no existing UTHM record was updated.
- BIK is titled Software Engineering in the book versus Computer Science (Software Engineering) in the website. Do not silently merge, rename or insert a duplicate.
- IoT and the older Furniture Design management award need separate review; no deactivation was performed.
- The book explicitly says offerings depend on faculty semester. It does not justify marking all its programmes active for the current intake.
- 112 prerequisite pages were indexed for further review, NOT blindly imported as verified structured rules.
- A current Semester II 2026/2027 announcement and programme-list image were located; the image list still needs full programme matching before creating session-verified offerings.

Sources:

- https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma
- https://study.uthm.edu.my/en/programmes-and-courses/list-of-bachelor-degree
- https://amo.uthm.edu.my/index.php/kemasukan/warganegara/senarai-dan-syarat-program
- https://amo.uthm.edu.my/images/UPKP/2026/BUKU%20-%20Syarat%20Kemasukan%20Penuh%20V3_.pdf
- https://www.uthm.edu.my/en/latest-info/permohonan-kemasukan-program-pengajian-sarjana-muda-uthm-semester-ii-sesi-akademik-2026-2027

### UTM / UTMSPACE

- Preserved the previously reviewed 56 bachelor codes and original programme IDs.
- Reviewed all eight unique part-time diploma listings, 30 part-time bachelor listings and 40 IDP offering listings.
- Inserted 76 separate offerings after explicit bilingual identity reconciliation, reusing existing programmes where matched. Two new identities: Bachelor of General Studies; Bachelor of Business Administration (International Business).
- Explicit Kuala Lumpur suffixes became separate campus offerings. Unknown campuses stay null. Part-time and full-time offerings remain distinct.
- Withheld two part-time award-name differences: Computer Science (Software Engineering); Science (Human Resource Development).
- No generic intake announcement was applied to every programme. New offerings remain pending session verification; prerequisites were not copied across delivery modes.
- Initial guessed IDP URL returned 404; discovery followed the actual official directory link to `/utmidp/` successfully. The old utmspace.edu.my IDP link also returned 404.

Sources:

- https://space.utm.my/diploma/
- https://space.utm.my/foundation/
- https://space.utm.my/diploma-programme/
- https://space.utm.my/degree-programme/
- https://space.utm.my/utmidp/
- https://space.utm.my/admission-apply-now/
- https://admission.utm.my/

## Implementation

- Separate display approval stored in existing `catalogueMetadata.offeringApprovals` JSON. No schema changes or migrations.
- ADMIN-only preview/apply endpoints; strict request validation; duplicate/missing IDs rejected; source/provider/session/inactive/historical checks; optional missing fields listed rather than fabricated.
- Mandatory source-review confirmation and approval summary. Bulk requests containing unverified records fail atomically.
- Approval binds to programme identity, offering facts, source and prerequisites. Edits invalidate display approval and require review; approval of a sibling offering does not invalidate others.
- Universities and new Decision Tree catalogue options use the same approval predicate. Relevance classification remains separate from prerequisite checking. Historical snapshots are not rewritten.
- Shared CourseDetails retained; approved course pagination includes the entire matching set, not a first-page cap. Pending counts and unavailable details are explained.
- Admin filters: approved, pending review and incomplete. Added an inline confirmation panel, avoiding a browser-native confirm dependency for approval.
- Insert-only CLI uses transactions in batches of 25, records failures, skips conflicts/duplicates and resumes from actual database identities. Backup checksum/size/age checked before CLI writes.

## Tests

| Check | Result |
|---|---|
| Node unit tests | PASS: 59 |
| MySQL/HTTP integration suite | PASS: 342 HTTP assertions plus bcrypt, ownership, assessment, classifier, PDF, upload and persistence checks |
| All approved offerings accessible through pagination | PASS in rollback database fixture, compared with actual approved DB IDs |
| Student cannot approve/edit catalogue | PASS: 403 |
| Unverified offering bulk approval | PASS: rejected |
| Stale preview / missing confirmation | PASS: rejected |
| Changed details invalidate approval | PASS |
| UiTM repeat import | PASS: 39 MATCH, 0 NEW, 0 updates |
| UTMSPACE repeat import | PASS: 76 MATCH, 0 NEW, 0 updates |
| UPSI repeat requirement import | PASS: 26 MATCH; new-programme manifest also MATCH with its two requirements |
| Production build | PASS; existing large JS chunk warning (~842 KB) |
| Prisma schema validation | PASS; package.json Prisma-config deprecation warning |
| localhost:5173 and edupath.test:8080 | PASS: HTTP 200, React/Vite content |
| Both backend health URLs | PASS: HTTP 200, database connected |
| Protected student data after import/tests/reconnect | PASS: unchanged fingerprint |
| New approval UI browser click-through/responsive QA | NOT TESTED this iteration |
| Restart Laragon / laptop | NOT TESTED; database reconnect was tested |
| SQL backup restore | NOT TESTED; dumps completed and checksums validated |

An initial integration assertion assumed one offering per programme and failed after adding separate delivery/campus offerings. It now compares with the real DB offering count and explicitly selects the verified session. The full suite passed afterward.

Protected fingerprint: `c681d257ccf7e7c00a039498d07df20a0fb8ae00282da1119e4dd68d96aba7c8`.

## Backups

Full SQL dumps and receipts are outside the web root in `C:\Users\user\AppData\Local\EduPath\backups`. They contain private data and must not be published.

- Before UiTM insert: `edupath-2026-10-25T10-30-59-883Z.sql`
- Before UTMSPACE insert: `edupath-2026-10-25T10-37-21-629Z.sql`
- Before UPSI insert: `edupath-2026-10-25T10-39-20-598Z.sql`

## Source files added or modified

Backend/UI:

- `server/catalogueApproval.js` (new)
- `server/catalogue.js`
- `server/catalogueRoutes.js`
- `server/courseDetails.js`
- `src/CatalogueApproval.jsx` (new)
- `src/ProgrammeCatalogue.jsx`
- `src/UniversityCourses.jsx`
- `src/CourseDetails.jsx`
- `src/catalogue.css`

Import/research/audit tooling:

- `scripts/backup-database.js` (new in this continuation)
- `scripts/verify-backup.js` (new)
- `scripts/collect-programmes.js`
- `scripts/discover-catalogue-expansion.js` (new)
- `scripts/prepare-utm-offering-expansion.js` (new)
- `scripts/prepare-upsi-diploma-requirements.js` (new)
- `scripts/index-uthm-book.py` (new)
- `scripts/prepare-uthm-identity-review.js` (new)
- `scripts/audit-university-completeness.js` (new)
- `scripts/approve-catalogue-display.js` (new)
- `prisma/import-all-university-programmes.js` (new)

Tests:

- `tests/node/catalogueApproval.test.js` (new)
- `tests/node/catalogueExpansion.test.js` (new)
- `tests/node/catalogue.test.js`
- `scripts/approval-integration-cases.js` (new)
- `scripts/course-details-integration-cases.js`
- `scripts/requirements-integration-cases.js`
- `scripts/test-integration.js`

Reviewed data:

- `prisma/data/utm-offerings-reviewed.json`
- `prisma/data/upsi-missing-diploma-reviewed.json`
- `prisma/data/upsi-diploma-requirements-reviewed.json`
- UiTM batch manifest is retained inside `docs/catalogue-expansion-discovery.json`.

Research/preview/results: `docs/catalogue-rediscovery-2026-10-25.json`, `docs/catalogue-expansion-discovery.json`, `docs/catalogue-expansion-discovery-batch2.json`, `docs/catalogue-approval-preview.json`, `docs/university-batch-import-{preview,result}.json`, `docs/utm-offerings-expansion-preview.json`, `docs/utm-offerings-batch-{preview,result}.json`, `docs/utm-offerings-repeat-preview.json`, `docs/uitm-expansion-repeat-preview.json`, `docs/upsi-missing-diploma-{preview,result}.json`, `docs/upsi-diploma-requirements-preview.json`, `docs/uthm-book-research-index.json`, `docs/uthm-identity-enrichment-preview.json`, `docs/catalogue-completeness-audit.json`, this report. `dist/` regenerated by Vite. Source PDFs/page images are under `tmp/pdfs/` for continued verification.

## Commands

Normal local use (start Laragon MySQL/Nginx first; do not launch a second dev server if already running):

```powershell
cd C:\laragon\www\EduPath
npm run dev
```

Verification and safe read-only previews:

```powershell
npm test
npm run test:integration
npm run build
npx prisma validate
node scripts/audit-university-completeness.js
node scripts/approve-catalogue-display.js
node prisma/import-all-university-programmes.js --file=prisma/data/utm-offerings-reviewed.json --out=docs/utm-offerings-repeat
```

Actual insert-only batches were run with these manifest hashes and the matching checked backup receipt:

- UiTM expansion: `fe337afe8bd098e3818dc7c64d14414805130f34cd8a596059a3447d51023861`
- UTMSPACE offerings: `5551f7f00fe94930523a5db4a3bc9036fc6619e7ca706853f0ee49e14ca67f31`
- UPSI missing diploma: `8e8b92cf79c4720ec899ecfb96504ff300fb87f0d39574da09c09e8fbff8e624`
- UPSI 26 requirements: `node prisma/import-requirements.js --file=prisma/data/upsi-diploma-requirements-reviewed.json --apply=5e9fa1184c6170e1a22ab72cce8b00358d84a77a32709cab85de6080beda3b54` (historical hash, not a current apply command).

The historical approval preview has now been executed after explicit user approval and a fresh backup. Do not replay its old hash against changed records. New updates require a new reviewed preview and checked backup.

Final URLs: http://edupath.test:8080 ; http://edupath.test:8080/api/health ; http://localhost:5173 ; http://localhost:4000/api/health . No Windows Administrator step was needed for this catalogue work.
