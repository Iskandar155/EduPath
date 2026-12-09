EDUPATH DATASET REVIEW WORKFLOW
==============================
Status: blank human-review template for 100 SYNTHETIC profiles.
No expert approval, completed reviews or new target labels are supplied.
No training, MySQL access or live application changes occur in this workflow.

Purpose
-------
Document whether a field is worth exploring using BOTH recorded Form 3 academic
evidence and career interests. This is not an admission or career-success decision.
Use the existing future_labelling_rubric.txt as a DRAFT pending qualified review.
Agree grade/evidence anchors and a rubric revision before substantive labelling.

Open outputs/dataset-review-2026-12-04/EduPath_Dataset_Review.xlsx.
Five worksheets have distinct jobs:
1. Case Review: one row per profile, general academic and interest reasoning.
2. Field Review: five rows per profile, separate evidence for each field.
3. Resolution: coordinator's record after independent reviews; final fields blank.
4. Evidence: the actual five grades and five raw interest totals copied from the
   ORIGINAL unlabelled CSV, with synthetic origin. No model predictions or proxy
   target labels are included. Never edit this source snapshot.
5. Examples: discussion examples only. They do not assign or imply final labels.

Use filters to select a profile. Keep its ID when sorting or filtering; never sort
one column alone. The frozen ID column keeps notes associated with the profile.
Yellow cells are human input. Blue/grey cells are source identifiers or evidence.
Field Review interest scores use exact ID lookups into Evidence, not row positions.
Source cells are visually distinguished, not security-protected. Copy/paste may
bypass Excel dropdown validation: validation of exported records is still required.

Independent review
------------------
Create a separate named copy of the workbook for each reviewer and dated batch.
Each reviewer enters their real ID, review date and agreed rubric revision in
Case Review B4, E4 and H4. These metadata apply to that batch. If reviewing on a
different date or with a different rubric, make a new dated copy and preserve the
previous one. Never replace someone else's review or share it with the other
reviewer before their independent review is complete. Blank template copies are
not evidence that qualified reviewers have been recruited or have approved it.

For each assigned profile:
- Read Evidence; grades and interest totals are separate columns and sources.
- Record academic strengths and preparation needs using actual subject/grade pairs.
- In Field Review, record relevant subject performance and academic evidence state:
  supported / mixed / needs_preparation / insufficient. These are draft qualitative
  anchors, NOT automatic grade thresholds or admission rules.
- Read the field's actual raw interest total (3..15). Explain it relative to the
  other fields, retaining ties. Do not infer aptitude from an interest score.
- Set support status to supported / possible / not_supported_yet / insufficient.
  'not_supported_yet' means the current evidence does not support a judgement;
  it is not a permanent exclusion or a statement that the student is unsuitable.
- Write field-specific preparation needs or missing evidence. Do not invent
  opportunities, subject grades, practical skills, school context or dates.
- Summarise both sources in Case Review. Record uncertainty and conflicting evidence.
- Proposed field is optional. Leave blank when a unique choice is not justified.
  Use in_progress / independently_reviewed / deferred; do not auto-complete rows.
- Reviewers leave Resolution entirely for the coordinator.

Supported fields are represented by Field Review support entries, not an automatic
highest-score choice. Multiple supported fields are legitimate. In Resolution,
record supported field names separated by semicolons using the exact five names.
No macro, formula or script computes a final/proposed field or changes the source.

Resolution by coordinator
------------------------
Use a clean coordinator copy. Reference each immutable reviewed workbook plus
reviewer ID, date and profile row in Review A ref and Review B ref. Confirm two
distinct real reviewers and the same source snapshot/rubric. Retain original notes.
Compare academic evidence, interest evidence, support sets, proposed fields and
uncertainty, not just whether their chosen field matches.

Resolution statuses:
pending: no completed resolution (default).
consensus: the two independent reviewed decisions support the same justified label.
adjudicated: a documented disagreement has been resolved by an identified reviewer.
unresolved: disagreement or equally supported fields remain; final field stays blank.
deferred: insufficient evidence; final field stays blank.

A final field requires academic rationale, interest rationale, a reason addressing
ties/conflicts, reviewer references, actual resolver ID/date and rubric revision.
Consensus/adjudicated does not itself prove a single field is justified. Keep a
blank final field and explain why when appropriate. Never hash ties, pick the
maximum interest score automatically, impose class quotas or force 50/50 weighting.

