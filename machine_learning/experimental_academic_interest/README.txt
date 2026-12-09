EDUPATH PROVISIONAL ACADEMIC-AND-INTEREST EXPERIMENT
=================================================
RESEARCH ONLY. PROVISIONAL_SYNTHETIC_NOT_EXPERT_VALIDATED.
Implemented and executed with genuine sklearn DecisionTreeClassifier models.
Targets are a constructed synthetic policy, not human reviews, expert labels,
student outcomes, eligibility or admission/success probabilities. No live model.

Scope and independence
----------------------
All new work lives inside experimental_academic_interest. Original CSVs, scripts,
model artifacts, human-review workbooks and data_collection gates are untouched.
The source is pinned by SHA256 and accepts only the original 100 unlabelled
synthetic records. There is no option to ingest real students or approved human
labels through this pipeline. No MySQL, Prisma, app or network calls are made.
No human-workflow exporter is invoked, altered or unlocked. Existing local research
records (including any user-created test profiles) are preserved, not assumed empty.

Policy
------
Read POLICY.txt and policy-v1.json BEFORE looking at model metrics.
For each field, blend 50% of a field-specific weighted grade component and 50%
of its rescaled interest total. Exact subject weights and limitations are recorded.
Weak grades do not exclude fields. Differences <=0.05 retain ambiguity; no random
or hash tie-break. Missing evidence produces no label. The equal blend, field
weights and margin are experimental choices, not an approved educational rubric.
They do not change the existing future_labelling_rubric.txt or assessment scoring.
Do not tune labels to raise academic importance or model accuracy.

Completed run
-------------
runs/provisional-v1-2026-12-05-run02 is the accepted completed run (COMPLETE.json).
56 provisional targets, 44 ambiguous cases, zero incomplete source cases.
Labels: Computing 15, ICT 14, Business 12, Accounting 8, Engineering 7.
44 training and 12 holdout profiles, stratified random_state=42.
Same five-fold training CV and 30 candidate parameter sets for A/B/C. Selection
metric macro F1 includes all five fields. Holdout is never used to pick parameters.
Grade encoding is fixed, not learned from the holdout. Imputation is inside the
sklearn Pipeline fitted only within each training fold. No label scores, margins,
IDs, rationales or provenance enter model features. No full-dataset refit.

Model              Train acc  Holdout acc  Precision  Recall   Macro F1  Depth Leaves
A Academic only      52.27%      33.33%       31.67%    40.00%    27.27%      4     7
B Interest only      93.18%      83.33%       72.00%    80.00%    75.00%      4     6
C Combined           95.45%      75.00%       67.00%    73.33%    68.14%      5     7
Precision/recall/F1 are macro averages. Counts/matrices/per-class reports in JSON.
Majority baseline holdout accuracy: 25.00%. Holdout has only 12 profiles: one error
changes accuracy by 8.33 percentage points. Engineering holdout support is one;
Accounting support is two, and BOTH interest-only and combined miss both Accounting
cases (Accounting recall 0). These are unstable exploratory estimates.

Important findings, not a claim of success
-----------------------------------------
Combined MDI importance: academic 5.5944%, interest 94.4056%. The only academic
split selected is History (importance 0.055944); Mathematics, Science, English and
Bahasa Melayu have zero MDI in this trained combined tree. Both sources are
available and used, but the tree has NOT learned broad academic reasoning.
Combined train-holdout gap is 20.45 percentage points, one singleton training leaf,
and worse holdout performance than interest-only. History's grouped holdout
permutation macro-F1 drop is negative (-0.048 mean): shuffling it improved average
score in this tiny test. This is an overfitting/instability warning, not evidence
History is educationally harmful. Do not force a different split to hide it.

Read-only audit_policy.py explains why 50/50 policy != 50/50 learned dependence:
- All 56 assigned targets remain among their recorded highest-interest fields.
- One assigned case originally has tied highest interests.
- 26 ambiguous cases have a unique highest interest but still receive NO target.
- Across the 100 profiles, mean within-profile academic component spread is
  0.08945, versus 0.62333 for the rescaled interest component.
The shared, often similar academic subject grades and overlapping subject weights
give much smaller differences across fields than interests do. Academic evidence
therefore affects scores/ambiguity without usually reversing the leading interest
in these actual records. No weight/margin/seed was changed after seeing this.

Counterfactuals
---------------
Six predefined scenarios address strong academics/low interest, strong interest/
weak academics, agreement, similar evidence, fixed-interest grade changes and
fixed-grade interest changes. Every case records all ten values, provisional
policy candidates/target and predictions for all three models. Model class ties
are shown explicitly; a forced sklearn class is NOT resolution of policy ambiguity.

Also ran all single-feature substitutions on all 100 original synthetic profiles:
- 4,500 academic interventions: combined predictions changed 39 (0.87%).
- 6,000 interest interventions: combined predictions changed 1,369 (22.82%).
- Interest-only unchanged under academic mutations; academic-only unchanged under
  interest mutations (negative controls).
