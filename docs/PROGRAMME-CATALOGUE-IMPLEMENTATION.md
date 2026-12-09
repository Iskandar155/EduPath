# EduPath official programme catalogue

Verified against the local database on 22 October 2026. This is a coverage and implementation report, **not a claim of complete current admissions coverage**.

## Persisted catalogue

| Provider | Unique new programmes | Offerings inserted | Session-verified offerings | Pending offerings |
| --- | ---: | ---: | ---: | ---: |
| UiTM | 217 | 217 | 217 | 0 |
| UPSI | 63 | 63 | 0 | 63 |
| UTHM | 64 | 64 | 0 | 64 |
| UTM | 72 | 73 | 57 | 16 |
| KPM | 5 | 5 | 0 | 5 |
| Total | 421 | 422 | 274 | 148 |

- Initial approved insert: 422 offerings; skipped 0; duplicate offerings 0. Eight legacy programmes were retained, giving 429 programme rows overall.
- Foundation programmes: 2 (UiTM PI005 and UTMSPACE Foundation). This does not establish complete foundation coverage.
- KPM: 5 matriculation streams, government provider, no university assignment. Their current sessions remain pending, so these offerings are not presented as verified student recommendations.
- Latest explicitly verified session: 2026/2027 (UiTM Sesi 2; UTM Perdana Semester I).
- Programme existence, offering session and application status are separate. Application status remains UNKNOWN; internal ACTIVE means catalogue visibility, not applications open.
- 219 programmes still await category review. Uncertain fields/codes/translations remain null or pending rather than invented.

## Approved UTM enrichment

The user separately approved updating exactly 56 imported UTM bachelor programmes. `scripts/enrich-utm.js --apply-approved` filled official programme codes and official Malay names using the July 2026 requirements book published at the official August URL. It also recorded source URL/date/hash metadata and a before/after import audit log (`ENRICH_UTM_56`).

All 56 existing programme IDs were retained. No student accounts, assessment/recommendation snapshots, offering identities or legacy programmes were overwritten. No schema change was required for this enrichment. No entry requirements, campuses or progression links were inferred from the code/name table.

The original `prisma/data/programmes-official-2026.json` is retained as the initial-import snapshot, not silently rewritten after enrichment. Preview now resolves the provider/level/source identity to the existing catalogue key when an official code is discovered later. Replaying the original manifest does not erase the enrichment; a revised manifest is marked as requiring review instead of creating a duplicate. Verified read-only audit: 56 matching enriched records, 56 original IDs, 422 MATCH, 0 NEW, 0 possible duplicates. Re-running the enrichment in dry-run reports 0 changes.

The frontend has a separate official-name/code source link, distinct from the original offering source.

## Database and application changes

Approved additive migration `20261021000100_verified_programme_catalogue` added EducationProvider, ProgrammeOffering, ProgrammeSource, ProgrammeEntryRequirement, PathwayProgrammeRelation and ProgrammeImportLog. DegreeProgramme was extended with official identity, faculty, categories, provenance and verification fields; names were widened and unknown duration allowed. Existing University and programme records were reused. No reset, destructive migration, startup seed or account/password replacement was performed.

- Import: strict provider/source validation, preview/hash confirmation, insert-only transactions, duplicate checks and audit logs. Existing-record edits are not applied by the importer.
- Admin: authenticated role-protected catalogue listing, search, filters, import preview, reviewed editing/inactivation, requirements and progression management. Catalogue records cannot bypass review through legacy generic programme edit/delete endpoints.
- Student: verified offerings with official names/codes, session, source, verification date, filters and BM/English interface labels. Official translations are not fabricated.
- Recommendations: existing predefined Decision Tree retained. It selects study fields separately from admission checking, then retrieves matching verified database offerings. Form 3 results never establish university admission eligibility. Saved historical recommendation snapshots are retained.
- Roadmap: new verified programme cards, explicit missing-prerequisite/progression messages and separate general comparison catalogue.

## Files created or modified for this catalogue work

Database/import:

- `prisma/schema.prisma`
- `prisma/migrations/20261021000100_verified_programme_catalogue/migration.sql`
- `prisma/data/programmes-official-2026.json`
- `prisma/import-programmes.js`
- `scripts/collect-programmes.js`
- `scripts/enrich-utm.js`
- `scripts/verify-utm-enrichment.js`
- `package.json`, `package-lock.json` (Cheerio source extraction dependency)

Backend/frontend:

- `server/catalogue.js`, `server/catalogueRoutes.js`
- `server/index.js`, `server/assessmentRoutes.js`
- `src/ProgrammeCatalogue.jsx`, `src/catalogue.css`
- `src/App.jsx`, `src/EducationRoadmap.jsx`, `src/roadmapModel.js`

Tests/evidence:

- `tests/node/catalogue.test.js`
- `scripts/catalogue-integration-cases.js`, `scripts/test-integration.js`
- `docs/catalogue-source-coverage.json`, `docs/utm-enrichment-preview.json`
- `docs/PROGRAMME-CATALOGUE-IMPLEMENTATION.md`
- `docs/screenshots/catalogue-verified-student.png`

