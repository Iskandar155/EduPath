# Phase 5H · Programme review and admission evidence · 15–16 December 2026

Base 73b6ae2a9c6af674ec2eccce1dc0f39eb510f618. Local Laragon MySQL catalogue, read-only.
The application adds a reversible evidence layer; no requirement row, approval, programme, historical plan, student or model file was edited. Not a certification of current admission conditions.

## What changed

| Catalogue measure | Before | After |
|---|---:|---:|
| Programmes / offerings | 473 / 1,043 | 473 / 1,043 |
| Named candidates / exact offerings | 165 / 437 | 194 / 512 |
| General routes / offerings | 5 / 7 | 5 / 7 |
| In scope / outside / needs review | 170 / 183 / 120 | 199 / 192 / 82 |
| Complete / partial / unverified programmes | 0 / 74 / 96 | 0 / 197 / 2 |
| Complete / partial / unverified reachable offerings | 0 / 91 / 353 | 0 / 472 / 47 |
| ML programmes / offerings | 36 / 62 | 36 / 62 |

Same original cohort of 170: 169 now partial and one unverified. Of 29 additions, 28 partial and one unverified.
A programme is partial if at least one candidate offering has **some** supported reference evidence.
This does not transfer to its siblings. 30 programmes have at least one unresolved offering.
No whole programme is VERIFIED: no complete route-by-route assurance for each site, mode, session,
general conditions, electives, grades, MUET, interviews, tests, exceptions and continuation notes.
A previously verified clause remains a clause, not a complete award. No admission decision uses Form 3 grades.

| Selected field | Named Post-SPM | Degrees | Named offerings | Extra general offerings |
|---|---:|---:|---:|---:|
| Computing | 5 | 21 | 68 | 3 |
| ICT | 5 | 12 | 41 | 2 |
| Business Studies | 19 | 41 | 207 | 4 |
| Accounting | 5 | 3 | 35 | 4 |
| Engineering | 16 | 68 | 164 | 6 |

AC120 is shared by Accounting and ICT. General routes are not additional degree programmes.
Unique inventory: 44 diplomas, 145 degrees, 3 foundations, 5 matriculation and 2 STPM records.
These counts include general routes. No promise of progression, intake, admission or credit transfer.

## How to inspect the evidence