The combined model responds to both, but academic response is small and limited
to History. In the predefined fixed-interest example, improving Mathematics and
Science changes the policy to Engineering but the combined prediction remains
Computing with a tied leaf. This is reported as a model limitation, not corrected
by post-hoc training/tuning. Interventions are not real students, causal effects,
additional training examples or proof of accurate preparation guidance.

Files in the completed run
--------------------------
experimental_all_100.csv: unchanged original ten inputs for all 100, with provisional
  target/status/candidate set and clear provenance; ambiguous targets blank.
experimental_labelled.csv: 56 clear cases only. IDs/provenance are NOT predictors.
ambiguous_or_incomplete.csv: retained 44 ambiguous records, not silently discarded.
label_rationales.json: all subject weights/contributions, raw interest values,
  scores, gaps and rationale; no human reviewers or expert approval.
policy.json: policy snapshot.
evaluation.json / analysis-report.txt: train/holdout metrics, per-class precision/
  recall/F1, confusion matrices, exact split and CV IDs, search trials, complexity,
  overfitting indicators, baselines, importance and package versions.
feature_importance.csv / feature_importance.png: per-feature MDI and permutation
  mean/SD. Permutation drops are not percentages; retain negative values.
confusion_matrices.png: all three holdout matrices.
A_academic_only_tree.png, B_interest_only_tree.png, C_combined_tree.png: full trees.
*_tree.txt: text trees using the fixed numeric grade encoding.
*.joblib: isolated trained pipelines with warnings/provenance. Load ONLY trusted
  local artifacts; pickle/joblib files can execute code. No production import.
counterfactual_report.json/.txt and counterfactual_interventions.csv: complete
  diagnostic examples and all 10,500 interventions, never used for fitting.
manifest.json / COMPLETE.json: protected file hashes and output integrity checks.

Exact Windows CMD commands (from any CMD window)
------------------------------------------------
Use the existing ML venv; no dependency update was needed in this implementation.
  cd /d C:\laragon\www\EduPath
  machine_learning\.venv\Scripts\python.exe --version

Command executed for the accepted run (already exists; rerunning refuses overwrite):
  machine_learning\.venv\Scripts\python.exe machine_learning\experimental_academic_interest\run_experiment.py --output-dir machine_learning\experimental_academic_interest\runs\provisional-v1-2026-12-05-run02

To reproduce in a NEW folder; change rerun01 to another unused name next time:
  machine_learning\.venv\Scripts\python.exe machine_learning\experimental_academic_interest\run_experiment.py --output-dir machine_learning\experimental_academic_interest\runs\provisional-v1-rerun01

Validate the accepted completed run and check the untouched human-workflow code:
  machine_learning\.venv\Scripts\python.exe -m unittest discover -s machine_learning\experimental_academic_interest -p "test_*.py" -v
  machine_learning\.venv\Scripts\python.exe -m unittest discover -s machine_learning\data_collection -p "test_*.py" -v
Read-only policy audit:
  machine_learning\.venv\Scripts\python.exe machine_learning\experimental_academic_interest\audit_policy.py

For tests against a new completed rerun directory instead:
  set EDUPATH_EXPERIMENT_RUN=C:\laragon\www\EduPath\machine_learning\experimental_academic_interest\runs\provisional-v1-rerun01
  machine_learning\.venv\Scripts\python.exe -m unittest discover -s machine_learning\experimental_academic_interest -p "test_*.py" -v
  set EDUPATH_EXPERIMENT_RUN=

Recovery record
---------------
The initial runs/provisional-v1-2026-12-05 folder is retained as INCOMPLETE. Saving
evaluation JSON failed on a NumPy int64 tree statistic. The fix casts tree depth/
leaf count to Python int and serializes JSON before opening a file. Run02 used the
same policy/data/split/grid/seed, not a performance-driven retry. Use only a folder
with a valid COMPLETE marker. No failed or earlier artifacts were overwritten.

Tests and remaining limitations
-------------------------------
See test-results.json. Tests verify labels, preservation, split/fold isolation,
preprocessing, metrics, artifact hashes, counterfactual controls and write guards.
An initial test incorrectly assumed the user's human-review workspace was empty;
it was corrected to verify preservation of existing records instead of deleting
them. Test fixtures/AI examples are not human review or institutional approval.

This remains a small synthetic rule-distillation experiment. Repeated use of the
same profiles and excluding ambiguous cases restricts generalisation. A classifier
that approximates an arbitrary policy is not a validated guidance system. Next
substantive work needs defensible independent labels and new data under appropriate
approvals, not feature-importance targets or post-hoc policy changes. No automatic
integration, model activation, human-workflow bypass or new real-data collection.

Primary technical references (implementation patterns, not educational validation):
https://scikit-learn.org/stable/common_pitfalls.html
https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html
https://scikit-learn.org/stable/modules/permutation_importance.html
