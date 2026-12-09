"""Run offline provisional experiment. Never trains production or human-reviewed data."""
import argparse
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path
import platform

import joblib
import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, make_scorer
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier, export_text

from experiment_data import (HERE, SOURCE, POLICY_PATH, POLICY, WARNING, PROVENANCE,
                             ACADEMIC, INTERESTS, FEATURES, FIELDS, counts, feature_values,
                             load_source, prepare, protected_files, save_dataset, sha, write_csv, write_json)
from counterfactuals import run_counterfactuals, text_report

SEED = 42
SETS = {'A_academic_only': ACADEMIC, 'B_interest_only': INTERESTS, 'C_combined': FEATURES}
GRID = {'tree__max_depth': [2, 3, 4, 5, None], 'tree__min_samples_leaf': [1, 3, 5], 'tree__ccp_alpha': [0.0, 0.01]}
SCORER = make_scorer(f1_score, labels=FIELDS, average='macro', zero_division=0)


def pipeline():
    return Pipeline([('impute', SimpleImputer(strategy='median', add_indicator=True, keep_empty_features=True)),
                     ('tree', DecisionTreeClassifier(random_state=SEED))])


def metrics(truth, prediction):
    report = classification_report(truth, prediction, labels=FIELDS, output_dict=True, zero_division=0)
    return {'accuracy': float(accuracy_score(truth, prediction)),
            'precision_macro': report['macro avg']['precision'], 'recall_macro': report['macro avg']['recall'],
            'macro_f1': report['macro avg']['f1-score'], 'classification_report': report,
            'confusion_matrix': confusion_matrix(truth, prediction, labels=FIELDS).tolist()}