- [All 120 decisions](../../shared/phase5hReview.json): exact identity, field of study, faculty, rationale, decision, field, date and public sources. Decisions are EduPath planning interpretations, not institutional endorsements. A pending link can be a failed match, old plan, entry list or minor, not evidence for inclusion. Eight uncoded legacy records lack matching offerings; the four pre-existing browse-only samples are not recommendations. No guessed IDs or active-intake claims.
- [All 473 records](coverage.json): compare with [baseline](../final-roadmap/inventory.json). Join on id. Includes original offering IDs, publication, course scope, and evidence for all 519 reachable offerings. Rows without mapped fields can be general routes. Route entries keep general and specific requirement IDs separate; sourceIndexes are zero-based indexes into sources. Stored pathway names are not confirmation of availability. Page numbers refer to PDF viewers. Empty arrays do not mean no conditions apply.
- Positive links need documented specialist content, multi-module application or a named track, not an occupational title or a generic faculty. Examples: [CS261](https://fskm.uitm.edu.my/v5/en/component/content/article/32-cs261-bachelor-of-statistics-in-data-analytics-honours-sarjana-muda-statistik-dalam-data-analitik-kepujian?Itemid=154) and [CS249](https://fskm.uitm.edu.my/v5/en/component/content/article/36-bachelor-of-science-hons-mathematics-cs249?Itemid=154&catid=68). Accounting for CS249 refers only to the optional track. Engineering-related technology and teacher training remain their original qualifications. Outside decisions require positive evidence of a different specialism. The remaining 82 need the missing programme, code or discipline evidence stated individually. No claim that every search located a full curriculum.
- Student and admin visibility use the same identity checks. Each new named programme participates via existing Top 3, Next Options and exploration for its field. Grades, assessment tie resolution, Custom selection, ranks and model checks remain unchanged. Non-pilot reference order is not a prediction. Guidance is added after inference and frozen with new selections; old snapshots use their original references. A live URL can change even when a snapshot does not.

## Source checks and limits

[UPU](https://online.mohe.gov.my/epanduan/) was not used as blanket proof. Institution records and exact source pages take precedence over search snippets. No new intake approvals.

- [UiTM e-Syarat](https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat): 255 document comparisons against the prior extraction; 244 code matches, seven without paired text, two identity exceptions and two changed documents. The [public comparison pins](../../server/uitmPins5h.json) retain only 93 in-scope matches (327 offerings). Compare PDF bytes to the extraction hash, programme identity, general and specific text by route, then pin the reviewed offering and clauses. Not a fresh human reading of all pages or independent validation of every extracted column. Different intake, mode or absent catalogue data stay uncertain.
- Reviewed [CS110](https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-CS110.pdf) p.1; [AC120](https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-AC120.pdf) p.1 differs from the faculty record on Mathematics. [EE222](https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-EE222.pdf) and [EE223](https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-EE223.pdf) October 2026 pp.1–2 omit the prior APEL block. Treat the old clauses as historical, not proof that the alternative is accepted or prohibited. Original clauses preserved for comparison.
- [UTM local 2026/27](https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf): exact code on the programme pages, academic session, source hash and route page ranges. Separate summaries for construction p.72 and accounting p.94. Programme 454 (416/417): listing p.15 UT6481007 conflicts with UT6214001 on the AI conditions p.141. Both remain NOT_VERIFIED. No transfer to SPACE/IDP.
- [SPACE part-time diplomas](https://space.utm.my/wp-content/uploads/2025/10/Diploma-Separuh-Masa-Terkini_compressed.pdf#page=2): seven diploma names, 14 additional exact sites, general conditions plus the relevant subject group. [Foundation](https://space.utm.my/foundation/) separates three streams; [BBA FAQ 3](https://space.utm.my/bba/) distinguishes general and programme MUET conditions. Sessions not confirmed. Remaining UTM exceptions: 13 archive-only, 23 IDP general-only, eight without applicable sources (495, 536, 540, 498, 538, 510, 509, 503), plus both AI sites.
- [UTHM 111-page edition](https://study.uthm.edu.my/images/requirement/2026/BUKU%20-%20SYARAT%20KEMASUKAN%20FULL%20VERSION%20-%2020260315_compressed.pdf): corrected nine undated programme references using exact code locations in the STPM, Matriculation/Foundation and Diploma sections. Civil Engineering now 15/44/66 (previous 17/48/71). Other historical extractions have not all been revalidated against replacement editions. For 361, the [faculty entry table](https://fsktm.uthm.edu.my/syarat-kemasukan-program/) explicitly names the computer science software specialisation under BIP. Use only as a partial title match, not a code correction or substitution of the differently titled engineering degree. For 332 (294) the [IoT brochure](https://fkee.uthm.edu.my/images/2026/programmeOffered/BTech-IoT-FKEE%20UTHM%20Brochure.pdf) supports curriculum relevance only. No exact admissions table found.
- [UPSI FKMT](https://kemasukan.upsi.edu.my/wp-content/uploads/2026/06/FKMT.pdf) cached 2026 pages 4/5: match on codes, different MUET bands, interview and separate pathways. The current link and pamplet_2026.pdf redirected to the homepage; do not treat these as live confirmations. The diploma PDF redirected to a PDF. [KPM](https://www.moe.gov.my/storage/files/shares/Bahagian%20dan%20Unit/Bahagian%20Matrikulasi/Program%20Matrikulasi%2013022025.pdf) pp.2–6 support separate matriculation examples, not session approval. An older MPM STPM link failed DNS locally; [MPM portal](https://portal.mpm.edu.my/images/dokumen/calon-peperiksaan/stpm/Peraturan_dan_skema/Peraturan__Skema_STPM_2026_2942026_FINAL.pdf) is a review lead, not automatic replacement of a different revision.
- [Other document bindings](../../server/guidePins5h.json) are programme references only. A database edit invalidates the corresponding new pin. It does not invalidate an independent, pre-existing verified clause. The checks are offline at runtime, not monitoring of future source changes. Missing metadata across reachable sites overlaps: 382 sessions, 351 modes, 158 campuses, 43 codes. Require a fresh check of all applicable pathways before any future upgrade.

## Verification and reproduction

Windows CMD, existing trusted installation with Laragon running, private catalogue and Python assets present:

```bat
cd /d C:\laragon\www\EduPath
node scripts\audit-5h.mjs
node scripts\check-final-catalogue.mjs
node --test tests/node/phase5h.test.js
node --test --test-concurrency=3 tests/node/*.test.js
for /f "delims=" %i in ('rg --files machine_learning -g "test*.py"') do machine_learning\.venv\Scripts\python.exe "%i"
npm run build
npm run dev
```

The read-only catalogue comparison tests both workflows for every field, compares exact identities, campuses and statuses across selected and explored courses, and exercises general route pages and actual catalogue-tree-v2. One initial concurrent run failed its prediction-presence assertion; subsequent runs passed. No timeouts, hashes or ML rules relaxed. The model measures synthetic policy agreement only.

Optional: node scripts/audit-5h.mjs --export emits a new local tmp/5h-coverage.json; node scripts/check-5h-uitm.mjs requires the original private structured extraction, archived PDFs and network and creates tmp/5h-uitm-pins.json. Both refuse replacement. Review changes manually; neither publishes a decision. See PUBLIC-REPOSITORY.txt for clone limits.

- Node: 365 passed. Browser: six passed with the Playwright module and isolated demo environment configured; gated persistence skipped in that run, then passed separately twice against isolated synthetic MySQL with npm run dev on 5275/4105. Tested authenticated save/retry, history, ownership, source anchors, PDF, navigation, responsive layouts and language. Inspected the first pages and extracted text of the synthetic BM/English PDFs. Not all course permutations were visually inspected. No real-student write test.
- Python: 156/157 across 11 files. Historical experimental_academic_interest/test_experiment.py checks a frozen application file, not a failing model checksum. SHA-256 for src/adminPresentation.js at 88f29f5^ equals expected 176877899b1a7fb17c32b2fa92e8a2254f20b7ab0e35f65b6b6abc1368562b44; Phase 5B changed it to acc9ff317aaa75158480f91e9780d0d160dd1d8c132187fa690caf3fc5c2b20a. Neither manifest nor historical artefacts changed.
- Vite production build passed with a large-chunk warning. Some concurrent Node tests reported HMR port contention; the isolated dev launch succeeded. Run node scripts/audit-public-stage.mjs --local-identity-check after staging.
