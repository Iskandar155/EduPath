"""Read-only source analysis; new offline SYNTHETIC evaluation outputs only.

Reuse the original persisted split and original CV folds for all feature sets.
Compare both a fixed original configuration and an equal-budget train-only search.
No label generation, application integration, model activation or database access.
"""
import argparse
import json
import platform
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path

import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier

from prototype_data import (ACADEMIC, FEATURES, FIELDS, GRADES, INTERESTS, ROOT,
                            SOURCE, SIMULATED, WARNING, feature_values, json_bytes,
                            load_verified_simulation, sha256, simulated_target)
from train_prototype import GRID, SEED

ORIGINAL = ROOT / 'artifacts/simulated-prototype-2026-12-04'
SETS = {'A_academic_only': ACADEMIC, 'B_interest_only': INTERESTS,
        'C_combined': FEATURES}


def preserved_files():
    files = [SOURCE, SIMULATED, SIMULATED.with_suffix('.metadata.json')]
    files += list(ORIGINAL.rglob('*'))
    files += [ROOT / name for name in ['train_prototype.py', 'prototype_data.py',
              'prepare_simulated_targets.py', 'predict_prototype.py', 'test_prototype.py',
              'README.txt', 'requirements.txt', 'verification-report.json']]
    return {str(path.relative_to(ROOT)): sha256(path) for path in files if path.is_file()}


def resolve_split(rows, reference):
    lookup = {row['profile_id']: index for index, row in enumerate(rows)}
    split = reference['split_ids']
    train_ids, test_ids = split['train'], split['test']
    if (len(set(train_ids)) != len(train_ids) or len(set(test_ids)) != len(test_ids)
            or set(train_ids) & set(test_ids)
            or set(train_ids + test_ids) != set(lookup)):
        raise ValueError('Original split is incomplete, duplicated or overlapping.')
    return (np.asarray([lookup[key] for key in train_ids]),
            np.asarray([lookup[key] for key in test_ids]))


def pipeline():
    return Pipeline([('impute', SimpleImputer(strategy='median', add_indicator=True,
                                             keep_empty_features=True)),
                     ('tree', DecisionTreeClassifier(random_state=SEED))])


def metrics(truth, predicted):
    return {'accuracy': float(accuracy_score(truth, predicted)),
            'macro_f1': float(f1_score(truth, predicted, labels=FIELDS, average='macro', zero_division=0)),
            'confusion_matrix': confusion_matrix(truth, predicted, labels=FIELDS).tolist(),
            'classification_report': classification_report(truth, predicted, labels=FIELDS,
                                                            output_dict=True, zero_division=0)}


