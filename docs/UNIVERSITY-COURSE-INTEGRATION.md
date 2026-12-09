# EduPath: shared university/course details

Status: application integration implemented; official data coverage remains partial.
Report date: 25 October 2026. Do not interpret this report as confirmation that all courses, campuses, intakes or admission requirements are complete.

## Problems found and repaired

The Universities page used its own programme listing and generic university-level requirements, while the Roadmap used saved recommendation offering snapshots. There was no shared live course detail view. Consequently the same programme could show different detail or omit programme-specific qualification routes after a catalogue update.

Both now use the authenticated `/api/courses/:offeringId` endpoint and shared `CourseDetails` component. The roadmap retains the original recommendation selection/IDs but fetches current course information on opening a course. This does not regenerate or overwrite historical recommendation decisions. Unavailable/withdrawn offerings show an error rather than silently using old facts.

The shared view includes programme/faculty/unit, campus, mode/duration/credits/intake, application information, programme-specific requirement routes, preparation targets, official sources and per-field evidence. Unknown facts remain explicitly unknown. Pending/outdated requirement thresholds are not displayed as verified conditions. Verified undated policies carry a warning and do not establish the current intake. Form 3 grades never establish admission eligibility.

Additional fixes:

- Stable qualification-route ordering across list and detail queries; MySQL does not otherwise guarantee relation order.
- Admin editor shows existing base values as well as offering-specific enrichment.
- Preview-bound updates, optimistic concurrency checks and before/after import audit entries.
- Reject blank/unverified replacements for published facts, duplicate manifest IDs, invalid credits, unsafe URLs, source/provider mismatches and links to another institution.
- Separate offering identities for differing campuses/modes/intakes; these are not represented by duplicate programme records.
- Lazy loading for roadmap course panels; no burst of detail requests for all collapsed cards.
- Current MySQL-derived search/filter facets: university, campus, level, mode, faculty, field and stored programme names/codes.
- Responsive cards and BM/EN labels, preserving official programme names and the existing theme.

## Database changes and approvals

No schema migration, database reset, seed or destructive query was run for this course-detail work.

Reused `DegreeProgramme.catalogueMetadata.offeringDetails[identityKey]` for field-level values and provenance, `ProgrammeOffering` for separate offerings, `ProgrammeEntryRequirement` for routes, and `ProgrammeImportLog` for audit history. Campus/faculty remain existing structured offering/programme fields; there are no new standalone campus/faculty tables or independent CRUD pages.

Explicitly approved changes applied:

| Institution | Existing offerings enriched | Details |
| --- | ---: | --- |
| UiTM | 3 | IC110, IC120 and IC130: descriptions, ACIS unit and duration |
| UPSI | 0 | No unverified information written |
| UTHM | 7 | Diploma descriptions, 5 semesters, full-time mode and July/August intake policy |
| UTM | 1 | Foundation description, duration, 50 credits, structure and official application information |
| KPM | 0 | Kept separate from universities |

Offering IDs preserved: UiTM 66–68; UTHM 281–287; UTM 360. Programme IDs, original catalogue import identities/content hashes, existing entry requirements and student histories were retained. All 11 enrichments are undated official policies, not new current-session verification.

The first approved manifest is in [course-details-reviewed.json](C:/laragon/www/EduPath/prisma/data/course-details-reviewed.json), with its approved before/after preview in [course-details-preview.json](C:/laragon/www/EduPath/docs/course-details-preview.json). The second approved manifest retains its original filename [uitm-course-details-pending.json](C:/laragon/www/EduPath/prisma/data/uitm-course-details-pending.json), but **has now been approved and applied**; its preview is [uitm-course-details-preview.json](C:/laragon/www/EduPath/docs/uitm-course-details-preview.json).

Repeat previews: first manifest MATCH=8, second MATCH=3; UPDATE_REQUIRES_APPROVAL=0 and DUPLICATE_IN_FILE=0 for both. The original 422-record base manifest remains MATCH=422, and the previously approved 56 UTM official-code enrichments retain their IDs and codes.

## Coverage (not a completeness claim)

| Provider | Catalogue programmes | Offerings | Verified requirement records | Programmes with verified requirements | Programmes still incomplete |
| --- | ---: | ---: | ---: | ---: | ---: |
| UiTM | 217 | 217 | 0 | 0 | 217 |
| UPSI | 63 | 63 | 0 | 0 | 63 |
| UTHM | 64 | 64 | 7 | 7 | 64 |
| UTM | 72 | 73 | 20 | 6 | 72 |
| KPM | 7 | 7 | 6 | 2 | 7 |
| Total | 423 | 424 | 33 | 15 | 423 |

