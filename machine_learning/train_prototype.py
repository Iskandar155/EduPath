"""Train/evaluate an isolated sklearn Decision Tree on SIMULATED targets only."""
import argparse
import platform
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path

import joblib
import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier, export_text

from prototype_data import (FIELDS, FEATURES, GRADES, ROOT, RULE, SOURCE, SIMULATED,
                            WARNING, ProfileEncoder, csv_bytes, distribution,
                            json_bytes, load_verified_simulation, sha256)

SEED = 42
GRID = {'tree__max_depth': [3, 5, 8, None],
        'tree__min_samples_leaf': [1, 3, 5],
        'tree__ccp_alpha': [0.0, 0.01, 0.03]}


def make_pipeline():
    return Pipeline([('encode', ProfileEncoder()),
                     ('impute', SimpleImputer(strategy='median', add_indicator=True,
                                              keep_empty_features=True)),
                     ('tree', DecisionTreeClassifier(random_state=SEED))])


def fit_experiment(rows):
    # Strict whitelist: IDs, simulated targets, tie annotations and reviewer
    # metadata never become model features.
    X = [{feature: row[feature] for feature in FEATURES} for row in rows]
    y = np.asarray([row['target_field'] for row in rows])
    if min(distribution(y).values()) < 5:
        raise ValueError('Need at least 5 labelled profiles per field for this split/CV protocol.')
    train, test = train_test_split(np.arange(len(rows)), test_size=0.2,
                                  random_state=SEED, stratify=y)
    X_train, X_test = [X[i] for i in train], [X[i] for i in test]
    y_train, y_test = y[train], y[test]
    encoded = ProfileEncoder().fit_transform(X_train)
    if np.isnan(encoded).all(axis=0).any():
        raise ValueError('A training feature is entirely missing; cannot learn its median.')
    folds = min(5, min(distribution(y_train).values()))
    cv = StratifiedKFold(n_splits=folds, shuffle=True, random_state=SEED)
    search = GridSearchCV(make_pipeline(), GRID, scoring='f1_macro', cv=cv,
                          n_jobs=1, refit=True, error_score='raise', return_train_score=True)
    search.fit(X_train, y_train)
    model = search.best_estimator_
    prediction = model.predict(X_test)
    baseline = DummyClassifier(strategy='most_frequent').fit(np.zeros((len(train), 1)), y_train)
    baseline_prediction = baseline.predict(np.zeros((len(test), 1)))
    report = {
        'warning': WARNING, 'live_activation': False, 'expert_validated': False,
        'label_rule': RULE, 'random_state': SEED, 'test_fraction': 0.2,
        'rows': len(rows), 'train_rows': len(train), 'test_rows': len(test),
        'features': FEATURES, 'grade_encoding': GRADES,
        'interest_units': 'Raw sums of three Likert responses: integers 3..15',
        'missing_values': 'Blank = NaN; median and indicators fitted inside each training fold only.',
        'class_distribution': {'all': distribution(y), 'train': distribution(y_train),
                               'test': distribution(y_test)},
        'split_ids': {'train': [rows[i]['profile_id'] for i in train],
                      'test': [rows[i]['profile_id'] for i in test]},
        'cross_validation': {'folds': folds, 'selection_metric': 'macro F1',
                             'best_mean_macro_f1': float(search.best_score_),
                             'best_std_macro_f1': float(search.cv_results_['std_test_score'][search.best_index_]),
                             'note': 'Training-only model-selection score, not an independent validation estimate.'},
        'best_parameters': search.best_params_, 'parameter_grid': GRID,
        'train_accuracy': float(accuracy_score(y_train, model.predict(X_train))),
        'holdout_accuracy': float(accuracy_score(y_test, prediction)),
        'holdout_classification_report': classification_report(y_test, prediction, labels=FIELDS,
                                                              output_dict=True, zero_division=0),
        'confusion_matrix': confusion_matrix(y_test, prediction, labels=FIELDS).tolist(),
        'confusion_matrix_order': FIELDS,
        'baseline_holdout_accuracy': float(accuracy_score(y_test, baseline_prediction)),
        'baseline_holdout_report': classification_report(y_test, baseline_prediction, labels=FIELDS,
                                                         output_dict=True, zero_division=0),
        'tree_depth': int(model['tree'].get_depth()), 'tree_leaves': int(model['tree'].get_n_leaves()),
        'limitations': [
            'No real or expert-labelled training targets. The target is an interest-only proxy.',
            'Academic grades are inputs, but this experiment does not validate academic suitability.',
            'The teacher rule is available: using it directly reproduces the targets exactly. '
            'Learning it is only a pipeline demonstration, not evidence ML improves guidance.',
            'Tied interests have an arbitrary reproducible single label, not a preferred pathway.',
            'Only 100 supplied synthetic profiles; small holdout and unstable estimates.',
            'No admission requirements, success probabilities or real-student generalisation evaluated.',
            'Persisted model is trained only on the training partition; holdout is not refitted.'],
    }
    trials = [{'parameters': params, 'mean_cv_macro_f1': float(mean), 'std_cv_macro_f1': float(std)}
              for params, mean, std in zip(search.cv_results_['params'],
                                          search.cv_results_['mean_test_score'],
                                          search.cv_results_['std_test_score'])]
    predictions = [{'profile_id': rows[i]['profile_id'], 'simulated_target': str(truth),
                    'prototype_prediction': str(predicted)}
                   for i, truth, predicted in zip(test, y_test, prediction)]
    return model, report, trials, predictions, X_test


