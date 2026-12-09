# Entry Requirements — implementation and verification, 28 October 2026

## Result and root causes

Both **Universities > Programmes and Entry Requirements** and **Education Roadmap > Recommended Programmes** use the same shared card and current MySQL requirements. Form 3 students do not need academic results, an assessment, or pre-university qualifications to read this information.

The warning was presentation text, not a school-level gate. The actual problems were:

1. `/api/courses` required current-session display approval. This excluded **22 offerings that already had verified requirements**: 14 UPSI diplomas, 7 UTHM diplomas and 1 UTM foundation offering. A verified undated academic policy is useful for planning even when a current intake has not been approved.
2. Most programmes genuinely lack verified requirement rows. Neither an API fix nor removing a warning can manufacture that evidence.
3. The shared renderer must show the complete structured rules, not just the short recorded excerpt. This regression is now tested, including subject alternatives, grades, credits, CGPA, MUET and interviews.

### Behaviour now

- Both pages request `view=planning`. It includes published offerings plus active, source-linked verified programme identities with verified requirements. It does not grant publication approval, reopen withdrawn programmes, change the Decision Tree, or attach rules from another campus/offering.
- The existing default `/api/courses` publication contract and recommendation selection remain unchanged. Pending/outdated requirements are not promoted to verified.
- Planning mode preserves all stored verified qualification routes, independent of student attainment. It does not assume an unrecorded route is rejected by the university.
- Only four main fields remain: programme name, campus, duration and expandable requirements.
- The requested English/BM planning message replaces the long warning inside the requirements section.
- Missing requirements use the requested unavailable message and an official institution portal link. Verified rows link to their actual official source. Undated sources are explicitly distinguished from current-intake evidence.
- No student is labelled eligible/rejected based on Form 3 results.

## Database operations

No schema changes, migrations, resets or seed execution.

1. Completed the previously approved **127 offering campus/duration enrichments**, with a fresh SQL backup. Revalidated only the 71 affected previously approved offerings. All 295 published approvals remained unchanged.
2. With explicit approval in this chat, inserted **9 new requirement rows** for existing UiTM IC110 (Muamalat), IC120 (Pengurusan Halal), IC130 (Pendidikan Islam). Each has SPM general, SPM specific and OTHER alternative-route requirements. Pra-Diploma/APEL are alternatives, not extra obligations for SPM applicants. No existing requirement was overwritten. The three prior publication approvals were revalidated atomically.
3. A repeat dry-run reports `NEW: 0, MATCH: 9`. Reusing the old apply hash deliberately fails rather than replaying an outdated approval.
4. Student/account/profile/academic/assessment/recommendation/favourite/report fingerprints match the prior audit. IDs and recommendation history were preserved.

Backups are outside the web root in `%LOCALAPPDATA%\EduPath\backups`:

- `edupath-2026-10-28T07-03-35-699Z.sql` — before the 127-offering update.
- `edupath-2026-10-28T07-09-27-246Z.sql` — before the 9-row requirement import.

Both have checksum receipts. Backup restore has **not** been tested.

## Verified sources for new requirements

- IC110: https://acis.uitm.edu.my/index.php/component/content/article/11-diploma-in-muamalat?Itemid=101&catid=23
- IC120: https://acis.uitm.edu.my/index.php/component/content/article/10-dimploma-in-halal-management?Itemid=101&catid=23
- IC130: https://acis.uitm.edu.my/index.php/component/content/article/74-pra-diploma-pengajian-islam-2?Itemid=101&catid=23

These faculty pages were reviewed directly. Their source hashes and review dates are in `acis-requirements-preview.json`. They do not confirm a particular current intake, so `UNDATED_OFFICIAL_POLICY` and `PARTIAL` are retained. No MUET admission band was invented for these diplomas.

## Actual remaining coverage gaps — not a completed catalogue

Counts include every local programme status and legacy records, not just student-visible courses.

| University | Local programmes | With some verified requirements | Without verified requirements | Verified requirement rows | Planning-visible offerings |
| --- | ---: | ---: | ---: | ---: | ---: |
| UiTM | 259 | 3 | 256 | 9 | 217 |
| UPSI | 67 | 14 | 53 | 28 | 14 |
| UTHM | 65 | 7 | 58 | 7 | 28 |
| UTM | 75 | 6 | 69 | 20 | 58 |
| Total | 466 | 30 | 436 | 64 | 317 |

**The requested complete official requirements for every programme are not finished.** All 64 verified rows are explicitly partial; complete route coverage has not been established. The 436 programmes without verified requirements include 8 legacy programmes without source-linked offerings. Nothing was invented or silently copied across offerings to fill these gaps.