Examples and calibration
------------------------
The Examples worksheet cites actual synthetic profile IDs and unaltered source
values. Its interpretations are illustrative discussion prompts, NOT approved
academic-field mappings or expert-reviewed labels. No example is copied into a
review or resolution row. In this pilot, the three example profiles are marked
as example_exposed; do not treat them as independently blinded evaluation cases.
If used in reviewer calibration, keep them out of later independent agreement/test
evaluation. Other profiles are not automatically an independent test set: all 100
have already been available for synthetic prototyping, including the old holdout.

Requirements before conversion into a training dataset
------------------------------------------------------
1. Freeze the target definition and approved rubric. Record real reviewer roles,
   dates, revision and approval evidence; never infer approval from this template.
2. Validate profile IDs against the preserved source hash. Reject duplicates,
   changed source values, unknown fields/grades, out-of-range totals, broken refs
   and formula/error text. Check each included case has five field-review rows
   from each independent reviewer and traceable, complete human evidence.
3. Confirm two distinct completed independent reviews and a resolved decision.
   Join by profile_id, not spreadsheet row order. Validate the actual referenced
   reviews; a typed filename or 'consensus' cell alone is not sufficient.
4. A single-label candidate needs exactly one justified final field, supported by
   both academic and interest rationale and an explicit resolution of uncertainty.
   The final field must belong to the documented supported-field set and be one
   of the five exact field names. Reject duplicate/unknown supported-field names.
   Exclude pending, unresolved, deferred, incomplete and unjustified cases from
   single-label training. Preserve and report all excluded cases and reasons.
   Do not silently choose one from a supported-field set. If ambiguity is common,
   reconsider single-label classification instead of deleting inconvenient cases.
5. Create a NEW versioned derived file only after explicit approval to convert.
   Keep original CSV, simulated-labelled CSV, old artifacts and review workbooks.
   Do not run prepare_simulated_targets.py for the reviewed dataset. That script
   intentionally creates proxy labels and is incompatible with human review.
6. Training columns: the five original grade columns and five interest columns,
   with target_field copied from the justified human decision. Keep profile_id for
   joins/grouping only, not as a predictor. Exclude reviewer identity, status,
   rationales, support flags, final/proposed decisions, dates, source metadata and
   prior model predictions from predictors. Save lineage in a separate manifest.
7. Record source SHA256, review file hashes, rubric revision, label provenance,
   inclusion/exclusion reasons and dataset revision. Keep data_origin as
   SYNTHETIC_DEMO_NOT_REAL even when reviewed. HUMAN_REVIEWED_SYNTHETIC is a possible
   future provenance label ONLY after genuine documented review, not an expert or
   real-student validation claim.
8. If reviewers use information absent from the intended model inputs, document
   the mismatch and either collect justified features or revise the target.
   Do not pretend the current CSV captures practical aptitude or programme eligibility.
9. Audit class counts, duplicate profiles, label disagreement and selection bias.
   Report agreement before adjudication, not only the resolved outcome. Do not
   rebalance by inventing labels or change decisions to raise academic importance.
10. Plan leakage-safe grouping by student and, where appropriate, school/time.
    Keep all attempts from one student together. Fit imputation and model tuning
    inside training folds. Reserve genuinely new independent evaluation data;
    prior synthetic train/test rows are not new validation of real-student guidance.
11. Only then, under a separately approved task, adapt training validation to accept
    the reviewed dataset. Current prototype training deliberately verifies the
    old simulated rule and MUST NOT be bypassed or mislabelled as reviewed training.
12. Production integration, real-data collection and outcome validation are separate
    tasks. Appropriate institutional consent/privacy arrangements are needed for
    real student data. Nothing in this worksheet authorises database changes.

Rebuilding and checking
-----------------------
build_review_workbook.mjs builds a fresh workbook using the original CSV only.
It refuses to overwrite an existing workbook. Install/use the bundled artifact
runtime as documented in the builder; no production package configuration changes.
verify_review_workbook.py reads the saved XLSX ZIP/XML without modifying it, checks
all 100 source rows, 500 field slots, blank labels/review metadata and validation.
It also verifies checksums of the original machine_learning files. Verification of
this BLANK template is not validation of a later completed review or training set.

Verification command from the project root:
  python machine_learning/review_workflow/verify_review_workbook.py

If long notes wrap beyond the visible row height, use Excel's AutoFit Row Height
on the affected input rows. Do not shorten the evidence or shrink it to fit.

No exporter or retraining is executed or enabled by these files.
