# EduPath — consolidated technical testing report

## F.7 restricted staging update

31 December 2026 MYT: [SEC-02 passed on restricted HTTPS staging](security-testing-report.md#f7--sec-02-staging-retest) after the notification query correction in 5917d42. The blocked results below are historical. This closes the original staging checkpoint, not a new 54-case run against DeepSeek. Public release and real-student AI remain on HOLD.

## E.3 DeepSeek verification

**Focused synthetic verification passed on 30 December 2026 MYT. Real-student inference and public deployment remain on HOLD.** The [updated case checkpoints](test-plan.md#e3-current-recommendation-checkpoints) apply to 50d076c. The 53/54 figure below describes the previous engine only. No new full-suite pass rate is claimed. SEC-02 remains BLOCKED pending actual isolated HTTPS staging.

### Method and observed results

Edge 159.0.4402.78, desktop 1645 × 928. The existing Laragon frontend and health endpoint were available on edupath.test:8080. Only the test browser forwarded API requests to a separate loopback instance of the real Express app on port 4105 with isolated MySQL, not the ordinary port 4000 database. No artificial HTTP responses for these browser journeys. Manual inspection also used the built UI directly on the isolated origin. This is not an edge/proxy certification.

One synthetic Form 3 Student entered Mathematics A, Science A, English C, Bahasa Melayu C and History B, then submitted the 15-item assessment. The highest score was Computing (15/15). Each generation returned HTTP 200 with DEEPSEEK and deepseek-flash; each save returned 201 with matching persisted revision.

| Live workflow | Options submitted: packages / post-SPM / degrees | Displayed | Offering / requirement joins | Provider tokens: input (cached) / output |
|---|---:|---:|---:|---:|
| Custom: Engineering | 2 / 19 / 24 | 2 / 3 / 3 | 9 / 39 | 2,564 (0) / 90 |
| Assessment: Computing | 2 / 8 / 23 | 2 / 3 / 3 | 25 / 147 | 1,938 (1,792) / 97 |

- The manual field changed the candidate pool without changing the student's grades. Engineering included UTHM UB6521001 and UiTM EC222/EM222; Computing included CS110, CS250 and CS251. The model selected Mathematics (A) for six Engineering cards and one Computing package. Every displayed reason on both plans matched its local English and BM rendering. Reasons are constrained templates, not free-form career advice. Neither plan had sourced career examples; the interface reported the gap.
- Compared saved packages and subjects, level, programme identity, offering and campus, applicable requirement IDs, route, scope, session, verification status, source link and nested conditions to isolated records. This verifies fidelity to catalogue data, not independent verification of official policies or admission eligibility. Only a bounded shortlist is ranked, not every programme.
- Switching to Matriculation versus Diploma changed the comparison rows. Both pathway names matched active database entries. Compare Pathways uses catalogue and assessment context, not a second model verdict. The explicit classic link still supports Explore My Interest → Engineering → Compare Roadmaps, using academic-form3-tree-v1 and hybrid-interest-academics-v1. It is not the retired fitted catalogue-tree-v2 or a DeepSeek fallback.
- A fresh login opened both saved Roadmaps from History. The Engineering download was a 41,192-byte file with PDF signature; no claim of complete PDF text verification. [E.2](../deployment/deepseek-integration.md) supplies retained bilingual download and custom duplicate-request evidence.
- Fresh offline checks: six adapter tests passed. With the isolated catalogue, in-memory synthetic answer vectors and mocked transport, both modes produced matching field-specific options for all five fields. Mathematics A → E changed the outgoing grade, revision and grade-linked guidance; empty input did not impute grades. Unsupported HEALTH and tied leaders did not invoke the provider. These checks establish signal handling, **not** live grade-only causal ranking changes, ranking quality, predictive accuracy or real user acceptance.
- Two generation calls, two balance reads. Total 4,502 prompt tokens including 1,792 cache hits, 187 generated. At [published Flash peak rates](https://api-docs.deepseek.com/quick_start/pricing), estimated USD 0.001048 (2,710 misses × 0.30 + 1,792 hits × 0.006 + 187 output × 1.20, divided by one million). Balance USD 2.99 before and after at displayed precision; this does not imply free usage. No more paid calls allowed by the local verification harness.
- Development: 26 tables, 15,857 rows; identical before/after digest b7bb0c28a352fd82ef7381227d04adef5af508518293da4c056529b598ac5430. All 11 isolated reference sets matched, 29 FK mappings checked, nine completed migrations. Retained only the requested synthetic demo account and its associated lab records for inspection. Retire them before any test requiring an empty lab. Credentials and private evidence are not Git assets.
- Local evidence in tmp/e3/: check.log, service.log, interest.png, assessment-en.png, assessment-bm.png, custom-en.png, custom-bm.png, assessment-details.png, custom-details.png, compare.png, classic.png and history.png. Screenshots use synthetic data. The prior [Decision Tree report](decision-tree-testing-report.md) remains separate.

### Remaining acceptance work

Do not carry forward the classifier's eight historical case passes as AI results. Peer isolation and restart tests with new AI snapshots, concurrent saves under provider latency, adapted regression and simulated Student acceptance remain outside this short check. Resolve minors' privacy, processing and retention conditions before real access. No production infrastructure or deployment was tested.

## Historical C.7 and D.1 baseline

30 December 2026 (MYT) · C.7 technical baseline 877197be189928c15c90f5dc63b06227511cb331 · updated with D.1 simulated UAT on e8b5876

**51 of 52 technical cases passed. SEC-02 is blocked, not failed.** The plan requires an approved staging target. Local HTTP and simulated production checks do not establish how a real HTTPS proxy serves private data. Technical sign-off and public deployment remain **HOLD**.

## 1. Introduction and testing objectives

Determine whether the approved workflows operate together, preserve ownership and historical data, follow the documented recommendation policy and recover safely from failures. Separate verified behaviour from predictive performance, user acceptance and deployment readiness.

## 2. Testing scope

The plan covers 36 interfaces, three integration boundaries, eight classifier and recommendation cases, two role journeys, one regression gate, two security cases and two simulated acceptance journeys. This consolidation does not repeat accepted suites or alter the application.

## 3. Testing methodology

Use synthetic roles, controlled inputs and negative controls. Check user-visible outcomes against stored records, HTTP responses and exported content. Retain evidence where the relevant behaviour is unchanged; repeat affected checks after corrections. A failure or required blocked step prevents a grouped pass. Count final case decisions once, not every assertion or retry.

## 4. Testing environment

Windows, local Laragon and isolated loopback services; MySQL 8.4.3, Node 24.18, npm 11.16, Python 3.12.14, scikit-learn 1.9.1. The isolated catalogue preserved relationships without importing personal records. Browser observations from earlier stages include Edge desktop, representative narrow screens and BM/EN. No production target was tested.

## 5. Testing tools

Node test runner, Python unittest, Playwright/Edge, Express HTTP probes, Prisma and read-only comparison queries, binary-log review for the historical discrepancy, npm audit and Vite build. Private logs and screenshots are supporting evidence, not deployable assets.

## 6. Test case design and requirement traceability

The [plan](test-plan.md) links IDs to the [interface inventory](../interface-implementation-inventory.md), [interaction audit](../functionality-audit/README.md), security findings and documented model rules. References are provisional pending authoritative SRS and numbered use cases. This is not a complete requirements traceability certification.

## 7. Functional testing results

UI-01–36 passed: two authentication, 19 Student and 15 Administrator interfaces. Each received a fresh probe in C.2. Of 218 applicable checkpoints, 50 used fresh observations alone, 75 combined new and retained evidence and 93 used unchanged approved evidence. Ten intentionally disabled and eight unsupported groups were excluded, not credited as passes.

## 8. Integration testing results

INT-01–03 passed across 25 fresh C.3 checkpoints. Forced snapshot failure rolled back both writes; concurrent valid saves retained coherent history. Competing workers delivered once per due time, with snooze and two-tab state verified. Peer access was denied or owner-scoped; owner records and revocation survived API restart.

## 9. Historical Decision Tree testing results (not DeepSeek)

DT-01–08 passed on the then-active catalogue-tree-v2 for Computing, ICT, Business, Accounting and Engineering. Interest selects candidates; the classifier uses mapped grade-group means, counts and degree indicator. Missing mapped inputs cause abstention rather than an invented failing grade. Site evidence checks, ordering and saved-history handling are separate from classification.

| Independent comparison design | Result |
|---|---:|
| Grade vectors × mapped programme-offering profiles | 17 × 62 |
| Matching policy classifications / comparisons | 1,054 / 1,054 |

The independent rule expected Strong Foundation for central ≥7 with support absent or ≥5, Preparation Priority for central <5 or present support <3, Developing Foundation otherwise. Changing Mathematics A→E→A moved the mapped CS110 example Strong Foundation→Preparation Priority→Strong Foundation; the History-only control preserved order and labels. This establishes functional agreement for the sample, not admission eligibility or real-world predictive accuracy. No independent labelled outcome dataset or predictive metrics are claimed.

## 10. System and end-to-end testing results

E2E-01 initially failed during concurrent Roadmap saving and notification checks. C.5.1 recorded three successful overlapping saves (201), unread requests (200), session continuity and subsequent retrieval. E2E-02 passed; administrator operations, reports and exports did not require a full replay. Both journeys now pass using accepted unaffected steps and targeted retests. Separate post-logout checks support the result where a helper referenced an undefined base; the helper failure is not counted as success.

## 11. Regression testing results

REG-01 originally failed, then passed on reviewed C.6.1 evidence. Selected suite counts below overlap and must not be summed.

| Suite | Original and reconciled evidence |
|---|---|
| Node | 406/413 initially; affected 66/66 after harness corrections, 413/413 reconciled by identity |
| Python | 158/158 project tests |
| HTTP/MySQL | 1,537/1,537 assertions; separate assessment API 61/61 and academic API/security 31/31 |
| Edge | Initial 6/12, then 10/12 after fixture work. C.6.1 full run 11/12; the remaining case passed both scheduled repeats after title selection. **12/12 reconciled, not one uninterrupted run.** |

## 12. Security testing results

SEC-01 passed. Fresh isolated checks verified hashing, throttling and recovery, independent sessions across API restart, revocation and logout-all. Targeted suites passed 19/19 plus two selected export tests. Unavailable identity verification denied access with 503 without expelling a valid session. Invalid sessions remained denied.

SEC-02 is blocked at the actual HTTPS/proxy boundary. Local ownership, media, validation, private response and configuration evidence supports only part of this case. The full audit still reports 12 high and one moderate package entry; omit-dev reports four high. Neither reported a critical entry. Prior packaging excluded affected standalone modules; it did not patch them or certify the deployment artifact.

## 13. Defect identification and resolution

| History | Classification and disposition |
|---|---|
| C5-01 (b0c6971 → cfc5f84) | Application error mapping caused unexpected logout. Temporary failures now deny without false authentication rejection. Exact internal Prisma failure remains uncertain. |
| C6-01 (e6a9360 → 877197b) | Application sent creation-only templateKey on edit. Corrected client; strict PUT retained. Fresh owner edit succeeded; foreign and invalid mutations left the row unchanged. |
| C6-02 (same regression checkpoints) | Observation and order assumptions: a popup could disappear before badge convergence, and notification order could differ from task creation. Observe from before delivery and target the named BM popup. Three of four post-change scenarios passed overall including both final repeats. No confirmed production delivery fault in scope. |

## 14. Database integrity verification

The original C.6 discrepancy was one UPDATE after the diagnostic window, no inserts or deletes. Reconstruction identified only reminderState.roadmap.version on one existing Student. Credentials, profile, status and session version did not change. The responsible individual is unknown. No restoration was performed. This finding comes from the C.6.1 investigation, not from later matching hashes.

C.7 verified the distinct lab target, 11 reference sets, 29 foreign keys and nine matching migration checksums in both schemas. Synthetic records were cleaned up. All 26 development tables (15,857 rows) matched before and after, including catalogue data. See the security receipt below. No migration or model changes. Tree SHA-256: 12d182570a49149d934c926737b81d03240305ff918fd3fccbe9466374ceeb23.

## 15. Overall technical testing summary (historical, before E.2)

Coverage = (pass + fail) / planned. Pass rate = pass / (pass + fail). A blocked attempt contributes to neither conclusive decisions nor passes.

| Category | Planned | Attempted | Pass | Fail | Blocked | Pending | Coverage | Pass rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Functional | 36 | 36 | 36 | 0 | 0 | 0 | 100% | 100% |
| Integration | 3 | 3 | 3 | 0 | 0 | 0 | 100% | 100% |
| Decision Tree | 8 | 8 | 8 | 0 | 0 | 0 | 100% | 100% |
| System | 2 | 2 | 2 | 0 | 0 | 0 | 100% | 100% |
| Regression | 1 | 1 | 1 | 0 | 0 | 0 | 100% | 100% |
| Security | 2 | 2 | 1 | 0 | 1 | 0 | 50% | 1/1 |
| Technical subtotal | 52 | 52 | 51 | 0 | 1 | 0 | 98.1% | 51/51 |
| UAT (simulated) | 2 | 2 | 2 | 0 | 0 | 0 | 100% | 2/2 |
| All formal cases | 54 | 54 | 53 | 0 | 1 | 0 | 98.1% | 53/53 |

At C.7, 52/54 had been attempted and 51/54 passed. After D.1, all 54 have been attempted, 53/54 passed and SEC-02 remains blocked. The 100% pass rate among conclusive decisions is not full completion.

## 16. Testing limitations

No claim beyond tested platforms, concurrency windows or catalogue mappings. Browser token access, offline logout, volatile single-instance throttling, unverified mailbox ownership, detached photo retention, dependency exposure and actual infrastructure require explicit review. No risk acceptance is inferred.

## 17. Technical testing acceptance conclusion

Final local checks: Laragon on 8080 and Vite on 5173 returned the EduPath page (200). Proxied and direct API health on 8080 and 4000 returned 200/ok. Git whitespace, new report whitespace and local document link checks passed. The index was empty after the approved C.6.1 checkpoint.

Accept the recorded passing cases within scope. Keep final technical approval on hold until SEC-02 has a conclusive passing result. The production build passed with a large-chunk warning. No C.7 interface or Decision Tree edits; this is a change check, not a new visual audit.

## 18. Simulated UAT and remaining release requirements

[D.1 simulated UAT](uat-testing-report.md) used synthetic accounts in Edge against an isolated copy. UAT-01 Student passed 14/14 tasks and UAT-02 Administrator passed 10/10. Completion and final task pass rate were both 24/24 (100%). These represent two formal cases, not independent participant feedback or human sign-off. History required explicit navigation after saving; a temporary badge/inbox mismatch resolved within one polling interval (28.5 s observed on follow-up).

Obtain an approved isolated HTTPS staging origin and matching artifact, exercise the SEC-02 edge checks and attach sanitized results. Public production remains HOLD.

## 19. Evidence and report references

- [Qualification](environment-qualification.md), [functional](functional-testing-report.md), [integration](integration-testing-report.md), [Decision Tree](decision-tree-testing-report.md).
- [Journeys](system-testing-report.md), [C5-01 retest](defect-C5-01-resolution.md), [original regression](regression-testing-report.md), [C.6.1 resolution](regression-defect-resolution.md).
- [B.5 security matrix](../security-assessment/final-verification.md), [C.7 security results, database fingerprint and risks](security-testing-report.md).
- Existing private illustrations of tested states, not publication attachments: tmp/c3/INT-01.png, tmp/c4/DT-08-compare.png, tmp/c5/01-dashboard.png, tmp/c51/afterD.png and tmp/c51/bm.png. Use the associated assertions for persistence and ownership evidence.
