# UiTM educational reference catalogue — completed import and verification

Completed **16 November 2026 (Malaysia)**. The folder retains the original
8 November collection date so earlier evidence and download chains remain intact.

## Outcome

The source-backed missing fields were imported into the existing MySQL database,
not merely written to an audit file. No schema migration, reset, seed, deletion,
programme renaming, account change or history replacement was performed.

| Programme-level missing field | Before | After, all 259 UiTM records | After, 258 visible records |
| --- | ---: | ---: | ---: |
| Campus | 239 | **21** | 20 |
| Duration | 233 | **3** | 3 |
| Programme-specific entry requirements | 247 | **6** | 5 |

These counts mean at least one source-backed programme reference is available.
They do not claim that every intake/mode has independently confirmed facts or
that a Form 3 student is eligible for admission. Offering-level gaps are retained
in `verification.json`, separately from programme-level coverage.

### Saved changes

- **238** previously empty duration fields on existing offerings.
- **435** distinct campus-reference offerings, with their own identities and
  source links. This is not 435 new degree programmes. When available, these
  offerings also retain duration evidence from the separate programme PDF.
- **2,071** new route/scope requirement records. All **1,422** existing requirement records were not
  overwritten. AND/OR wording, relevant qualifications, grades, CGPA, MUET,
  interviews and special conditions remain in the official source text.
- **253** existing programmes matched by UiTM, printed official code and award
  level to programme-specific PDFs.
- Campus assignments were extracted from the actual distribution tables, then
  supplemented with explicit programme-location fields on official faculty pages.
- UTHM, UTM, UPSI, providers, university records, pathways, subject packages,
  student data and historical recommendations have unchanged fingerprints.

The existing shared `StudentProgrammeView` already drives Universities and
Education Roadmap. Its real API data now includes the imported references in
both views. No UI redesign or intake-approval gate was introduced. Raw official
requirements are visible even though they are not machine-verified admission rules.

## Source work and exceptions

Started with the live HTML at:
https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat

All **268 linked PDF documents** were downloaded, plus two supplementary filename
candidates. The extraction processed **270 documents / 707 pages**. The complete
HTML programme/code inventory, hashes, page text, table cells and redirect chains
are preserved. Pre-diploma/professional documents outside the existing award scope
were extracted but not imported as unrelated degree records.

BE243, BE254 and LG243 initially returned 404. Following the legacy afb.my links
reached Drive access restrictions; public download redirects were stopped before
authentication. Case-corrected official direct PDF URLs then succeeded. None of
these three programmes remains blocked.

Two source inconsistencies were retained explicitly in campus evidence: BA262
prints a total of five campuses but marks six cells; CS230 prints four but marks
five. The marked cells were visually checked, not silently forced to the total.

### Why some fields remain empty

- **FF125:** both checked PDF filename variants return HTTP 404; the programme
  list does not supply its missing campus/duration/criteria. FF115 data was not
  copied to it.
- **AD290 / AD291:** downloadable files with these names actually print **AD292 /
  AD293** and different awards. They were processed, but not imported to the
  wrong records. Correctly identified AD292/AD293 requirements and durations
  were imported from their own matching documents.
- **Legacy IDs 17, 18 and 24:** no unambiguous official code/award match. Existing
  data is preserved; ID 24 was already archived before this task.
- Eighteen coded programmes still have no supported campus assignment, plus
  those three legacy records. See `remaining.json` for the programme-by-programme
  list; no university headquarters/contact address was substituted.

Exact failed/mismatched URLs and manual placement instructions are in
`manual-pdfs/README.md`. There is no outstanding authentication-blocked PDF among
the 268 e-Syarat links actually collected.

## Regression found and fixed

After importing the larger catalogue, the integration test caught a genuine
assessment-submission failure: MySQL error 1038, **Out of sort memory**.

The query filtering recommendations by `decisionTrace.assessmentAttemptId` still
performed a MySQL filesort even when only the ID was selected. Larger immutable
recommendation snapshots exposed this limit. It was not a missing assessment
answer, JWT failure or hardcoded classifier result.

`server/recommendationQueries.js` now fetches only filtered ID/timestamp keys
without SQL sorting, orders those small keys in memory, then retrieves only the
requested snapshots. Both database queries retain the original ownership and
filter constraints. Timestamp ties and `take` limits preserve the previous
ordering. No MySQL configuration increase, history rewrite or error suppression
was used. A rollback diagnostic reproduced the original failure and passed after
the fix; regression tests cover the query shape and ordering.

## Verification actually run

| Check | Result |
| --- | --- |
| Fill-only import with full rollback | PASS |
| Real transactional import | PASS |
| Re-running the same manifest | PASS — alreadyApplied, zero duplicate inserts |
| Source → MySQL → list/detail API audit | PASS — 715 visible UiTM offerings |
| Shared React renderer, BM and EN | PASS — 1,430 renders |
| Real Edge browser at 360, 768, 1440 px | PASS — 30 cases; no runtime errors or horizontal overflow |
| Existing Education Roadmap | PASS — 64 real cards checked against API |
| `npm test` | PASS — 111 tests |
| `npm run test:integration` | Initially failed with error 1038; after fix PASS — 1,586 HTTP assertions plus classifier, bcrypt, ownership, PDFs, uploads and database checks |
| Integration persistence protection | PASS — all fixtures rolled back; full existing-record fingerprint unchanged after reconnect |
| `npm run build` | PASS — existing large-bundle warning remains (about 841 kB JS) |
| Non-UiTM and student baseline comparison | PASS |