Downloaded official PDFs and visual review images are under `tmp/pdfs/`; these are supporting evidence, not application modules. Source collection currently covers HTML sources only; do not overwrite the full manifest with collector output because the reviewed PDF records are additional.

## Official sources and scope

The machine-readable per-source reconciliation is in `catalogue-source-coverage.json`.

- UiTM: https://online.uitm.edu.my/diploma.cfm (76 including one foundation), https://online.uitm.edu.my/degree.cfm (141). Counts reconciled for those Sesi 2 lists only.
- UPSI: https://www.upsi.edu.my/fakulti/?lang=ms (63 undergraduate entries). Faculty directory does not confirm current intake/session completeness.
- UTHM: https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma (7), https://study.uthm.edu.my/en/programmes-and-courses/list-of-bachelor-degree (57). Intake verification remains pending; bachelor list completeness not independently reconciled.
- UTMSPACE: https://space.utm.my/diploma/ (15), https://space.utm.my/foundation/ (1). Distinguished from Perdana, session pending.
- UTM: https://admission.utm.my/entry-requirements-ug-malaysian/ and the March guide / August requirements book URLs recorded in the source coverage JSON.
- KPM: official 2025 Matriculation brochure URL in source coverage JSON. Calendar availability alone was not treated as proof of current stream offerings.

The Malaysia.gov.my matriculation page returned 403. UTHM AMO access was intermittent/timed out. No access controls were bypassed.

## Tests actually run

| Check | Result |
| --- | --- |
| `node scripts/verify-utm-enrichment.js` | PASS: all 56 codes/names/source links/IDs and 422 import matches; read-only |
| `node scripts/enrich-utm.js` | PASS: matched 56, changes 0 |
| `npm test` | PASS: 35 tests |
| `npm run test:integration` | PASS: 249 HTTP assertions plus classifier, bcrypt, ownership, PDFs, uploads and DB checks |
| Integration rollback/reconnect | PASS: all fixtures rolled back, existing-record fingerprint unchanged |
| `npm run build` | PASS; approximately 800 KB JS chunk warning remains |
| `npx prisma validate` | PASS |
| `npx prisma migrate status` | PASS: 3 migrations, database up to date |
| Frontend localhost:5173 and edupath.test:8080 | HTTP 200; both contain React entry, not Laravel index.php |
| API health localhost:4000 and domain:8080 | HTTP 200, database connected |
| Student browser QA | Login, saved history, verified catalogue, BM/EN switch and UTM/software filtering tested in rollback sandbox; screenshot retained |
| Full admin browser walkthrough | Not completed; admin APIs covered by rollback integration tests |
| Actual Laragon/laptop restart | Not tested; database reconnect/fingerprint checked instead |
| All responsive device widths | Not comprehensively retested for this change |

The latest rollback integration tests specifically prove that a newly reviewed official code retains the existing programme identity, a changed manifest cannot insert a duplicate, and replaying the original manifest does not revert that code.

## Remaining limitations / not completed

1. Structured official entry requirements and programme-to-programme progression data have **not** been populated (both new tables currently have 0 records). The schema/admin/API support is present, but this data work remains. No definitive eligibility or specific supported progression is claimed without that evidence.
2. The 148 pending offerings need current session verification. Full institution-wide coverage, especially additional foundations and UPSI current-intake differences, is not established.
3. The March UTM guide lists an additional AI Johor Bahru offering; the later programme table does not. It was not silently deleted/deactivated. This campus offering needs official reconciliation; the 56 programme identities/codes themselves are matched.
4. Ambiguous programme categorization, missing faculty/campus/duration/code details outside the approved enrichment, and official English translations need further evidence.
5. Dependency audit previously reported 8 production findings (1 moderate, 6 high, 1 critical). These were not addressed by forcing unrelated dependency upgrades. They remain a separate security task.
6. No claim that the full requested catalogue/admissions dataset is complete or that every UI/device scenario passed.

## Commands

From `C:\laragon\www\EduPath`, with Laragon MySQL running:

```powershell
npm run dev
```

Open http://edupath.test:8080 (Laragon Nginx must also be running), or http://localhost:5173. API health: http://localhost:4000/api/health and http://edupath.test:8080/api/health.

Read-only verification / tests:

```powershell
node scripts/enrich-utm.js
node scripts/verify-utm-enrichment.js
node prisma/import-programmes.js
npx prisma validate
npx prisma migrate status
npm test
npm run test:integration
npm run build
```

Approved write commands already executed (do not rerun as startup tasks):

```powershell
npx prisma migrate deploy
npx prisma generate
node prisma/import-programmes.js --apply=b2b3ce9cf44d9c0c6e928e31e0af25a8875b9e41170e74ae64b4be2572efc754
node scripts/enrich-utm.js --apply-approved
```

Enrichment requires its reviewed preview and downloaded official PDF. Future changes to records, requirements or offering deactivation require a new reviewed scope/approval; the above approval is not blanket permission to overwrite later data. No additional Windows Administrator step was needed for this enrichment.