def fit(records, repeats=30):
    usable = [r for r in records if r['target_field'] is not None]
    y = np.asarray([r['target_field'] for r in usable])
    distribution = counts(y)
    if min(distribution.values()) < 5:
        raise ValueError('Fewer than five clear cases in a field: stop/report insufficiency, do not relabel or change policy for class balance.')
    encoded = np.asarray([feature_values(r) for r in usable])
    train, test = train_test_split(np.arange(len(usable)), test_size=0.2, random_state=SEED, stratify=y)
    fold_count = min(5, min(counts(y[train]).values()))
    if fold_count < 2:
        raise ValueError('Insufficient training examples for CV.')
    cv = list(StratifiedKFold(n_splits=fold_count, shuffle=True, random_state=SEED).split(train, y[train]))
    models, results = {}, {}
    for key, names in SETS.items():
        X = encoded[:, [FEATURES.index(f) for f in names]]
        search = GridSearchCV(pipeline(), GRID, cv=cv, scoring=SCORER, n_jobs=1,
                              error_score='raise', return_train_score=True, refit=True)
        search.fit(X[train], y[train])
        model = search.best_estimator_
        pred_train, pred_test = model.predict(X[train]), model.predict(X[test])
        tr, ho = metrics(y[train], pred_train), metrics(y[test], pred_test)
        transformed_names = model['impute'].get_feature_names_out(names).tolist()
        mdi = dict(zip(transformed_names, model['tree'].feature_importances_.tolist()))
        permutation = permutation_importance(model, X[test], y[test], scoring=SCORER,
                                             n_repeats=repeats, random_state=SEED, n_jobs=1)
        trials = [{'params': params, 'mean_validation_macro_f1': float(mean), 'std_validation_macro_f1': float(sd),
                   'mean_training_macro_f1': float(tm)} for params, mean, sd, tm in zip(search.cv_results_['params'],
                    search.cv_results_['mean_test_score'], search.cv_results_['std_test_score'], search.cv_results_['mean_train_score'])]
        best = search.best_index_
        tree = model['tree']
        leaf = tree.tree_.children_left == -1
        grouped = {}
        for group, members in [('academic', ACADEMIC), ('interest', INTERESTS)]:
            indices = [i for i, name in enumerate(names) if name in members]
            if not indices:
                grouped[group] = None
                continue
            rng = np.random.default_rng(SEED)
            drops = []
            for _ in range(repeats):
                sample = X[test].copy()
                sample[:, indices] = X[test][rng.permutation(len(test))][:, indices]
                drops.append(ho['macro_f1'] - f1_score(y[test], model.predict(sample), labels=FIELDS, average='macro', zero_division=0))
            grouped[group] = {'mean_drop': float(np.mean(drops)), 'std_drop': float(np.std(drops))}
        results[key] = {'features': names, 'train': tr, 'holdout': ho,
                        'accuracy_gap': tr['accuracy'] - ho['accuracy'], 'macro_f1_gap': tr['macro_f1'] - ho['macro_f1'],
                        'cv': {'folds': fold_count, 'best_parameters': search.best_params_,
                               'best_macro_f1': float(search.best_score_), 'std_macro_f1': float(search.cv_results_['std_test_score'][best]),
                               'note': 'Training-only model-selection CV, not an independent estimate; holdout never used to choose parameters.'},
                        'cv_trials': trials, 'depth': int(tree.get_depth()), 'leaves': int(tree.get_n_leaves()),
                        'singleton_training_leaves': int(np.sum(tree.tree_.n_node_samples[leaf] == 1)),
                        'mdi_feature_importance': mdi,
                        'mdi_group_totals': {g: sum(v for n, v in mdi.items() if n.removeprefix('missingindicator_') in members)
                                             for g, members in [('academic', ACADEMIC), ('interest', INTERESTS)]},
                        'holdout_permutation_macro_f1': {f: {'mean_drop': float(permutation.importances_mean[i]),
                                                           'std_drop': float(permutation.importances_std[i])} for i, f in enumerate(names)},
                        'group_permutation_macro_f1': grouped,
                        'holdout_predictions': [{'profile_id': usable[i]['profile_id'], 'target': str(truth), 'prediction': str(pred)}
                                                for i, truth, pred in zip(test, y[test], pred_test)]}
        models[key] = model
    dummy = DummyClassifier(strategy='most_frequent').fit(encoded[train], y[train])
    report = {'warning': WARNING, 'policy_version': POLICY['version'], 'label_source': PROVENANCE,
              'expert_validated': False, 'human_reviewed': False, 'live_activation': False,
              'source_count': len(records), 'labelled_count': len(usable), 'retained_without_target': len(records) - len(usable),
              'label_status_counts': {s: sum(r['status'] == s for r in records) for s in ['provisional', 'ambiguous', 'incomplete']},
              'class_distribution': {'all_labelled': distribution, 'train': counts(y[train]), 'holdout': counts(y[test])},
              'seed': SEED, 'test_fraction': 0.2, 'parameter_grid': GRID,
              'split_ids': {'train': [usable[i]['profile_id'] for i in train], 'holdout': [usable[i]['profile_id'] for i in test]},
              'cv_fold_ids': [{'train': [usable[train[i]]['profile_id'] for i in a], 'validation': [usable[train[i]]['profile_id'] for i in b]} for a, b in cv],
              'preprocessing': 'Fixed existing grade encoding; median imputation inside Pipeline/CV training folds only. All source cases complete; no policy-label imputation.',
              'permutation_note': 'Post-fit holdout macro-F1 drop; negatives retained. SD is shuffle variation, not confidence interval or causal importance. No model retuning.',
              'permutation_repeats': repeats, 'majority_baseline_holdout': metrics(y[test], dummy.predict(encoded[test])),
              'experiments': results,
              'limitations': [
                  'The target is a constructed policy, not independently established educational truth.',
                  'Both sources influence provisional labels by design; model importance need not be 50/50.',
                  'The deterministic policy itself reproduces its own labels exactly; a tree approximates it, not validates it.',
                  'Ambiguous profiles are retained separately but excluded from fitting/holdout metrics; this selection bias can inflate apparent clarity.',
                  'Small class counts/holdout make accuracy, macro-F1 and importance unstable.',
                  'The same 100 synthetic profiles have been explored previously; this is not a new independent real-student test set.',
                  'One stratified split; CV used for parameter selection only, no claims of nested-CV performance.',
                  'No eligibility, admission probabilities, causal effects or actual student outcomes are evaluated.',
                  'Counterfactuals are diagnostics only, never training augmentation or human reviews.',
                  'Persisted trees are fitted on the training split only; no full-data refit or deployment.']}
    return models, report


