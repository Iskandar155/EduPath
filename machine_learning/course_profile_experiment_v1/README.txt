EDUPATH PHASE 4D.3 — OFFLINE SYNTHETIC BUSINESS EXPERIMENT
Completed 2026-12-09, Asia/Kuala_Lumpur. No website activation.

START HERE
The successful artifact is run-v2/model.joblib, an actual sklearn Pipeline with
SimpleImputer and DecisionTreeClassifier. Do NOT use run-v1: its first run failed
while serialising a NumPy integer into evaluation JSON. That incomplete folder
was preserved; the serialization fix was rerun into a NEW run-v2 folder.

All new files are under machine_learning/course_profile_experiment_v1/.
No existing model, MySQL data, Prisma schema, assessment, review worksheet,
production UI, saved recommendation or Education Roadmap was changed.

IMPORTANT MEANING
Labels have origin SYNTHETIC_POLICY_GENERATED. No pair was individually reviewed
or approved by a researcher. Actual adoption of course-profile assumptions is
preserved, but DOES NOT mean adoption of these new labels. The original 36-row
worksheet remains NOT_REVIEWED. The earlier 36 AI suggestions remain separate.
This experiment demonstrates learning a simulation, NOT educational ground truth.

FILES
prepare.mjs: latest valid checkpoint discovery, original validators, immutable
  profile snapshot, shared grade scale and preservation hashes.
input-v1/source.json: exact adopted profiles with actual revisions, assumptions,
  original review declarations/hashes, exact programme/offering identities.
input-v1/manifest.json: source byte hash plus 26 original files to verify.
policy.json: explicit simulation policy, NOT official admission thresholds.
dataset.py: deterministic new synthetic students and course-pair label generation.
contract.py: 17 features, missing-evidence guard, actual model inference and ties.
train.py: grouped holdout/CV, training-only preprocessing/tuning, Dummy baseline,
  artifact saving, diagrams, real-course demonstration and counterfactuals.
predict.py: offline predictions from the saved artifact (no policy label call).
test_experiment.py: 20 actual artifact/data/preservation/inference tests.
example-grades.json: editable artificial input; null means missing.
analysis-report.txt: actual metrics, limitations, course comparisons and changes.
expansion-plan.txt: practical next profiles and honest coverage constraints.
test-results.json: tests and known first-run issue.

Successful run-v2 output:
- dataset.json: 1,200 new synthetic students and 3,600 pairs with separate context,
  feature vectors, origin, policy version, raw grades/nulls and simulation evidence.
- adopted-source.json: preserved profile/provenance snapshot, not new approvals.
- model.joblib / manifest.json: fitted model, runtime versions and integrity hashes.
- evaluation.json / holdout-predictions.json: metrics, folds/groups, real predictions.
- demonstration.json: eight predetermined real-course scenarios.
- counterfactuals.json: 270 one-subject changes and actual model response.
- tree.png / tree.dot / tree.txt: full learned tree visual/text representations.
- confusion-matrix.png / feature-importance.png: actual experimental results.
- preservation-manifest.json: original review/checkpoint/model hashes.

DATA AND SIMULATION DESIGN
Reused actual adopted courses only:
BA272 Finance 167/1822: MATH central; BI/BM supporting.
BA270 Marketing 165/1812: BI/BM central; MATH supporting.
BA274 Operations 169/1836: MATH/BI central; BM supporting.
SCI/HIST remain NOT_EMPHASISED in these particular research profiles, not declared
irrelevant to real university education. Offering applicability remains assumed.
No university prestige, programme ID/name, requirement or interest predictor.

The original shared grade points are copied, not redefined:
A+10, A9, A-8, B+7, B6, C+5.5, C5, D3, E1, F0. Null remains missing.
New artificial profiles use seed 4309: alternate independent uniform grade draws
with a shared latent grade index plus -2..2 index offsets (clamped to scale).
Each subject independently has a 5% chance of missingness. Duplicate grade
patterns and reserved demonstration/counterfactual patterns are excluded.
These are convenient synthetic distributions, not empirical student statistics.

Simulation-only policy v1 (specified before fitting):
1. Compute unweighted mean points within CENTRAL subjects and SUPPORTING subjects.
2. Missing supporting/central grade OR absent group -> DEFERRED, target null.
3. Central mean >=7 AND supporting mean >=5 -> STRONG_FOUNDATION.
4. Otherwise central mean <5 OR supporting mean <3 -> PREPARATION_PRIORITY.
5. Otherwise -> DEVELOPING_FOUNDATION.
Thresholds and equal-within-group aggregation are research assumptions, not
expert-validated grades, official requirements, admission decisions or guarantees.
The policy is separate from the original human-review rubric/workflow, which
does not automatically generate final labels. No human-review gate is bypassed.

