EDUPATH RESEARCH-ONLY COLLECTION AND HUMAN LABELLING
=================================================
Implemented: local structured JSON forms, strict validation, append-only CLI
submissions, blinded evidence packet generation, separate coordinator resolution,
export preflight and gated CSV export with a separate provenance manifest.
Python standard library only. No server, uploads, database, Prisma, production UI,
scikit-learn training, model activation or changes to old datasets/artifacts.

CURRENT STATUS: no real collection approval, approved rubric, recruited reviewers,
consent, actual reviews or training labels have been supplied. Real collection and
training export are disabled by default. Blank templates intentionally fail final
submission validation. Automated tests use explicitly artificial fixtures only.

1. Inspect the existing material
-------------------------------
Read ../future_labelling_rubric.txt, a DRAFT, NOT a validated mapping/grade cutoff.
See ../review_workflow/README.txt and the existing EduPath_Dataset_Review.xlsx for
Case Review/Field Review conventions. The Five_Profile_Demonstration.txt and
EduPath_Five_Profiles_AI_Demonstration.xlsx are AI-assisted illustrations, not
independent reviews or training labels. Do not copy their answers into reviews.
Old 100-row synthetic profiles remain synthetic even after later human review.
Old simulated targets use career interest and must never enter this review flow.

2. Initialise an empty local workspace
-------------------------------------
From C:\laragon\www\EduPath:
  python machine_learning/data_collection/workflow.py init
Default workspace: machine_learning/data_collection/local_workspace (gitignored).
Or use a NEW protected local directory, not OneDrive/a shared cloud folder:
  python machine_learning/data_collection/workflow.py --workspace C:\Research\EduPathPilot init
Use the same --workspace BEFORE the command on all later calls. Init refuses to
overwrite any existing directory. No reference data are seeded or imported.

Copy templates/profile.json to a working input such as profile-input.json. Edit
with a local text editor. This is the structured collection form; no web UI is
needed. Never submit until actual evidence is recorded. Template generation can
be reproduced by prepare_templates.py only into absent template destinations;
it refuses overwrite, and is not part of normal use.

3. Record a profile
-------------------
Use a pseudonym such as R-00001. Keep any re-identification key separate under an
authorised custodian, never in this repository or exported manifest. One profile
ID per participant; do not give repeat submissions new IDs to bypass duplication.
No names, IC/passport, phone, addresses or email. Redact free-text source refs,
missing notes and experience. Code cannot reliably detect personal names in prose.
Unknown/additional JSON keys are rejected, including name/email/target_field.

Record actual collection date (YYYY-MM-DD) and non-identifying source reference.
Do not invent a date to migrate the old CSV; a new synthetic transcription date
must be documented as such in source_reference, not passed off as a student date.
Choose SYNTHETIC_DEMO or CONSENTED_REAL. Never relabel synthetic data as real.
Five grades: mathematics, science, english, bahasa_melayu, history.
Allowed grades: A+, A, A-, B+, B, C+, C, D, E, F.
Five raw integer totals: Computing, ICT, Business, Accounting, Engineering, 3..15.
Use null for missing features, not blank text, F, zero or a guessed value.
Explain every null under missing_evidence using its feature name, for example
"mathematics": "Grade not supplied" or "interest_ict": "Assessment incomplete".
Optional missing_evidence.context documents unavailable contextual information.
At least one observed feature is needed; incomplete cases can be preserved but
are blocked from this initial complete-case training export. No imputation here.
participant_experience is null unless supplied by the participant; do not infer
coding, accuracy or practical aptitude. Keep it separate from model features.
Mark example_or_calibration_exposed=true for AI examples/calibration cases.
Prior prototype records are not a new independent evaluation set regardless of
this flag. No automatic CSV/workbook import is provided to prevent false dates,
consent or review attribution.

  python machine_learning/data_collection/workflow.py validate-profile profile-input.json
  python machine_learning/data_collection/workflow.py submit-profile profile-input.json

Validation is read-only; submission saves only after validation. Duplicate IDs and
identical ten-feature fingerprints are rejected, even under a different ID.
Identical real participants can legitimately share features: quarantine these
outside the accepted dataset for coordinator investigation. No automatic dedup or
override exists; revise/document protocol before accepting such collisions.

