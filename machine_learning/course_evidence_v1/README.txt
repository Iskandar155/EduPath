EDUPATH PHASE 4A - COURSE ACADEMIC EVIDENCE / RESEARCH PREPARATION v1
Date: 2026-12-07. RESEARCH ONLY. NO TRAINING OR PRODUCTION INTEGRATION.

DELIVERED / NOT CLAIMED
Read-only Prisma inventory using existing exact five-field identity mapping.
125 programmes / 349 offerings: Computing 52, ICT 6, Business 115, Accounting 29,
Engineering 147 offerings. Universities: UPSI 4, UiTM 219, UTM 86, UTHM 40.
466 programmes in these four universities were inspected; 341 were excluded by
exact field identity or destination-level scope. No fuzzy category assignment.
The DB contains 473 programmes total; other providers are not target universities.

Each programme/offering retains official code, campus, session, qualification,
original requirement rules, metadata/source provenance and immutable evidence hash.
All 12 catalogue subjects were considered: MATH, SCI, BI, BM, HIST, CS, DT,
ADDMATH, GEO, ISL, PJPK, PSV. They are reference vocabulary, NOT grades from any
student. Additional subjects are not automatically relevant because they exist.

4,188 subject-offering entries are UNKNOWN. Zero mappings are human-approved.
This is a populated identity/source inventory and review workflow, NOT a validated
academic map. Only stored local evidence was audited: official websites/PDFs were
not re-fetched. Stored VERIFIED flags retain their original scope and do not
certify a Form 3 curriculum bridge. No independent official curriculum bridge was
established during this audit; UNKNOWN must not be read as evidence of irrelevance.
Inventory includes incomplete/archived references, whose existing statuses remain
in evidence; it is not the live visible-course count or a recommendation list.

FILES
catalogue_snapshot.mjs: explicit SELECT-only programme/offering/subject exporter;
  uses RepeatableRead; no student delegates, no seeds/migrations/writes to MySQL.
catalogue-2026-12-07/mapping.json: versioned mappings plus full stored evidence.
catalogue-2026-12-07/source-audit.json: counts, exclusions and source limitations.
labelling-rubric-DRAFT.txt: proposed three classes; DEFERRED retains null target.
templates/mapping-review-template.json: source/subject review questions.
templates/pair-review.json: two independent reviews plus separate resolution;
  course identity is an actual catalogue example, but student/reviewer/target
  fields are deliberately blank. No student example or judgement is supplied.
templates/approval-DRAFT.json: export disabled, no fabricated approval.
make_templates.py: regenerates blank templates into a NEW directory only.
prepare.py: standard-library audit, validation, grouping and gated JSON export.
test_prepare.py: artificial in-memory unit fixtures, NEVER genuine human reviews.
test-results.json: observed commands/results and limitations.

REVIEW WORKFLOW
1. Keep the captured catalogue immutable. Create a NEW reviewed mapping revision.
   Review exact programme, offering, campus/session and source document version.
2. Examine official course curriculum/module demands AND relevant Form 3 content.
   Record exact URL, locator, content hash, local redacted evidence file and a
   genuine reviewer rationale bridging the two. SPM admission grades, programme
   names, broad fields, AI suggestions and earlier five-field models are NOT
   sufficient course foundational evidence. Preserve ALL/ANY/AT_LEAST intact.
3. Leave UNKNOWN when unclear. RELEVANT requires a real mapping review reference
   and sourceRefs with CURRICULUM_TO_FORM3_BRIDGE / VERIFIED_REFERENCE plus local
   matching evidenceFile. NOT_ESTABLISHED is not a negative ability judgement.
   No weights or minimum Form 3 grade cutoffs are generated.
4. Genuine educators/course experts calibrate the DRAFT rubric and evidence
   coverage. Freeze a separately approved rubric hash; do not rename this draft
   as approved merely to pass validation. No readiness class is auto-assigned.
5. Obtain institutional approval and appropriate participant/guardian consent
   before real collection. Use a stable random pseudonym R-<16 uppercase hex>,
   never a name, IC, email, phone or an unhashed university student ID. Keep the
   identity linkage with the authorised custodian outside this repository.
6. Manually prepare the pair worksheet from approved frozen academic evidence.
   Preserve null grades and explain missing evidence. No production student
   export or collection endpoint is provided. Synthetic cases stay SYNTHETIC_DEMO
   and cannot pass the reviewed-training exporter, even with apparent approvals.
7. Two genuinely independent registered reviewers record observed academic
   evidence, course relevance, preparation needs, uncertainty and rationale under
   the same rubric. No interest scores/mode/old model targets in their packet.
   DEFERRED or incomplete reviews retain blank labels. A separate coordinator
   documents resolution; no forced consensus or automatic majority decision.
8. An authorised custodian provides an approval manifest binding EXACT bundle,
   mapping and rubric hashes plus local attestation hash, validity, consent scopes,
   genuine reviewer register and separate coordinator. Each consent entry is:
   {studentRef: "<random pseudonym>", status: "ACTIVE", validFrom: "YYYY-MM-DD",
    validUntil: "YYYY-MM-DD"}, keyed by the pair's consentRef.
   Withdrawn, expired, absent or mismatched consent prevents export.