There are 431 programme rows including 8 preserved legacy rows outside the imported catalogue. The four universities account for 416 catalogue programmes; KPM has 7 separate pre-university records. Of 39 requirement records, 33 are verified and 6 remain pending. The verified records comprise 19 explicit-session records and 14 undated policies; all have partial admission coverage. A verified requirement record is not a complete admissions assessment.

“Incomplete” means at least one audited fact is missing or admission coverage is partial. Audited fields include code, faculty, description, campus, mode, duration, credits and application information. Some optional facts may not be published officially; the audit does not invent them or infer non-existence. Field-by-field gaps are in [course-details-coverage.json](C:/laragon/www/EduPath/docs/course-details-coverage.json). 408 catalogue programmes have no verified requirement records; 402 have no requirement records at all.

## Sources used for the approved detail updates

UTHM programme-specific About/Course Aims and Quick Info sections:

- [Civil Engineering](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=25&catid=9)
- [Electrical Engineering](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=132&catid=9)
- [Mechanical Engineering](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=133&catid=9)
- [Information Technology](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=144&catid=9)
- [Animation Technology](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=145&catid=9)
- [Chemical Engineering Technology](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=147&catid=9)
- [Applied Science](https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma?view=article&id=146&catid=9)

UTM: [Foundation programme](https://space.utm.my/foundation/) and [official application page](https://space.utm.my/admission-apply-now/). Current application windows on the application page were not copied into the undated offering: a current intake needs its own reviewed offering/session evidence.

UiTM: [IC110 Muamalat](https://acis.uitm.edu.my/index.php/component/content/article/11-diploma-in-muamalat?Itemid=101&catid=23), [IC120 Halal Management](https://acis.uitm.edu.my/index.php/component/content/article/10-dimploma-in-halal-management?Itemid=101&catid=23), and [IC130 Islamic Education](https://acis.uitm.edu.my/index.php/component/content/article/74-pra-diploma-pengajian-islam-2?Itemid=101&catid=23). These pages support the approved programme profiles and duration; no current campus/session availability was inferred.

Earlier programme and requirement sources remain recorded in MySQL and in [the entry requirements report](C:/laragon/www/EduPath/docs/ENTRY-REQUIREMENTS-IMPLEMENTATION.md). The previously inaccessible UPSI admissions PDF was not treated as verified data from search snippets. UiTM ACIS entry requirements/campus branches still need a separate reviewed import; this approval covered only three course facts per programme.

## Tests and evidence

| Check | Result |
| --- | --- |
| Unit suite | PASS: 53 tests |
| Real MySQL/Express integration | PASS: 305 HTTP assertions plus classifier, bcrypt, ownership, PDFs, uploads and database checks |
| Production build | PASS; existing large JS-chunk warning remains |
| Prisma schema validation | PASS; package.json Prisma configuration deprecation warning remains |
| Repeat imports and original catalogue identities | PASS: 8 + 3 MATCH; base manifest 422 MATCH; 56 UTM IDs/codes retained |
| API authorization | PASS: unauthenticated 401, student admin writes 403 |
| API admin update/readback, stale preview and invalid input | PASS in rollback-only transactions |
| Browser student login/logout and course views | PASS for UiTM, UPSI, UTHM and UTM |
| Browser UTHM/UTM approved fields | PASS: UTHM duration/mode/intake; UTM Foundation 50 credits, duration and official application URL |
| Browser route switching | PASS: UTM Software Engineering STPM versus Diploma requirements |
| Universities versus Roadmap | PASS: exact rendered detail text matched for offering 375 with the same selected route |
| BM/EN and responsive viewports | PASS: tested 390px mobile, 768px tablet and desktop; no horizontal document overflow observed |
| Browser console during student course tests | PASS: no error entries captured |
| Admin browser form and preview | PASS |
| Admin browser confirmation/save click | NOT COMPLETED: browser control timed out at the native confirmation dialog. The corresponding save API passed separately; UI confirmation still needs a manual smoke check. |
| Database persistence after disconnect/reconnect | PASS |
| Actual Laragon/MySQL service restart or laptop reboot | NOT TESTED; no restart performed |

All browser fixtures were rolled back. Whole-database fingerprint matched before/after browser QA and reconnect. Protected student/account/history fingerprint also matches the pre-change baseline. Counts preserved: 2 users, 1 profile, 10 academic results, 10 career answers, 2 assessment attempts, 6 recommendations, 1 favorite and 8 reports. Temporary QA credentials are not production accounts.

Verified local URLs returned HTTP 200: `http://localhost:5173`, `http://localhost:4000/api/health`, `http://edupath.test:8080`, and `http://edupath.test:8080/api/health`. Both frontend URLs returned the React/Vite entry; health responses reported MySQL connected.

## Files added or modified for this work

Backend:

- [server/courseDetails.js](C:/laragon/www/EduPath/server/courseDetails.js)
- [server/catalogueRoutes.js](C:/laragon/www/EduPath/server/catalogueRoutes.js)

Frontend:

- [src/CourseDetails.jsx](C:/laragon/www/EduPath/src/CourseDetails.jsx)
- [src/UniversityCourses.jsx](C:/laragon/www/EduPath/src/UniversityCourses.jsx)
- [src/CourseInformationEditor.jsx](C:/laragon/www/EduPath/src/CourseInformationEditor.jsx)
- [src/CourseDetailsImport.jsx](C:/laragon/www/EduPath/src/CourseDetailsImport.jsx)
- [src/App.jsx](C:/laragon/www/EduPath/src/App.jsx)
- [src/EducationRoadmap.jsx](C:/laragon/www/EduPath/src/EducationRoadmap.jsx)
- [src/ProgrammeCatalogue.jsx](C:/laragon/www/EduPath/src/ProgrammeCatalogue.jsx)
- [src/catalogue.css](C:/laragon/www/EduPath/src/catalogue.css)

Import, audit and tests:

- [shared/courseImport.js](C:/laragon/www/EduPath/shared/courseImport.js)
- [shared/requirementImport.js](C:/laragon/www/EduPath/shared/requirementImport.js)
- [prisma/import-course-details.js](C:/laragon/www/EduPath/prisma/import-course-details.js)
- [scripts/prepare-course-details.js](C:/laragon/www/EduPath/scripts/prepare-course-details.js)
- [scripts/prepare-uitm-course-details.js](C:/laragon/www/EduPath/scripts/prepare-uitm-course-details.js)
- [scripts/audit-course-details.js](C:/laragon/www/EduPath/scripts/audit-course-details.js)
- [scripts/course-details-integration-cases.js](C:/laragon/www/EduPath/scripts/course-details-integration-cases.js)
- [scripts/test-integration.js](C:/laragon/www/EduPath/scripts/test-integration.js)
- [tests/node/courseDetails.test.js](C:/laragon/www/EduPath/tests/node/courseDetails.test.js)

Data manifests, previews and coverage files are linked above. Screenshots: [UTHM desktop](C:/laragon/www/EduPath/docs/screenshots/course-uthm-desktop.jpg), [mobile requirements](C:/laragon/www/EduPath/docs/screenshots/course-requirements-mobile.jpg). Production `dist` assets were regenerated by Vite. No changes to package dependencies, Prisma schema, JWT settings, proxy settings or unrelated student features were necessary.

## Run and verification commands

From `C:\laragon\www\EduPath`, with Laragon MySQL running:

```powershell
npm run dev
```

Do not launch another copy if ports 5173/4000 are already occupied by this project's running development servers.

Read-only checks / rollback tests:

```powershell
npm test
npm run test:integration
npm run build
npx prisma validate
node scripts/audit-course-details.js --summary
node scripts/verify-utm-enrichment.js
node prisma/import-course-details.js
node prisma/import-course-details.js --file=prisma/data/uitm-course-details-pending.json
```

The final two commands are dry-runs. Do not run seed/reset/migration commands to start this application. The two approved writes already executed were:

```powershell
node prisma/import-course-details.js --apply-approved=316bc9a78a04aa7c5b204810125b66af2d62ba2a1760341b30d542b3b56ce4b5
node prisma/import-course-details.js --file=prisma/data/uitm-course-details-pending.json --apply-approved=58085b34f2f429eefbdee2c4401a52baed171bc9b4ec6dbb0e5378cc9eddd374
```

These historical hashes are now stale by design; do not reuse them. New changes require a fresh dry-run and approval. Browser QA used `node scripts/preview-academic-tests.js --history --admin` and was closed with Enter to trigger rollback.

## Remaining work / limitations

- Completing the official data collection for all 416 university programmes remains unfinished. 11 detail enrichments do not complete their admission requirements or campus coverage.
- Additional general/specific requirements, campuses, study modes, credit totals, verified programme links and current intake windows require source-by-source review and approved updates; they are not generated from generic university requirements.
- JSON and CSV import are implemented. Excel can export the documented CSV UTF-8 format. Native XLSX parsing and automatic PDF ingestion are not implemented; reviewed PDF facts must first be transcribed into the validated manifest. No automatic PDF extraction is treated as verified evidence.
- The admin editor and import workflow manage offering-specific facts; separate normalized Campus/Faculty CRUD modules were not introduced.
- Older recommendations without catalogue offering IDs retain their historical display; no speculative mapping to a current programme was added.
- The large-bundle warning and Prisma configuration deprecation are not functional test failures but remain future maintenance tasks.
- Manually confirm the admin browser save dialog and service-restart persistence before claiming those two checks pass.