The database backup was created successfully; a separate restore rehearsal was
not performed. No claim of automatic official eligibility verification is made.

All four endpoints returned HTTP 200:

- http://localhost:5173
- http://localhost:4000/api/health
- http://edupath.test:8080
- http://edupath.test:8080/api/health

Frontend responses contain the React root, not Laravel. MySQL, Nginx, Vite and
Express were restarted from their existing configurations because they were not
running when work resumed. No proxy or Windows hosts changes were needed.

## Files changed / added for this task

Application fix:

- `server/recommendationQueries.js`
- `tests/node/recommendationQueries.test.js`

Collection, extraction, matching and import safety:

- `scripts/collect-uitm-esyarat.js`
- `scripts/repair-uitm-pdf-links.js`
- `scripts/collect-uitm-list-supplements.js`
- `scripts/extract-uitm-esyarat.py`
- `scripts/structure-uitm-esyarat.py`
- `scripts/review-uitm-pdfs.py`
- `scripts/collect-uitm-faculty-gaps.js`
- `scripts/prepare-uitm-esyarat.js`
- `scripts/uitm-enrichment-safety.js`
- `scripts/apply-catalogue-enrichment.js` — UiTM-only protection and separate
  duration-source provenance; existing general importer remains compatible.

Verification:

- `scripts/audit-uitm-esyarat.js`
- `scripts/test-uitm-esyarat-browser.js`
- `scripts/diagnose-uitm-query.js` — read-only query isolation.
- `scripts/diagnose-uitm-assessment.js` — rollback-only reproduction.
- `tests/node/uitm-esyarat.test.js`

Evidence and generated outputs:

- `docs/uitm-esyarat-2026-11-08/` — inventory, download chains, pinned preview,
  before/after audit, protected fingerprints, remaining fields, browser evidence,
  manual-download instructions and this report.
- `docs/catalogue-cleanup/uitm-esyarat-2026-11-08-result.json`
- `docs/catalogue-cleanup/uitm-esyarat-2026-11-08-rollback-result.json`
- `docs/catalogue-cleanup/uitm-esyarat-2026-11-08-idempotency-result.json`
- `tmp/uitm-esyarat-2026-11-08/` — downloaded source PDFs/HTML, per-page/table
  extraction and visual review images. Keep these pinned evidence files.
- `dist/` — generated build output.

## Commands

Run future development sessions from `C:\laragon\www\EduPath`: start existing
Laragon MySQL/Nginx, then `npm run dev`. Do not start a second copy while ports
4000/5173 are occupied. No Administrator action is outstanding.

Commands used for this import and verification:

```powershell
Start-Process -FilePath 'C:/laragon/bin/mysql/mysql-8.4.3-winx64/bin/mysqld.exe' -ArgumentList '--defaults-file=C:/laragon/bin/mysql/mysql-8.4.3-winx64/my.ini' -WorkingDirectory 'C:/laragon/bin/mysql/mysql-8.4.3-winx64' -WindowStyle Hidden
& C:/laragon/bin/nginx/nginx-1.28.2/nginx.exe -p C:/laragon/bin/nginx/nginx-1.28.2/ -t
# Only after the configuration test succeeded, with no Nginx listener running:
Start-Process -FilePath C:/laragon/bin/nginx/nginx-1.28.2/nginx.exe -WorkingDirectory C:/laragon/bin/nginx/nginx-1.28.2 -WindowStyle Hidden
npm run dev

node scripts/collect-uitm-esyarat.js
node scripts/repair-uitm-pdf-links.js
node scripts/collect-uitm-list-supplements.js
& 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe' -X utf8 scripts/extract-uitm-esyarat.py
& 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe' -X utf8 scripts/structure-uitm-esyarat.py
& 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe' -X utf8 scripts/review-uitm-pdfs.py
node scripts/collect-uitm-faculty-gaps.js
node scripts/backup-database.js
node scripts/prepare-uitm-esyarat.js

node scripts/apply-catalogue-enrichment.js --preview=docs/uitm-esyarat-2026-11-08/preview.json --apply=92fe2587a5ec59451487eb3b97ce56547d81eb08fc35d25a60ae8b2de16401f0 --backup=C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-16T04-19-25-672Z.sql.receipt.json --result-prefix=uitm-esyarat-2026-11-08 --rollback
node scripts/apply-catalogue-enrichment.js --preview=docs/uitm-esyarat-2026-11-08/preview.json --apply=92fe2587a5ec59451487eb3b97ce56547d81eb08fc35d25a60ae8b2de16401f0 --backup=C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-16T04-19-25-672Z.sql.receipt.json --result-prefix=uitm-esyarat-2026-11-08
# The same apply command was repeated to verify idempotency.

node scripts/audit-uitm-esyarat.js
$env:EDUPATH_PLAYWRIGHT_MODULE='C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
node scripts/test-uitm-esyarat-browser.js
node scripts/diagnose-uitm-query.js
node scripts/diagnose-uitm-assessment.js
npm test
npm run test:integration
npm run build
```

Do not regenerate the applied preview merely to repeat the audit. The importer
checks the exact manifest hash, source bytes, backup freshness and existing record
versions. A future different import needs a fresh reviewed preview and backup.

Backup: `C:\Users\user\AppData\Local\EduPath\backups\edupath-2026-11-16T04-19-25-672Z.sql`
with its `.receipt.json` checksum receipt, outside the web root.
