# EduPath — UAT execution plan (C.7.1 preparation only)

**Historical C.7.1 proposal.** [D.1](uat-testing-report.md) supersedes the participant procedure below with simulated execution only. No recruitment, consent forms, questionnaires or human sign-off are part of D.1. The [formal plan](test-plan.md) retains the case IDs; inventory numbers and [audit](../functionality-audit/README.md) references are provisional, not SRS IDs. The [C.7 baseline](final-testing-report.md) remains 51 technical passes, no current failures and one blocked case. Technical acceptance and public production deployment remain **HOLD**.

## Before inviting participants

- Obtain separate approval to start UAT, including recruitment, participant selection, consent materials, evidence handling and the isolated environment. Do not infer authorization from this plan. No participant count is assumed.
- Offer BM or English. Explain the purpose, voluntary participation, withdrawal process, who can see the evidence and when it will be deleted. For minors, obtain assent and required guardian and institutional permissions before participation. Obtain separate permission for any recording; use written observations by default.
- The facilitator confirms the approved build, [isolated database](environment-qualification.md), synthetic records and expected report totals before each session. Use a fresh browser profile and role-specific temporary credentials delivered privately. Never request a participant's real grades, password, contact details or photo.

## Tasks and observer guide

Give the participant the scenario and task column only. Observe without demonstrating steps. Ask for an explanation before offering help. Record any prompt or intervention; assisted completion is not independent evidence.

| Case and participant | Task | Expected observable outcome |
|---|---|---|
| UAT-01 · Student acceptance · 1–21; audit · consenting secondary-school students | Sign in as synthetic Student S. Use the supplied fictional learner's grades and interests to complete Academic Results and the assessment, then generate a Roadmap. | Independently reaches results and identifies a suggested pathway for the supplied learner. |
| UAT-01 | Compare options, inspect a programme's requirements and source, save the Roadmap and find it again in history. Explain what the recommendation means and what to check next. | Retrieves the same saved choice, distinguishes guidance from an official admission decision and identifies where to verify requirements. |
| UAT-02 · Admin acceptance · 22–36; audit · authorized administrative reviewer | Sign in as synthetic Administrator A. Filter the roster to find the designated synthetic student. Attempt removal only for that protected fixture and explain the outcome. | Identifies the correct target, recognizes the deletion safeguard and confirms the record and history remain. Never bypass a restriction. |
| UAT-02 | Generate and preview the assigned report using the scenario filters. Explain the included population, exclusions and totals. | Names the applied scope and interprets the totals consistently with the independently prepared fixture count. |

Use the [fixture key](test-plan.md#fixture-key): fresh S with H grades, Q scenario answers and C catalogue references; A/M in a separate workspace with a disposable snapshot-only student and a distinguishable comparison record. Select a supported report and range with known included and excluded records. Do not invent admission evidence or use live accounts. Stop on an unexpected write, privacy exposure or wrong target.

## Forms, feedback and evidence

| Prepare before execution | Fields to collect privately |
|---|---|
| Information and consent form | Purpose, language, voluntary consent, withdrawal contact, recording choice, applicable approvals and date. Store separately from task notes. |
| Observer worksheet | Case, participant code, role, date, build, device, language, fixture alias, task, expected vs observed outcome, independent/assisted/incomplete, obstacles and sanitized evidence or issue reference. |
| Participant evaluation and decision | Ask “What did the result mean?”, “What was unclear?” and “What would you change?” Collect written feedback or facilitator notes confirmed by the participant, then explicit acceptance or concerns. Obtain the authorized administrator's sign-off or objections. |

Record the decision for each case separately. Recommend acceptance only when required tasks and explanations are demonstrated independently, the relevant participant decisions are documented and no material safety or comprehension issue remains unresolved. Preserve dissent; do not infer acceptance from silence or average away concerns. Escalate incomplete evidence, unsafe outcomes or conflicting decisions for review and targeted retest. The project owner reviews the evidence before changing the formal plan.

Keep coded notes and any consented, redacted captures in restricted storage outside Git. Record only sanitized summaries and evidence references in the eventual report. Log out, clear session data and local downloads, remove only assigned temporary fixtures, and confirm cleanup. Follow the approved retention and withdrawal arrangements.

## Separate staging handoff — SEC-02 remains BLOCKED

**Scheduled milestone:** the future approved isolated HTTPS staging stage, once the target is provisioned and before technical sign-off. No date or deployment is authorized here. UAT cannot substitute for this check. Preserve references 5,23,28; A3/A4/A6 and the original expectation: **No raw photo URLs or secrets; fail closed. Block if approved staging target unavailable**.

**Prerequisites:** approved staging hostname with a trusted, valid certificate; actual TLS-terminating proxy, documented trusted proxy address and restricted backend; known allowed and disallowed test origins; identified release artifact and dependency manifest; production-mode configuration with separate staging secrets, isolated database and private media storage. Prepare synthetic owner, peer, administrator, test images and reports. Authorize the tester and evidence location.

1. Verify hostname, certificate chain, plain HTTP handling, trusted scheme forwarding and backend isolation. Confirm untrusted forwarding cannot authorize insecure access.
2. Through the real proxy check allowed and denied CORS requests and preflights; inspect HSTS, CSP, framing, MIME and referrer protections and private no-store behaviour on sensitive responses, including errors.
3. Check authorized photo access and denial for anonymous, peer and revoked sessions. Confirm detached images and static aliases are inaccessible; reject invalid and oversized uploads. Inspect errors for private data.
4. Verify report authorization and exported field allowlists against synthetic records. Record sanitized response evidence, date, artifact identifier, proxy configuration reference, expected/actual outcomes and cleanup. Record a failure for a violated control; do not pass with missing evidence.

Retain the [security report](security-testing-report.md) risk register: script-readable tokens, offline logout, restart-sensitive single-instance throttling, mailbox verification gap, detached media retention, unresolved Prisma fault attribution and unverified infrastructure/artifact. C.7 recorded 12 high and one moderate full-tree entries and four high with development dependencies omitted. These overlap; packaging isolation is not a patch. No risk acceptance or production clearance is implied.