def summarize(model, X_train, X_test, y_train, y_test, names, repeats):
    pred_train, pred_test = model.predict(X_train), model.predict(X_test)
    train_score, test_score = metrics(y_train, pred_train), metrics(y_test, pred_test)
    transformed_names = model['impute'].get_feature_names_out(names).tolist()
    mdi = dict(zip(transformed_names, model['tree'].feature_importances_.tolist()))
    perm = permutation_importance(model, X_test, y_test, scoring='f1_macro',
                                  n_repeats=repeats, random_state=SEED, n_jobs=1)
    grouped = {}
    for group, members in [('academic', ACADEMIC), ('interest', INTERESTS)]:
        indices = [i for i, name in enumerate(names) if name in members]
        if not indices:
            grouped[group] = None  # Absent is not a measured zero.
            continue
        rng = np.random.default_rng(SEED)
        drops = []
        for _ in range(repeats):
            shuffled = X_test.copy()
            shuffled[:, indices] = X_test[rng.permutation(len(X_test))][:, indices]
            drops.append(test_score['macro_f1'] - f1_score(y_test, model.predict(shuffled),
                                                          labels=FIELDS, average='macro', zero_division=0))
        grouped[group] = {'mean_macro_f1_drop': float(np.mean(drops)),
                          'std_macro_f1_drop': float(np.std(drops))}
    tree = model['tree'].tree_
    leaves = tree.children_left == -1
    return {
        'features': names, 'train': train_score, 'holdout': test_score,
        'accuracy_gap_train_minus_holdout': train_score['accuracy'] - test_score['accuracy'],
        'macro_f1_gap_train_minus_holdout': train_score['macro_f1'] - test_score['macro_f1'],
        'depth': int(model['tree'].get_depth()), 'leaves': int(model['tree'].get_n_leaves()),
        'singleton_training_leaves': int(np.sum(tree.n_node_samples[leaves] == 1)),
        'mdi_feature_importance': mdi,
        'mdi_group_totals': {group: sum(value for name, value in mdi.items()
                                      if name.removeprefix('missingindicator_') in members)
                             for group, members in [('academic', ACADEMIC), ('interest', INTERESTS)]},
        'holdout_permutation_macro_f1': {
            name: {'mean_drop': float(perm.importances_mean[i]), 'std_drop': float(perm.importances_std[i])}
            for i, name in enumerate(names)},
        'holdout_group_permutation_macro_f1': grouped,
        'permutation_repeats': repeats,
        'permutation_note': 'Score drops, not percentages of total importance. Negative values retained. '
                            'SD describes shuffle variability, NOT a confidence interval. Correlation and '
                            '20-row sample limit interpretation. Diagnostics never tune the model.',
        'holdout_predictions': pred_test.tolist(),
    }


def label_audit(rows, reference):
    changes, comparisons = 0, 0
    for row in rows:
        for grade in GRADES:
            modified = {**row, **dict.fromkeys(ACADEMIC, grade)}
            changes += simulated_target(modified)[0] != row['target_field']
            comparisons += 1
    return {
        'rule': 'Highest of five raw interest totals; SHA256 of interest totals chooses among ties.',
        'academic_inputs_used_by_rule': [], 'interest_inputs_used_by_rule': INTERESTS,
        'tied_profiles': sum('|' in row['simulated_tied_fields'] for row in rows),
        'grade_counterfactual_checks': comparisons, 'changed_targets': changes,
        'counterfactual_note': 'All five grades replaced by each valid grade; in-memory diagnostic only.',
        'teacher_rule_agreement': float(np.mean([simulated_target(row)[0] == row['target_field'] for row in rows])),
        'original_mdi_academic': sum(reference['feature_importances'][f] for f in ACADEMIC),
        'original_mdi_interest': sum(reference['feature_importances'][f] for f in INTERESTS),
    }