def train(source=SOURCE, labelled=SIMULATED, output=None, plots=True):
    output = Path(output) if output else ROOT / 'artifacts' / datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    if not output.resolve().is_relative_to(ROOT) or output.resolve() == ROOT:
        raise ValueError('Artifacts must be in a new subdirectory inside machine_learning.')
    if output.exists():
        raise FileExistsError('Use a new output directory; previous experiments are preserved.')
    before = sha256(source)
    rows, audit = load_verified_simulation(source, labelled)
    model, report, trials, predictions, X_test = fit_experiment(rows)
    report.update({'source_audit': audit, 'source_sha256': before,
                   'simulated_csv_sha256': sha256(labelled), 'python': platform.python_version(),
                   'packages': {name: version(name) for name in ['scikit-learn', 'numpy', 'scipy', 'joblib', 'matplotlib']}})
    names = model[:-1].get_feature_names_out().tolist()
    report['feature_importances'] = dict(zip(names, model['tree'].feature_importances_.tolist()))
    if sha256(source) != before:
        raise RuntimeError('Source changed during training.')
    output.mkdir(parents=True)
    bundle = {'pipeline': model, 'prototype_only': True, 'warning': WARNING,
              'features': FEATURES, 'label_rule': RULE, 'source_sha256': before,
              'packages': report['packages']}
    joblib.dump(bundle, output / 'simulated_prototype.joblib')
    # Load only the artifact just created by this process (trusted local file).
    restored = joblib.load(output / 'simulated_prototype.joblib')
    np.testing.assert_array_equal(model.predict(X_test), restored['pipeline'].predict(X_test))
    report['persistence_roundtrip_passed'] = True
    report['model_sha256'] = sha256(output / 'simulated_prototype.joblib')
    (output / 'evaluation.json').write_bytes(json_bytes(report))
    (output / 'cv_trials.json').write_bytes(json_bytes(trials))
    (output / 'holdout_predictions.csv').write_bytes(csv_bytes(list(predictions[0]), predictions))
    (output / 'tree.txt').write_text(WARNING + '\n\n' + export_text(model['tree'], feature_names=names), encoding='utf-8')
    (output / 'requirements-lock.txt').write_text('\n'.join(
        f'{name}=={value}' for name, value in report['packages'].items()) + '\n', encoding='utf-8')
    if plots:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
        from sklearn.metrics import ConfusionMatrixDisplay
        from sklearn.tree import plot_tree
        fig, ax = plt.subplots(figsize=(10, 8))
        ConfusionMatrixDisplay(np.asarray(report['confusion_matrix']), display_labels=FIELDS).plot(
            ax=ax, colorbar=False, xticks_rotation=30, cmap='Blues')
        ax.set_title('Holdout agreement with SIMULATED targets\nNot real-student validation')
        fig.tight_layout()
        fig.savefig(output / 'confusion_matrix.png', dpi=160)
        plt.close(fig)
        fig, ax = plt.subplots(figsize=(max(16, model['tree'].get_n_leaves() * 1.7),
                                        max(8, (model['tree'].get_depth() + 1) * 1.8)))
        plot_tree(model['tree'], feature_names=names, class_names=model['tree'].classes_,
                  filled=True, rounded=True, fontsize=8, ax=ax)
        ax.set_title('Trained prototype tree: SIMULATED targets only', fontsize=16)
        fig.tight_layout()
        fig.savefig(output / 'decision_tree.png', dpi=120)
        plt.close(fig)
    return output, report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=SOURCE)
    parser.add_argument('--labelled', type=Path, default=SIMULATED)
    parser.add_argument('--output-dir', type=Path)
    args = parser.parse_args()
    folder, report = train(args.source, args.labelled, args.output_dir)
    print(WARNING)
    print(f'Artifacts: {folder}')
    print(f"Holdout agreement with simulated labels: {report['holdout_accuracy']:.1%}")