9. Use check first; export only to a NEW directory. Approval must be renewed after
   evidence, mapping, review or resolution changes. Never edit evidence to force a
   label through. Local files/hash checks cannot prove institutional authenticity:
   genuine approval, consent, reviewer independence and withdrawal monitoring
   remain human responsibilities. The script does not issue or solicit approval.

DATA / EXPORT SPECIFICATION
One row = student-course-evidence pair. Pair template is the executable shape;
validator rejects unexpected pair/bundle/review/resolution properties.
Predictors use a strict constructed allowlist (38 columns):
  selected_field, qualification_level;
  for each of the 12 documented subject codes:
    <CODE>_grade (original accepted grade or null),
    <CODE>_observed (boolean),
    <CODE>_course_relevance (RELEVANT / NOT_ESTABLISHED / UNKNOWN).
No imputation, grade weighting or ordinal target encoding occurs here. A later
training request must fit any preprocessing only on training folds. No course ID,
offering ID, university name/ID, student/reviewer identity, interest score,
workflow mode, consent or approval flag becomes a predictor. Course context comes
from reviewed subject relevance, field and level, not an ID lookup shortcut.
Identical descriptors can legitimately give identical future predictions.

training.json: array of {features: <allowlist>, target: <approved class>}.
provenance.json: row index, pseudonymous student/pair, course mapping/hash,
  reviewer references, partition and cvGroup. NEVER feed provenance to a model.
COMPLETE.json: source bundle digest and SHA256 of BOTH output files. Incomplete
outputs must not be consumed. Existing folders/files are never overwritten.
No reviewed training export was produced in this phase.

GROUPING / LEAKAGE
All pairs/attempts belonging to a stable studentRef are assigned together using a
deterministic SHA256 ordering, approximately 20% students in HOLDOUT (at least
one); the rest TRAIN. At least two independent students are required even to
prepare this proposed split. cvGroup is the same pseudonym, kept in provenance
only. A later GroupKFold/StratifiedGroupKFold must use it WITHIN TRAIN, not split
pair rows randomly. Do not tune against holdout. Stable pseudonyms across all
attempts are a custodian obligation; software cannot detect one person assigned
multiple aliases. Class/field coverage, sample size, school/time shifts and a
separate unseen-course-family split still require study design/calibration.
This deterministic proposal is not evidence that a tiny dataset is adequate.

EXACT WINDOWS CMD COMMANDS (run from repository root)
cd /d C:\laragon\www\EduPath
machine_learning\.venv\Scripts\python.exe machine_learning\course_evidence_v1\prepare.py audit --mapping machine_learning\course_evidence_v1\catalogue-2026-12-07\mapping.json
machine_learning\.venv\Scripts\python.exe -m unittest discover -s machine_learning\course_evidence_v1 -p test_prepare.py -v
machine_learning\.venv\Scripts\python.exe -m unittest discover -s machine_learning\data_collection -p test_workflow.py -v
node --test tests/node/courseRecommendation.test.js tests/node/courseRoadmap.test.js

Expected rejection (blank/unapproved worksheet, no files created):
machine_learning\.venv\Scripts\python.exe machine_learning\course_evidence_v1\prepare.py check --mapping machine_learning\course_evidence_v1\catalogue-2026-12-07\mapping.json --bundle machine_learning\course_evidence_v1\templates\pair-review.json

Optional new local read-only inventory, choose a NEW folder name first:
node machine_learning/course_evidence_v1/catalogue_snapshot.mjs machine_learning/course_evidence_v1/catalogue-next
Optional fresh blank worksheets (NEW folder):
machine_learning\.venv\Scripts\python.exe machine_learning\course_evidence_v1\make_templates.py --mapping machine_learning\course_evidence_v1\catalogue-2026-12-07\mapping.json --out machine_learning\course_evidence_v1\worksheets-next

FUTURE ONLY, after genuine approvals exist (paths are placeholders, not supplied approvals):
machine_learning\.venv\Scripts\python.exe machine_learning\course_evidence_v1\prepare.py check --mapping <reviewed-mapping.json> --bundle <reviewed-pairs.json> --approval <authorised-grant.json> --rubric <approved-rubric.txt>
machine_learning\.venv\Scripts\python.exe machine_learning\course_evidence_v1\prepare.py export --mapping <reviewed-mapping.json> --bundle <reviewed-pairs.json> --approval <authorised-grant.json> --rubric <approved-rubric.txt> --out <new-output-folder>

PRESERVATION AND RESULTS
16 new tests + 30 existing research-workflow tests + 35 course service tests pass.
No original synthetic CSV, ML artifacts, old scripts, MySQL records, Prisma,
assessment, UI, saved roadmap or production classifier was changed. All task
files are under this NEW research folder. Original CSV integrity and in-memory
mapping/bundle preservation are explicitly tested. No dependencies installed.
Frontend build not run: no production/frontend files changed. No model training,
evaluation accuracy, human approval or production ML readiness is claimed.

Remaining: authoritative curriculum bridge review for every relevant course,
approved calibrated rubric, genuine consent/reviews, sufficient independent
students and validated feature/coverage protocol. Current UNKNOWN mappings are
intentionally not eligible for training; the exporter fails closed.