def plots(output, models, report):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from sklearn.metrics import ConfusionMatrixDisplay
    from sklearn.tree import plot_tree
    fig, axes = plt.subplots(1, 3, figsize=(18, 5.5))
    for ax, (key, result) in zip(axes, report['experiments'].items()):
        ConfusionMatrixDisplay(np.asarray(result['holdout']['confusion_matrix']), display_labels=FIELDS).plot(ax=ax, colorbar=False, cmap='Blues', xticks_rotation=45)
        ax.set_title(key + f"\nAccuracy {result['holdout']['accuracy']:.1%}")
    fig.suptitle('Holdout agreement with PROVISIONAL SYNTHETIC labels — not student suitability')
    fig.tight_layout()
    fig.savefig(output / 'confusion_matrices.png', dpi=150)
    plt.close(fig)
    for key, model in models.items():
        names = model['impute'].get_feature_names_out(SETS[key]).tolist()
        tree = model['tree']
        fig, ax = plt.subplots(figsize=(max(16, tree.get_n_leaves() * 1.8), max(8, (tree.get_depth() + 1) * 1.8)))
        plot_tree(tree, feature_names=names, class_names=tree.classes_, filled=True, rounded=True, fontsize=8, ax=ax)
        ax.set_title(key + ' — PROVISIONAL SYNTHETIC labels only', fontsize=15)
        fig.tight_layout()
        fig.savefig(output / (key + '_tree.png'), dpi=130)
        plt.close(fig)
    fig, axes = plt.subplots(1, 3, figsize=(18, 6))
    for ax, (key, result) in zip(axes, report['experiments'].items()):
        importance = result['mdi_feature_importance']
        ax.barh(list(importance), list(importance.values()), color='#138e9c')
        ax.set_xlim(0, 1)
        ax.set_xlabel('Training impurity importance (not causal)')
        ax.set_title(key)
        ax.invert_yaxis()
    fig.suptitle('Feature importance for approximating a provisional policy')
    fig.tight_layout()
    fig.savefig(output / 'feature_importance.png', dpi=150)
    plt.close(fig)


def report_text(report):
    lines = ['EXPERIMENTAL DECISION TREE EVALUATION', WARNING, '',
             f"Original synthetic rows: {report['source_count']}; provisional targets: {report['labelled_count']}; retained without targets: {report['retained_without_target']}",
             f"Training: {len(report['split_ids']['train'])}; holdout: {len(report['split_ids']['holdout'])}",
             'Identical split and CV folds for A/B/C. Policy and search fixed before this run.',
             'All precision/recall/F1 below are macro averages across all five fields.', '']
    for key, r in report['experiments'].items():
        lines.extend([key,
            f"  Train accuracy {r['train']['accuracy']:.4f}; holdout accuracy {r['holdout']['accuracy']:.4f}",
            f"  Holdout precision {r['holdout']['precision_macro']:.4f}; recall {r['holdout']['recall_macro']:.4f}; macro F1 {r['holdout']['macro_f1']:.4f}",
            f"  Train-holdout accuracy gap {r['accuracy_gap']:.4f}; macro-F1 gap {r['macro_f1_gap']:.4f}",
            f"  Selected CV macro F1 {r['cv']['best_macro_f1']:.4f} +/- {r['cv']['std_macro_f1']:.4f} SD (selection estimate)",
            f"  Depth {r['depth']}; leaves {r['leaves']}; singleton training leaves {r['singleton_training_leaves']}",
            '  Selected parameters: ' + str(r['cv']['best_parameters']),
            '  MDI group totals: ' + str(r['mdi_group_totals']),
            '  Group permutation (holdout macro-F1 drops): ' + str(r['group_permutation_macro_f1']),
            '  Confusion matrix; rows=true, columns=predicted: ' + ', '.join(FIELDS),
            *['    ' + str(row) for row in r['holdout']['confusion_matrix']], ''])
    lines.extend(['Majority baseline holdout accuracy: ' + str(report['majority_baseline_holdout']['accuracy']),
                  '', 'Interpretation:',
                  'Positive train-holdout gaps and small leaves indicate overfitting risk. A zero/negative gap is not proof of generalisation.',
                  'Read feature_importance.csv for per-feature MDI and permutation mean/SD. Importance is model- and sample-dependent.',
                  'Do not choose or revise labels from these results. Review the counterfactual report for actual responsiveness.',
                  '', 'Limitations:', *report['limitations'], '',
                  'Primary implementation references:',
                  'https://scikit-learn.org/stable/common_pitfalls.html',
                  'https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html',
                  'https://scikit-learn.org/stable/modules/permutation_importance.html'])
    return '\n'.join(lines) + '\n'