`planning-requirements-audit.json` is the exhaustive per-programme/per-offering list, including ID, name, code, route, existing verified sources, pending rows and reason for each gap. It distinguishes missing records from partial evidence and legacy identity reconciliation. `officialReviewComplete: false` means further review is required, not that no official information exists.

Earlier source discovery (`all-university-source-review.json`, checked 26 October) contains 120 source checks: 103 accessible candidates, 4 PDFs requiring page-level review, 11 access challenges and 2 unavailable sources. Accessibility is **not** substantive verification. UTM/UTHM admission books and the remaining faculty pages still need programme-and-route-specific review; blocked UPSI pages and UiTM linked documents require accessible official evidence. That earlier discovery was not represented as a fresh complete review on 28 October.

## Files changed in this continuation

Application:

- `server/courseDetails.js` — explicit informational planning view, default publication filters retained.
- `src/UniversityCourses.jsx` — request planning data and explain reference purpose.
- `src/StudentProgrammeCard.jsx` — roadmap loads the same planning detail endpoint.
- `src/StudentProgrammeView.jsx` — requested bilingual message, source/portal links and missing-data presentation; full structured conditions remain visible.
- `src/studentProgramme.js` — allowlisted official source links and admission portal mapping.

Tests and operational scripts:

- `tests/node/studentProgramme.test.js`
- `tests/node/acisRequirements.test.js`
- `scripts/current-catalogue-integration-cases.js`
- `scripts/course-details-integration-cases.js`
- `scripts/test-student-programme-browser.js`
- `scripts/test-live-requirements-browser.js`
- `scripts/prepare-acis-requirements.js`
- `scripts/apply-acis-requirements.js`
- `scripts/audit-planning-requirements.js`
- `scripts/smoke-planning-api.js`

Evidence/artifacts:

- `docs/four-university-facts-result.json`
- `docs/acis-requirements-preview.json`
- `docs/acis-requirements-result.json`
- `docs/planning-requirements-audit.json`
- `docs/entry-requirements-ui-2026-10-28/` (headless test screenshots; fixture screenshots are not production data)
- This report and rebuilt `dist/` assets.

The existing 127-offering import scripts were reused, not rebuilt. No unrelated application module or Decision Tree source was changed.

## Verification

- Node automated tests: **75/75 PASS**, including the new source-manifest, bilingual presentation and route-separation regressions.
- MySQL model/table/column checks and reconnect persistence: **PASS**.
- Full integration suite after the imports: **752 HTTP checks PASS**, including auth/roles, profile/academics, assessment, recommendation generation, reports, uploads and catalogue assertions. Temporary writes were rolled back and the full database fingerprint matched after reconnect.
- Newly registered student with no assessment/results: can retrieve Diploma, Foundation and Degree requirements, including every stored STPM/Matriculation/Foundation/Diploma route. List/detail parity checked against Prisma rows.
- Shared real-page browser regression using explicitly isolated API fixtures: **PASS** at 360/768/1440 px, BM/EN, route expansion, four fields, refresh/retry, no horizontal overflow or runtime errors.
- Live Nginx + Express + MySQL browser checks: **10 PASS**, covering all four universities, IC130, UTM Software Engineering, UTM Foundation, UPSI diplomas and UTHM IT diploma at 360/1440 px. GET-only, no fixture data or database writes.
- Read-only live API comparison: **PASS** directly and through `edupath.test:8080`. 319 planning offerings including the existing 2 KPM references; 317 belong to the four universities. All 32 offerings with verified requirements (30 university + 2 KPM) matched list/detail/DB records.
- Production build: **PASS**, with the existing bundle-size warning (>500 kB); no build error.
- Runtime health: frontend and API returned HTTP 200 at localhost and `edupath.test:8080`. The domain serves React. Only the identified EduPath backend process was restarted to load new source; Nginx/Vite configuration was unchanged.
- Real all-programme official-content completeness: **NOT COMPLETE** (see coverage table).

## Re-run commands

From `C:\laragon\www\EduPath`, with Laragon MySQL running:

```powershell
npm test
npm run test:integration
npm run build
npm run db:check
node scripts/audit-planning-requirements.js
node scripts/apply-acis-requirements.js
node scripts/smoke-planning-api.js
$env:EDUPATH_PLAYWRIGHT_MODULE='C:\Users\user\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright\index.mjs'
node scripts/test-student-programme-browser.js
node scripts/test-live-requirements-browser.js
```

The import command without apply flags is read-only. Do not rerun old approved apply hashes or seeds. For a fresh development session use `npm run dev` after stopping any existing EduPath processes on 4000/5173; do not launch duplicate listeners. Browse `http://edupath.test:8080/student/universities` or `/student/roadmap` after login.