def run_study(repeats=50):
    if repeats < 2:
        raise ValueError('Use at least two permutation repeats.')
    before = preserved_files()
    reference = json.loads((ORIGINAL / 'evaluation.json').read_text(encoding='utf-8'))
    rows, audit = load_verified_simulation()
    if sha256(SOURCE) != reference['source_sha256'] or sha256(SIMULATED) != reference['simulated_csv_sha256']:
        raise ValueError('Dataset differs from original experiment; cannot claim identical ablation split.')
    train, test = resolve_split(rows, reference)
    y = np.asarray([row['target_field'] for row in rows])
    # Encoding is a fixed mapping, no fitting, feature selection or dataset statistics.
    encoded = np.asarray([feature_values(row) for row in rows], dtype=float)
    cv = list(StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED).split(train, y[train]))
    fold_ids = [{'train': [rows[train[i]]['profile_id'] for i in fit],
                 'validation': [rows[train[i]]['profile_id'] for i in valid]} for fit, valid in cv]
    experiments = {}
    for key, names in SETS.items():
        X = encoded[:, [FEATURES.index(name) for name in names]]
        if np.isnan(X[train]).all(axis=0).any():
            raise ValueError('An included training feature is entirely missing.')
        fixed = pipeline().set_params(**reference['best_parameters'])
        fixed.fit(X[train], y[train])
        fixed_result = summarize(fixed, X[train], X[test], y[train], y[test], names, repeats)
        search = GridSearchCV(pipeline(), GRID, scoring='f1_macro', cv=cv, n_jobs=1,
                              refit=True, error_score='raise', return_train_score=True)
        search.fit(X[train], y[train])
        tuned = summarize(search.best_estimator_, X[train], X[test], y[train], y[test], names, repeats)
        index = search.best_index_
        tuned['best_parameters'] = search.best_params_
        tuned['cv_selection_mean_macro_f1'] = float(search.best_score_)
        tuned['cv_selection_std_macro_f1'] = float(search.cv_results_['std_test_score'][index])
        tuned['cv_mean_train_macro_f1'] = float(search.cv_results_['mean_train_score'][index])
        tuned['cv_train_validation_gap'] = tuned['cv_mean_train_macro_f1'] - tuned['cv_selection_mean_macro_f1']
        tuned['cv_trials'] = [{'parameters': params, 'mean_validation_macro_f1': float(mean),
                              'std_validation_macro_f1': float(std)} for params, mean, std in
                             zip(search.cv_results_['params'], search.cv_results_['mean_test_score'],
                                 search.cv_results_['std_test_score'])]
        experiments[key] = {'fixed_original_parameters': fixed_result, 'train_cv_tuned': tuned}
    combined = experiments['C_combined']['train_cv_tuned']
    if (combined['best_parameters'] != reference['best_parameters']
            or combined['holdout']['confusion_matrix'] != reference['confusion_matrix']
            or not np.allclose([combined['mdi_feature_importance'][f] for f in FEATURES],
                               [reference['feature_importances'][f] for f in FEATURES])):
        raise AssertionError('Combined model did not reproduce the original experiment.')
    after = preserved_files()
    if before != after:
        raise RuntimeError('A protected input or original artifact changed.')
    return {
        'warning': WARNING, 'evaluation_type': 'SYNTHETIC_PROTOTYPE_ABLATION', 'live_activation': False,
        'protocol': {
            'split_source': str((ORIGINAL / 'evaluation.json').relative_to(ROOT)),
            'split_ids': reference['split_ids'], 'cv_fold_ids': fold_ids, 'seed': SEED,
            'train_size': len(train), 'test_size': len(test), 'class_order': FIELDS,
            'fixed_parameters': reference['best_parameters'], 'search_grid': GRID,
            'comparison': 'Fixed original hyperparameters isolate feature removal. Separate equal-budget '
                          'train-only CV searches assess each feature set with the same 36 settings and folds.',
            'preprocessing': 'Fixed grade encoding, then included-column selection; median/indicators fit '
                             'inside each pipeline training fold. No labels, IDs or reviewer data in X.',
            'holdout_status': 'Previously inspected holdout reused for a paired exploratory diagnostic. '
                              'NOT a new independent confirmation set; do not choose a deployable winner from it.',
            'cv_status': 'Best CV scores are model-selection estimates, not nested/independent validation.',
        },
        'source_audit': audit, 'label_audit': label_audit(rows, reference),
        'majority_baseline': {'accuracy': reference['baseline_holdout_accuracy'],
                              'macro_f1': reference['baseline_holdout_report']['macro avg']['f1-score']},
        'experiments': experiments, 'original_combined_reproduced': True,
        'protected_files_sha256_before': before, 'protected_files_sha256_after': after,
        'original_files_unchanged': True,
        'environment': {'python': platform.python_version(),
                        'packages': {name: version(name) for name in ['numpy', 'scipy', 'scikit-learn']}},
    }