4. Real student collection remains gated
----------------------------------------
Do not place real student data in input files until appropriate institutional
approval and participant/guardian consent/assent requirements have been satisfied.
This is a research procedure, not a statement of legal sufficiency. The institution
must determine applicable requirements, participant protection and retention.
Creating an input file already collects data; CLI rejection cannot undo that.

An authorised custodian must verify genuine approval evidence and policy scope,
dates, privacy plan, access control, consent/assent and guardian arrangements.
Only then configure real_collection_enabled=true and institutional_approval using
templates/approval-evidence.json. Each real profile needs consent.status=GRANTED
and its own consent.evidence object. Pending/declined/withdrawn records are rejected.
Use local redacted verification attestations, not raw signed personal documents.
Keep originals in the institution's protected archive, linked by reference only.
Evidence: actual reference, local relative path, SHA256, valid_from, valid_until,
checked_by (actual verifier reference). All required; expiry/coverage are checked.
PowerShell file digest command: Get-FileHash -Algorithm SHA256 -LiteralPath <file>
Templates contain no approval dates or fabricated verifiers. Do not set switches
or write dummy evidence to get past checks. Code cannot prove authenticity.

To withdraw future use, custodian adds the pseudonym to withdrawn_profile_ids.
This blocks new submissions/exports without deleting records. Previously exported
copies are NOT automatically recalled. Follow the approved retention/withdrawal
procedure manually, including downstream copies. No deletion command is supplied.

5. Agree and freeze a reviewed rubric; register actual humans
------------------------------------------------------------
Calibrate the existing draft with qualified reviewers. Agree qualitative grade
anchors, field distinctions, target definition, ambiguity and missing-data policy.
Do not invent grade cutoffs or force academic importance to rise. Save the genuinely
reviewed text locally in workspace/evidence with an approved revision and digest.
Do not overwrite ../future_labelling_rubric.txt.
policy.rubric = {revision, path, sha256, approval}, where approval is a verified
evidence object. Document rubric approval scope in that evidence.
policy.reviewers maps each actual pseudonymous reviewer reference (e.g. REV-0001)
to a verified evidence object confirming role/qualification and participation.
policy.coordinators similarly registers a separate real coordinator. References
are placeholders here, not fabricated people. Do not use two aliases for one person.
Store the actual identity mapping outside research data. Require at least two
distinct humans and a coordinator separate from those reviewers.

6. Independent human reviews
---------------------------
  python machine_learning/data_collection/workflow.py packet R-00001 packet.json
The packet contains the same frozen evidence/rubric and an unfilled review_form.
Interest totals and source/rubric hashes are copied facts, never assigned labels.
Consent documents, other reviews, old model predictions and AI examples are absent.
The coordinator distributes separate copies only to assigned reviewers using local
protected folders. Reviewers must not access the coordinator workspace/each other's
notes. This CLI has NO login/permissions layer: use Windows ACLs or isolated folders.
Do not claim technically enforced blinding merely because a packet is redacted.

Each reviewer extracts the review_form object into their own review-input.json.
Record actual review_id, reviewer_ref, review_date and approved rubric revision.
Keep packet profile/rubric hashes intact. For every field supply:
- Academic state and observed_subjects using actual available subject names.
- Academic rationale quoting the grade evidence and field relevance.
- Exact copied interest_total; interest rationale retaining ties/relative scores.
- Preparation needs, not admission verdicts or assumed practical skills.
Record supported_fields (zero/one/multiple), uncertainty and combined rationale.
Use independently_reviewed or deferred. A draft/in_progress form is not submitted;
keep unfinished working copies local. Deferred is a complete review explaining why
no decision is justified, not an excuse for missing rationale fields.
Genuine human author sets author_type=HUMAN, independent_review=true and
ai_or_simulated_label_used=false only when true. No script sets these attestations.
Declare relied_on_nonfeature_evidence accurately. If experience/context determines
the label but is absent from model inputs, this export must be deferred until the
target/features are redesigned, not conceal the mismatch.

  python machine_learning/data_collection/workflow.py submit-review review-input.json

One accepted snapshot per reviewer per profile; maximum two distinct reviewers.
No review editing/overwrite API. For corrections, preserve the original workspace
and start a documented superseding research batch; do not silently change hashes.