def run(output):
    output = Path(output).resolve()
    if not output.is_relative_to(HERE / 'runs') or output == HERE / 'runs':
        raise ValueError('Use a NEW versioned subdirectory within this experiment/runs only.')
    if output.exists():
        raise FileExistsError('Run exists; never overwrite. Choose a new versioned output folder.')
    before = protected_files()
    rows = load_source()
    records = prepare(rows)
    output.mkdir(parents=True)
    # Preserve dataset/policy even if class support is too small for modelling.
    save_dataset(output, records)
    write_json(output / 'policy.json', POLICY)
    models, report = fit(records)
    report.update(source_sha256=sha(SOURCE), policy_sha256=sha(POLICY_PATH),
                  python=platform.python_version(), packages={p: version(p) for p in ['scikit-learn', 'numpy', 'scipy', 'joblib', 'matplotlib']})
    for key, model in models.items():
        artifact = output / (key + '.joblib')
        joblib.dump({'pipeline': model, 'features': SETS[key], 'warning': WARNING, 'experimental_only': True,
                     'policy_version': POLICY['version'], 'source_sha256': report['source_sha256'],
                     'expert_validated': False, 'live_activation': False}, artifact)
        restored = joblib.load(artifact)  # Only trusted artifact just written locally.
        matrix = np.asarray([feature_values(r) for r in rows])[:, [FEATURES.index(f) for f in SETS[key]]]
        np.testing.assert_array_equal(model.predict(matrix), restored['pipeline'].predict(matrix))
        names = model['impute'].get_feature_names_out(SETS[key]).tolist()
        (output / (key + '_tree.txt')).write_text(WARNING + '\n' + export_text(model['tree'], feature_names=names), encoding='utf-8')
    report['model_persistence_roundtrip'] = True
    counterfactual, detail = run_counterfactuals(models, SETS, rows)
    write_json(output / 'counterfactual_report.json', counterfactual)
    write_csv(output / 'counterfactual_interventions.csv', list(detail[0]), detail)
    (output / 'counterfactual_report.txt').write_text(text_report(counterfactual), encoding='utf-8')
    write_json(output / 'evaluation.json', report)
    (output / 'analysis-report.txt').write_text(report_text(report), encoding='utf-8')
    importance_rows = []
    for key, result in report['experiments'].items():
        for feature, value in result['mdi_feature_importance'].items():
            perm = result['holdout_permutation_macro_f1'].get(feature, {})
            importance_rows.append({'model': key, 'feature': feature, 'mdi': value,
                                    'permutation_mean_drop': perm.get('mean_drop', ''), 'permutation_std': perm.get('std_drop', '')})
    write_csv(output / 'feature_importance.csv', list(importance_rows[0]), importance_rows)
    plots(output, models, report)
    after = protected_files()
    if before != after:
        raise RuntimeError('A protected source changed during run; inspect, do not use this output.')
    manifest = {'warning': WARNING, 'source_sha256': sha(SOURCE), 'policy_sha256': sha(POLICY_PATH),
                'created_utc': datetime.now(timezone.utc).isoformat(),
                'protected_files_before': before, 'protected_files_after': after,
                'code_sha256': {p.name: sha(p) for p in HERE.glob('*.py')},
                'outputs_sha256': {p.name: sha(p) for p in output.iterdir() if p.is_file()},
                'mysql_accessed': False, 'human_workflow_modified': False, 'live_activation': False}
    write_json(output / 'manifest.json', manifest)
    write_json(output / 'COMPLETE.json', {'manifest_sha256': sha(output / 'manifest.json')})
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir', type=Path, required=True)
    args = parser.parse_args()
    result = run(args.output_dir)
    print(WARNING)
    print('Labelled:', result['labelled_count'], 'Retained without target:', result['retained_without_target'])
    for key, record in result['experiments'].items():
        print(key, 'train accuracy', round(record['train']['accuracy'], 4), 'holdout accuracy', round(record['holdout']['accuracy'], 4), 'macro F1', round(record['holdout']['macro_f1'], 4))