def text_report(result):
    audit, protocol = result['label_audit'], result['protocol']
    lines = ['EDUPATH SYNTHETIC PROTOTYPE ABLATION', '=' * 38, WARNING, '',
             '1. Label-generation finding',
             'The targets depend entirely on five interest scores, not mainly on them.',
             'Even tie resolution uses only interest totals. No academic performance enters the rule.',
             f"Counterfactual checks: {audit['grade_counterfactual_checks']} grade replacements; "
             f"{audit['changed_targets']} labels changed. Tied profiles: {audit['tied_profiles']}.",
             f"Original impurity importance: academic {audit['original_mdi_academic']:.4%}; "
             f"interest {audit['original_mdi_interest']:.4%}.",
             'A tree optimises prediction of the supplied target. It cannot recover an academic',
             'suitability concept that was never labelled. Small academic splits can fit chance',
             'associations or residual cases; they do not validate academic suitability.',
             'This is target-definition circularity, not evidence that academics are unimportant.',
             'Correct split/preprocessing isolation prevents train-test leakage but cannot fix',
             'a target constructed from the same interest inputs. The teacher rule gets 100%',
             'agreement by construction; a classifier is unnecessary for reproducing that rule.', '',
             '2. Experimental protocol', protocol['comparison'], protocol['preprocessing'],
             'Original 80/20 profile IDs and five training CV folds reused for ALL experiments.',
             protocol['holdout_status'], protocol['cv_status'],
             'Each holdout error changes accuracy by 5 percentage points; only 3-5 cases per class.',
             'No labels, weights, feature scaling or tree splitting rules changed to raise academic importance.', '',
             '3. Actual results (agreement with SIMULATED targets)',
             'Variant / protocol              Train acc  Test acc  Macro F1  Acc gap  Depth / leaves']
    for key, variants in result['experiments'].items():
        for mode, values in variants.items():
            short = 'fixed' if mode.startswith('fixed') else 'CV-tuned'
            lines.append(f"{key + ' / ' + short:<33} {values['train']['accuracy']:8.1%} "
                         f"{values['holdout']['accuracy']:9.1%} {values['holdout']['macro_f1']:9.3f} "
                         f"{values['accuracy_gap_train_minus_holdout']:8.1%} "
                         f"{values['depth']:4d} / {values['leaves']}")
    baseline = result['majority_baseline']
    lines += [f"Majority baseline: accuracy {baseline['accuracy']:.1%}, macro F1 {baseline['macro_f1']:.3f}.",
              'Acc gap = training accuracy minus holdout accuracy; not a probability.', '',
              '4. Confusion matrices, feature importance and overfitting details',
              'Matrix rows = simulated targets; columns = predictions.', 'Class order: ' + ', '.join(FIELDS),
              'MDI = normalised training impurity reduction. Not causal importance or an enforced weighting.',
              'Within-group-only models can allocate 100% to their inputs even if prediction is poor.',
              'Permutation scores are held-out macro-F1 drops, not normalised percentages.',
              'Negative drops retained. SD is shuffle variability, not statistical confidence.',
              'Correlated predictors can share/mask importance. These are small-sample diagnostics only.']
    for key, variants in result['experiments'].items():
        for mode, values in variants.items():
            lines += ['', key + ' / ' + mode, 'Confusion matrix:']
            lines += ['  ' + ' '.join(f'{v:3}' for v in row) for row in values['holdout']['confusion_matrix']]
            lines += [f"Training macro F1 {values['train']['macro_f1']:.3f}; "
                      f"train-holdout F1 gap {values['macro_f1_gap_train_minus_holdout']:.3f}; "
                      f"singleton leaves {values['singleton_training_leaves']}."]
            if mode == 'train_cv_tuned':
                lines += ['Selected parameters: ' + json.dumps(values['best_parameters']),
                          f"CV macro F1 {values['cv_selection_mean_macro_f1']:.3f} "
                          f"(fold SD {values['cv_selection_std_macro_f1']:.3f}); "
                          f"CV train-validation gap {values['cv_train_validation_gap']:.3f}."]
            lines += ['Feature                          MDI      Permutation F1 drop (mean +/- SD)']
            for name, importance in values['mdi_feature_importance'].items():
                perm = values['holdout_permutation_macro_f1'].get(name)
                suffix = f"{perm['mean_drop']:+.4f} +/- {perm['std_drop']:.4f}" if perm else 'indicator (see raw feature permutation)'
                lines.append(f'{name:<32} {importance:7.2%}  {suffix}')
            for group, value in values['holdout_group_permutation_macro_f1'].items():
                lines.append(f'{group} jointly shuffled: ' + ('not included' if value is None else
                             f"F1 drop {value['mean_macro_f1_drop']:+.4f} +/- {value['std_macro_f1_drop']:.4f}"))
    interest = result['experiments']['B_interest_only']['train_cv_tuned']
    combined = result['experiments']['C_combined']['train_cv_tuned']
    net_cases = round((combined['holdout']['accuracy'] - interest['holdout']['accuracy']) * protocol['test_size'])
    lines += ['', '5. Interpretation and next iteration',
              f"Combined versus interest-only: {net_cases:+d} net correct case(s) out of {protocol['test_size']}.",
              f"CV selection macro F1: interest-only {interest['cv_selection_mean_macro_f1']:.3f}, "
              f"combined {combined['cv_selection_mean_macro_f1']:.3f}. The holdout and CV rankings differ.",
              'This does not establish that adding academic features improves generalisation.',
              'The 3.787% academic MDI share is not a 3.787% contribution to accuracy or student success.',
              'The causal design issue is the label definition. Low academic-only performance measures',
              'difficulty predicting this interest-only proxy, not the value of academic preparation.',
              'Any combined-versus-interest-only difference is exploratory and sample-specific; extra',
              'features alter candidate splits and may add noise. No significance or superiority claim.',
              'Large train-test gaps and singleton leaves are overfitting warnings. CV tuning does not',
              'guarantee generalisation, particularly with 80 synthetic training rows.',
              'Do not force 50/50 feature importance or relabel to manufacture desired importance.',
              'Use the proposed future_labelling_rubric.txt for independent review, not automatic labels.',
              'Define the decision target, record academic and interest evidence separately, retain ties',
              'and uncertainty, use two blinded reviewers and adjudicate disagreements with reasons.',
              'Freeze a reviewed rubric before collecting/evaluating an independent dataset. Separate',
              'synthetic trials from consented real data and split by student (and school/time if relevant).',
              'Keep this old holdout for exploration only. Use training-only nested/repeated validation',
              'for future development and reserve a genuinely unseen final set. Report per-class errors,',
              'uncertainty, subgroup coverage and baseline comparisons before any approved integration.', '',
              '6. Reproducibility and preservation',
              'Original combined experiment reproduced. Source, labelled copy, original scripts and',
              'artifacts have identical before/after SHA256 hashes in results.json.',
              'No model files replaced. No database, student records or live application code touched.',
              'Run: ./machine_learning/.venv/Scripts/python.exe machine_learning/evaluate_ablation.py',
              'Tests: ./machine_learning/.venv/Scripts/python.exe -m unittest discover -s machine_learning -p test_ablation.py -v', '',
              'Technical references:',
              'https://scikit-learn.org/stable/modules/permutation_importance.html',
              'https://scikit-learn.org/stable/common_pitfalls.html',
              'https://scikit-learn.org/stable/modules/cross_validation.html']
    return '\n'.join(lines) + '\n'


def save_study(output, repeats=50):
    output = Path(output).resolve()
    if not output.is_relative_to(ROOT) or output == ROOT or output.exists():
        raise ValueError('Choose a NEW output subdirectory within machine_learning.')
    result = run_study(repeats)
    output.mkdir(parents=True, exist_ok=False)
    (output / 'results.json').write_bytes(json_bytes(result))
    (output / 'analysis-report.txt').write_text(text_report(result), encoding='utf-8')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir', type=Path, default=ROOT / 'ablation_runs' /
                        datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
    args = parser.parse_args()
    result = save_study(args.output_dir)
    print(WARNING)
    for key, variants in result['experiments'].items():
        metric = variants['train_cv_tuned']['holdout']
        print(f"{key}: holdout accuracy={metric['accuracy']:.1%}, macro F1={metric['macro_f1']:.4f}")
    print(f'Reports: {args.output_dir}')