PREDICTORS AND LEAKAGE CONTROLS
Five grade points; five emphasis encodings (0/1/2); five missing flags; two generic
central/supporting means. Means are course-conditioned academic features, not
target labels. No thresholds or generated target indicators are input features.
They nevertheless mirror the label policy closely, making this an EASY task.
The observed tree uses only the two means. Raw grades still affect those means;
zero individual-grade impurity importance does NOT mean academics are unused.

Student-level 80/20 GroupShuffleSplit: 960 train / 240 holdout students, grouping
all three pairs together. Grade-pattern hashes also group identical evidence.
All groups are split before dropping deferred pairs. Five-fold GroupKFold operates
ONLY inside training. Grid: max_depth 3/4/6, min_samples_leaf 5/15, fixed seed 4309.
Selection uses mean training-CV macro F1; no holdout hyperparameter selection.
Median imputation is inside each fitted Pipeline, never fit on holdout/validation.
Missing relevant grades abstain at inference; remaining missing values have an
explicit missing flag and train-fitted transient median, not a stored F/zero.
All raw dataset nulls remain null. All 270 counterfactual inputs and eight demo
cases were reserved before student generation, not added to model training.

RANKING AND FREEDOM OF CHOICE
predict.py loads model.joblib and calls predict / predict_proba. It NEVER calls
simulate(). Rank comes only from the predicted class order Strong > Developing
> Priority. Equal classes receive equal dense ranks; file/profile order inside
a tie is purely display order. No confidence-based artificial tie-breaking.
Tree leaf fractions are uncalibrated class frequencies from synthetic training,
not probabilities of admission or future success. Weak grades never hide a course.
Deferred courses are shown with no prediction/rank. Requirements are not used.
This pilot has exactly three distinct Business courses; it is not full-catalogue
Top 3 selection from a larger pool. Future >3 tie-at-cutoff policy is not implemented.

EXACT WINDOWS CMD COMMANDS
cd /d C:\laragon\www\EduPath

Use the already installed local environment; no dependencies were added:
machine_learning\.venv\Scripts\python.exe --version

Run predictions from the completed artifact:
machine_learning\.venv\Scripts\python.exe machine_learning\course_profile_experiment_v1\predict.py --run machine_learning\course_profile_experiment_v1\run-v2 --grades machine_learning\course_profile_experiment_v1\example-grades.json

Run tests and preservation checks:
machine_learning\.venv\Scripts\python.exe machine_learning\course_profile_experiment_v1\test_experiment.py
node machine_learning\course_profile_experiment_v1\prepare.mjs --verify machine_learning\course_profile_experiment_v1\input-v1\manifest.json
node --test machine_learning/course_profile_ai_drafts_v1/test_drafts.mjs machine_learning/course_profile_review_ui/test_review.mjs machine_learning/course_profile_pilot_v1/test_workflow.mjs machine_learning/course_profile_design_v1/test_design.mjs

Reproduce using a NEW directory (existing output names always reject):
machine_learning\.venv\Scripts\python.exe machine_learning\course_profile_experiment_v1\train.py --source machine_learning\course_profile_experiment_v1\input-v1 --out machine_learning\course_profile_experiment_v1\run-repeat-01

If actual profile adoption later changes, first freeze a NEW input snapshot:
node machine_learning\course_profile_experiment_v1\prepare.mjs machine_learning\course_profile_experiment_v1\input-new
Then train to another NEW output using --source ...\input-new. Do not assume this
old evaluation applies to edited profiles. The current selector deliberately
requires the three Business identities; feature schema is generic, not a claim
that new field assumptions were adopted. Researcher identity values are kept only
in source provenance, never training predictors or printed metrics.

Inspect the diagrams (CMD):
start "" "machine_learning\course_profile_experiment_v1\run-v2\tree.png"
start "" "machine_learning\course_profile_experiment_v1\run-v2\confusion-matrix.png"

SAFETY / LIMITATIONS
Only load trusted local joblib artifacts; pickle-based files can execute code.
Hashes are integrity checks, not independent educational verification.
Source/checkpoint copying is local only. No training data were uploaded.
No production feature flag was changed and no experimental model was activated.
This phase demonstrates implementation and synthetic-policy learning; genuine
educational effectiveness still needs different evidence, not more synthetic rows.
Future expansion should preserve uncertainty and honest ties rather than invent
subject relevance to make courses look distinguishable.

TECHNICAL REFERENCES CONSULTED
https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupKFold.html
https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html
GroupKFold separates groups; DecisionTreeClassifier.predict_proba reports class
fractions in a leaf. Neither API establishes educational validity.