7. Coordinator resolution (separate form)
-----------------------------------------
Copy templates/resolution.json. Reference profile hash and BOTH stored review IDs.
Record actual coordinator_ref/date/rubric_revision. Discuss BOTH evidence sources,
supported_fields, academic/interest rationales, uncertainty_resolution and decision.
unresolved/deferred: final_target_field=null. Multiple candidates are legitimate.
consensus: both independently support exactly the same single field.
adjudicated: coordinator documents narrowing/differences to one field supported by
at least one original review. Both reviews must contain actual academic/interest
evidence for that field. Explain ties, missing evidence and rejected alternatives.
If the evidence cannot justify one field, record unresolved/deferred, never force
a label to balance classes. A high interest score is not an automatic final target.
The tool does not determine which field is better or judge rationale quality.

  python machine_learning/data_collection/workflow.py submit-resolution resolution-input.json

Resolution snapshots cannot be overwritten. Use a documented new batch if genuine
later evidence changes a deferred case, retaining all previous records.

8. Preflight and separately authorised export
---------------------------------------------
Audit all stored profiles/reviews/resolutions, including orphan/corrupt records:
  python machine_learning/data_collection/workflow.py audit
This read-only check reports incomplete features and workflow stages separately
from malformed records. A structurally valid incomplete case is not export-ready.
Read EXPORT_SPEC.txt. Copy templates/selection.json; name a new dataset_revision
such as DATA-0001 and list explicit profile_ids. No implicit all-record export.
  python machine_learning/data_collection/workflow.py export-check selection.json
This is read-only. It lists blocking reasons and, if case-level evidence is valid,
the exact bundle_sha256 requiring separate institutional/coordinator approval.
Unresolved, incomplete, unapproved and out-of-feature-dependent cases are blocked.
Never mark excluded cases resolved just to export. Narrow selection explicitly
and document exclusions/selection bias; unselected IDs remain in the manifest.

Only after genuine review and export authorisation, the custodian may enable
export_enabled and record policy.export_approval = {evidence, dataset_revision,
bundle_sha256}. Approval must name that exact selection and evidence bundle.
Then rerun export-check. Do not treat a digest alone as permission to export.
  python machine_learning/data_collection/workflow.py export selection.json
Creates exports/<revision>/training.csv plus separate provenance.json and COMPLETE.
Refuses overwrite. Any failure/incomplete directory lacks a valid COMPLETE marker
and must not be used. Investigate manually; do not publish partial output.
This command only prepares an offline research artifact; it NEVER trains/deploys.
No actual reviewed training dataset has been exported during implementation.

9. Safety limitations and next research steps
--------------------------------------------
Hash envelopes detect accidental edits, not a malicious local user rewriting both
content and hash. Locks prevent concurrent cooperating CLI writes, not OS edits.
Actual human identity, expertise, independence, consent validity and approval
scope require institutional verification; local files cannot prove them.
Protect the workspace with OS access controls/encryption/retention rules. Do not
upload it, add it to source control or expose it through Vite/public/server routes.
External services are not used. No new application dependency was installed.
The CLI can't prevent people typing PII into notes; inspect/redact before saving.
Export whitelists only ten feature values and target, so notes/identifiers cannot
become predictor columns. Pseudonymous provenance is still sensitive.

Before future modelling: report review agreement BEFORE adjudication, uncertainty,
class counts, missingness and exclusions. Do not mix real/synthetic evaluations.
Separate calibration from independent testing. Keep repeated participant evidence
in one split; this first collector accepts one profile per ID. Keep provenance row
order with CSV if shuffling/splitting. Fit preprocessing only on training folds.
Independent labels on synthetic cases still do not validate real student outcomes.
Training and live integration require a separate approved task; existing prototype
training deliberately validates simulated labels and must not be bypassed.

10. Tests
---------
  python -m unittest discover -s machine_learning/data_collection -p "test_*.py" -v
Tests operate only in disposable local temporary directories. Any fictional actor,
approval, label and export inside tests is explicitly a SOFTWARE TEST FIXTURE, NOT
genuine human review. No fixture is copied into the research workspace or dataset.
See test-results.json for actual run results and preservation checks.
