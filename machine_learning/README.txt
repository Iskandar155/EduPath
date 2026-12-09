EduPath Decision Tree prototype - SIMULATED TARGETS ONLY
======================================================

Purpose
-------
An offline Python/scikit-learn training and evaluation demonstration using the
user-supplied synthetic CSV. No MySQL connection, migrations, Express integration
or live Education Roadmap changes. This is NOT a validated academic recommender.

The original dataset/EduPath_100_Profiles_Unlabelled.csv remains unchanged.
The separate EduPath_100_Profiles_Simulated_Targets.csv contains simulated targets.
Original reviewer fields remain unchanged: no reviewer or validation is invented.
Every derived row explicitly says SIMULATED_NOT_EXPERT_VALIDATED. A metadata JSON
records the source SHA256, audit, method, class counts and tied rows.

Simulation method
-----------------
The target is the field with the highest recorded raw interest total among
Computing, ICT, Business, Accounting and Engineering. Each total must be an integer
from 3 to 15. For a tie, SHA256 of the five comma-separated canonical totals,
in the above field order, modulo the number of tied fields selects one of them.
All tied fields remain recorded. This arbitrary reproducible tie choice does NOT
mean that field is better. No class balancing or duplication is performed.
Missing interest totals stop simulation instead of being invented or imputed.

This interest-only proxy is deliberately simple and transparent. Academic grades
are model inputs, but the simulated targets do NOT validate their relationship
to educational suitability. There are no new academic classification rules here.
Learning this rule is only a pipeline exercise: directly applying the known rule
would reproduce the labels exactly. Accuracy is NOT evidence ML improves guidance.

Features and preprocessing
--------------------------
Exactly ten whitelisted features: mathematics, science, english, bahasa_melayu,
history, interest_computing, interest_ict, interest_business, interest_accounting,
interest_engineering. IDs, targets, tie annotations and reviewer metadata are
excluded. Grades mirror shared/academics.js without modifying it:
A+=10, A=9, A-=8, B+=7, B=6, C+=5.5, C=5, D=3, E=1, F=0.
Missing grades are NaN, NOT zero. Unknown grades/non-finite or out-of-range interest
scores are rejected. Empty profiles, duplicate IDs and duplicate feature profiles
are rejected to avoid silent errors and duplicate-profile split leakage.

ProfileEncoder and median imputation (with missing indicators) are saved inside
the model pipeline. Median imputation is fitted within each training fold only.
An entirely missing training column is rejected. The supplied dataset has no
missing features; missing-value behavior is covered by tests, not validated by
real-student examples. No derived rule scores or class labels enter the features.

Training protocol
-----------------
80/20 stratified split, seed 42. Training-only stratified cross-validation, up to
5 folds, selects macro F1 across 36 combinations:
max_depth: 3, 5, 8, unlimited
min_samples_leaf: 1, 3, 5
ccp_alpha (pruning): 0, 0.01, 0.03
The selected sklearn DecisionTreeClassifier is refitted on the training partition
only, then evaluated once on the held-out partition. The saved model is this same
training-only model; there is no post-evaluation full-data refit.

Outputs in a NEW artifacts subdirectory:
- evaluation.json: source hash, schema, split IDs, distributions, train/holdout
  accuracy, precision/recall/F1, confusion matrix, baseline, CV score and limitations.
- cv_trials.json: all parameter trial scores, without selecting on the holdout.
- holdout_predictions.csv: actual simulated targets versus model predictions.
- simulated_prototype.joblib: fitted pipeline and explicit prototype-only flag.
- tree.txt and decision_tree.png: the actual fitted tree, not a hand-drawn model.
- confusion_matrix.png: holdout agreement with simulated labels.
- requirements-lock.txt: versions of the core packages used in the run.

Run from the EduPath project root (PowerShell, Python 3.12)
--------------------------------------------------------
For initial setup on a new machine:
  py -3.12 -m venv machine_learning/.venv
  ./machine_learning/.venv/Scripts/python.exe -m pip install -r machine_learning/requirements.txt

The isolated .venv was already prepared for this workspace. No global packages
or bundled dependency directories were modified.

  ./machine_learning/.venv/Scripts/python.exe machine_learning/prepare_simulated_targets.py
  ./machine_learning/.venv/Scripts/python.exe machine_learning/train_prototype.py
  ./machine_learning/.venv/Scripts/python.exe -m unittest discover -s machine_learning -p test_prototype.py -v

Training creates a timestamped directory unless --output-dir is supplied. Existing
experiment directories are never overwritten. Preparing the copy is idempotent
only if its contents and metadata match; otherwise it stops to protect your edits.

Offline prediction (replace RUN_DIRECTORY with the generated directory):
  ./machine_learning/.venv/Scripts/python.exe machine_learning/predict_prototype.py --model machine_learning/artifacts/RUN_DIRECTORY/simulated_prototype.joblib --csv machine_learning/dataset/EduPath_100_Profiles_Unlabelled.csv --trust-local-model

Load ONLY your own locally generated joblib file. Pickle/joblib loading can execute
code; the trust flag is an explicit acknowledgement, NOT a security sandbox.
Predictions are proxy class labels, not calibrated probabilities. No API is exposed.

Limitations and next step
-------------------------
All 100 profiles are synthetic. Targets are simulated, not real, teacher-reviewed,
expert-labelled or outcome-validated. The holdout contains only 20 profiles. CV
model-selection scores are not independent validation estimates. A high score
would show agreement with the proxy, not success on real students. A low score
must be reported as measured, not hidden by changing the split or labels.

Before considering live use, obtain appropriately consented, representative data
with independently reviewed labels, a documented target definition and tie policy,
then perform independent validation and bias/error review. Keep those data and
experiments separate from this synthetic demonstration. Do not automatically
activate this model or overwrite the existing academic classifier.

Technical references
--------------------
https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html
https://scikit-learn.org/stable/common_pitfalls.html
https://scikit-learn.org/stable/model_persistence.html
