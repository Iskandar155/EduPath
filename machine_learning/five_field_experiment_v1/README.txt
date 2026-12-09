PHASE 4D.4 — FIVE-FIELD OFFLINE DECISION TREE EXPERIMENT
2026-12-09, Asia/Kuala_Lumpur. Not activated in EduPath.

RESULT / COVERAGE
13 actual degree programmes/13 exact offerings from the frozen 120-programme
EduPath catalogue: Computing 3, ICT 2, Business Studies 3, Accounting 2, Engineering 3.
ICT and Accounting each have only two degrees in the snapshot. Diplomas are not
mixed in to fill three positions. The 107 other programmes are NOT claimed as
ML-covered; original browsing remains unchanged. Offline responses also list
same-field/same-level outsidePilot records without invented predictions.

New combined sklearn DecisionTreeClassifier: holdout accuracy 100%, macro F1 100%.
Grade-only: accuracy 86.27%, macro F1 86.05%.
Course-feature-only and Dummy: accuracy 42.26%, macro F1 19.80%.
These measure learning of SYNTHETIC_POLICY_GENERATED labels, NOT real educational
suitability, expert judgement, admission eligibility or future outcomes.

IMPORTANT LIMITATION: only Computing and Business have distinguishable academic
profiles in this pilot. ICT, Accounting and Engineering preserve identical
profiles within each field, so their predictions ALWAYS tie within field.
Grades still change their predicted preparation class. No artificial differences
or university/name/ID tie-break scores were added to claim five-field ranking.
See evaluation-report.txt and run-v1/coverage.json for exact coverage and evidence.

PRESERVATION / APPROVAL
All work is in this NEW folder. Phase 4D.3's fitted Business model is untouched
and is NOT loaded/reused for these predictions. Its features, generator, policy,
metrics and output helpers are reused through imports, without changing files.
319 existing regular files were hashed and verified unchanged (excluding runtime
environments, symlinks and Python caches). This includes prior experiments and
actual checkpoints. No database, Prisma, production frontend/backend, assessment,
saved roadmap, PDF or feature flag was modified.
The three Business profile adoptions retain actual original review declarations.
Ten new profiles stay PROPOSED / RESEARCH_ASSUMPTION with null human reviewer,
date and adoption fields. The user authorised this synthetic experiment, not
individual human adoption. No claim of expert approval is made. Original 36 pair
review decisions remain NOT_REVIEWED. Human-reviewed export gates are untouched.

FILES / DELIVERABLES
prepare.mjs: original catalogue/profile validators, exact identity matching,
  latest actual Business checkpoint, ten proposed profiles, frozen source hashes.
source-notes.json: two additionally inspected official web references with limits.
input-v1/source.json: 13 complete profiles, original assumptions/revisions/hashes,
  catalogue context for all 120 programmes and source/evidence audit.
input-v1/manifest.json: source hash and 319 prior-file preservation hashes.
experiment.py: reusable Phase4D.3 imports, five-field dataset wrapper and shared
  offline rank entry point. Field/mode are context, not model predictors.
simulation-policy.txt: exact transferred synthetic policy and its limitations.
train_expanded.py: three genuine Decision Trees, Dummy, shared student-group
  holdout and training-only grouped CV, evaluation and visualisations.
predict_expanded.py: trusted artifact loading with hash checks, offline CLI.
test_expanded.py: 18 expanded artifact/identity/grouping/tie/preservation tests.
evaluation-report.txt / test-results.json: actual results and limitations.
run-v1/dataset.json: 1,199 synthetic students, 15,587 versioned course pairs.
run-v1/source.json: identical experiment source frozen with trained artifact.
run-v1/combined.joblib: successful new combined classifier.
run-v1/grade_only.joblib, course_only.joblib, dummy.joblib: comparison models.
run-v1/evaluation.json: all model metrics, class counts, confusion matrices,
  feature importance, per-field metrics, depth/leaves, splits and CV scores.
run-v1/demonstrations.json: 35 real-course scenarios, seven for each field.
run-v1/counterfactuals.json: 1,350 single-grade changes and prediction/rank outputs.
run-v1/coverage.json: inventory, selected identities and unique profile counts.
run-v1/tree.png, tree.txt: complete learned combined tree.
run-v1/confusion-matrices.png: four-model holdout comparisons.
run-v1/manifest.json: versions, source/dataset/model/code hashes, activation OFF.

EXACT WINDOWS CMD
cd /d C:\laragon\www\EduPath

Predict from the existing successful run (uses an existing synthetic grade file):
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\predict_expanded.py --run machine_learning\five_field_experiment_v1\run-v1 --grades machine_learning\course_profile_experiment_v1\example-grades.json --field COMPUTING --mode CUSTOM

Accepted fields: COMPUTING, ICT, BUSINESS_STUDIES, ACCOUNTING, ENGINEERING.
Change --mode CUSTOM to --mode ASSESSMENT to test the same academic engine.
Both require a field already chosen outside the ranking engine. ASSESSMENT mode
does not compute interest scores or resolve ties itself. A future adapter must
use the existing latest-completed-assessment/tie selection before calling it.
CUSTOM never requires an assessment. No live adapter/API is implemented here.
Optional --level DIPLOMA returns no pilot predictions and retains catalogue
diplomas as outsidePilot; it never substitutes unrelated degree choices.
Raw grade JSON must contain MATH,SCI,BI,BM,HIST; missing values must be null.

Tests:
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
machine_learning\.venv\Scripts\python.exe machine_learning\course_profile_experiment_v1\test_experiment.py
node --test machine_learning/course_profile_ai_drafts_v1/test_drafts.mjs machine_learning/course_profile_review_ui/test_review.mjs machine_learning/course_profile_pilot_v1/test_workflow.mjs machine_learning/course_profile_design_v1/test_design.mjs

Reproduce into NEW directories only (no overwrite permitted):
node machine_learning\five_field_experiment_v1\prepare.mjs machine_learning\five_field_experiment_v1\input-repeat-01
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\train_expanded.py --source machine_learning\five_field_experiment_v1\input-repeat-01 --out machine_learning\five_field_experiment_v1\run-repeat-01

View diagrams:
start "" "machine_learning\five_field_experiment_v1\run-v1\tree.png"
start "" "machine_learning\five_field_experiment_v1\run-v1\confusion-matrices.png"

No dependency installs were needed; the existing machine_learning/.venv was used.
Only load trusted local joblib artifacts (pickle-based files can execute code).
No data is uploaded. No npm build is needed: production and review UI unchanged.

NEXT STEPS / HONEST SCOPE
For non-tied ICT/Accounting/Engineering comparisons, obtain meaningful actual
curriculum differences or explicitly justified new research features first.
Do not change emphasis solely to obtain a ranking. Broader topic evidence may
require a NEW feature version, new synthetic policy, retraining and validation.
The current test evaluates new student-grade patterns on the same 13 courses,
not unseen universities, courses or real learners. Existing app routing remains
untouched. Integration requires separate review and feature-flagged testing.
Course requirements remain informational; no Form 3 grade is compared as if it
were an actual SPM qualification. Students retain freedom of course choice.
