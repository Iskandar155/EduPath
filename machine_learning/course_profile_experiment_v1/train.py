"""Train a genuine course-pair DecisionTreeClassifier, research only and default offline."""
import argparse
from collections import Counter
import json
from pathlib import Path
import shutil
import joblib
import numpy as np
import sklearn
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, make_scorer, precision_score, recall_score, ConfusionMatrixDisplay
from sklearn.model_selection import GroupShuffleSplit, GroupKFold, GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier, export_text, export_graphviz, plot_tree
from contract import SUBJECTS, LABELS, FEATURES, WARNING, load_source, matrix, predict_courses, sha
from dataset import SEED, generate, demo_grades, group_key

def write(path, value):
    serialized = json.dumps(value, indent=2, allow_nan=False, default=lambda v: v.item() if isinstance(v, np.generic) else str(v))
    with path.open('x', encoding='utf8') as f:
        f.write(serialized+'\n')

def metrics(y, predicted):
    return {'accuracy': accuracy_score(y, predicted), 'macroF1': f1_score(y, predicted, labels=LABELS, average='macro', zero_division=0),
            'macroPrecision': precision_score(y, predicted, labels=LABELS, average='macro', zero_division=0),
            'macroRecall': recall_score(y, predicted, labels=LABELS, average='macro', zero_division=0),
            'confusionMatrix': confusion_matrix(y, predicted, labels=LABELS).tolist(), 'labelOrder': LABELS,
            'perClass': classification_report(y, predicted, labels=LABELS, output_dict=True, zero_division=0)}

def run(source_dir, out):
    source = load_source(source_dir)
    out.mkdir(parents=True, exist_ok=False)  # Existing runs/models can NEVER be overwritten.
    data = generate(source)
    write(out/'dataset.json', data)
    shutil.copyfile(source_dir/'source.json', out/'adopted-source.json')
    shutil.copyfile(source_dir/'manifest.json', out/'preservation-manifest.json')
    # Group split includes students whose examples are all deferred, before filtering.
    students = data['students']; groups_all = np.array([s['studentGroup'] for s in students])
    train_students, test_students = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=SEED).split(students, groups=groups_all))
    train_groups, test_groups = set(groups_all[train_students]), set(groups_all[test_students])
    labelled = [r for r in data['pairs'] if r['targetLabel'] is not None]
    X = np.array(matrix(labelled)); y = np.array([r['targetLabel'] for r in labelled]); groups = np.array([r['studentGroup'] for r in labelled])
    tr = np.array([i for i, g in enumerate(groups) if g in train_groups]); te = np.array([i for i, g in enumerate(groups) if g in test_groups])
    pipe = Pipeline([('imputer', SimpleImputer(strategy='median', keep_empty_features=True)), ('tree', DecisionTreeClassifier(random_state=SEED))])
    folds = list(GroupKFold(n_splits=5).split(X[tr], y[tr], groups[tr]))
    cv_audit = [{'trainGroups': sorted(set(groups[tr][a])), 'validationGroups': sorted(set(groups[tr][b]))} for a, b in folds]
    # Hyperparameters and learned medians see only inner training folds; no holdout tuning.
    search = GridSearchCV(pipe, {'tree__max_depth': [3, 4, 6], 'tree__min_samples_leaf': [5, 15]},
                          scoring=make_scorer(f1_score, labels=LABELS, average='macro', zero_division=0), cv=folds, refit=True, n_jobs=1, return_train_score=True)
    search.fit(X[tr], y[tr]); model = search.best_estimator_; tree = model.named_steps['tree']
    baseline = DummyClassifier(strategy='most_frequent').fit(np.zeros((len(tr), 1)), y[tr])
    pred = model.predict(X[te])
    evaluation = {'warning': WARNING, 'dataset': {'students': len(students), 'pairs': len(data['pairs']), 'labelled': len(labelled),
                    'deferred': len(data['pairs'])-len(labelled), 'classCounts': dict(Counter(r['targetLabel'] or 'DEFERRED' for r in data['pairs']))},
                  'split': {'trainStudents': len(train_groups), 'testStudents': len(test_groups), 'trainPairs': len(tr), 'testPairs': len(te),
                            'trainGroups': sorted(train_groups), 'testGroups': sorted(test_groups), 'overlap': sorted(train_groups & test_groups), 'cvFolds': cv_audit},
                  'training': metrics(y[tr], model.predict(X[tr])), 'holdout': metrics(y[te], pred),
                  'dummyHoldout': metrics(y[te], baseline.predict(np.zeros((len(te), 1)))),
                  'selectedParameters': search.best_params_, 'cvBestMeanMacroF1': search.best_score_,
                  'cvCandidates': [{'parameters': p, 'meanTrainingMacroF1': float(a), 'meanValidationMacroF1': float(b), 'stdValidationMacroF1': float(c)}
                                   for p, a, b, c in zip(search.cv_results_['params'], search.cv_results_['mean_train_score'], search.cv_results_['mean_test_score'], search.cv_results_['std_test_score'])],
                  'featureImportance': dict(zip(FEATURES, tree.feature_importances_.tolist())), 'treeDepth': tree.get_depth(), 'leafCount': tree.get_n_leaves(),
                  'preprocessing': 'Fixed shared grade encoding + generic course-group means. Training-only median imputation for remaining nulls; missing relevant evidence abstains before inference. No labels, policy thresholds, IDs or interest scores in predictors.',
                  'imputerTrainingMedians': model.named_steps['imputer'].statistics_.tolist(),
                  'limitations': ['The same assumed policy generates both training and holdout labels: high agreement can be trivial.',
                                  'Generic central/supporting means make the assumed rule particularly easy to learn; not independent validation.',
                                  'Three Business profiles share the same relevant subjects with different emphasis; no unseen-course generalisation established.',
                                  'Synthetic grade distributions and policy thresholds are not population evidence.',
                                  'Model class ordering and tied ranks are not measured course preference or university eligibility.',
                                  'Only this new offline experiment is trained. No website integration or original label adoption.']}
    evaluation['trainingHoldoutAccuracyGap'] = evaluation['training']['accuracy']-evaluation['holdout']['accuracy']
    evaluation['trainingHoldoutMacroF1Gap'] = evaluation['training']['macroF1']-evaluation['holdout']['macroF1']
    joblib.dump(model, out/'model.joblib')
    # Predictions below use the reloaded trained artifact, not the simulation policy.
    model = joblib.load(out/'model.joblib')
    demos = [{'scenario': name, **predict_courses(model, source, grades)} for name, grades in demo_grades()]
    counterfactuals = []
    def signature(result):
        return {str(c['programmeId']): {'label': c['label'], 'rank': c['rank']} for c in result['courses']}
    for name, grades in demo_grades()[:6]:
        before = predict_courses(model, source, grades)
        for s in SUBJECTS:
            for grade in source['grades']:
                if grade == grades[s]: continue
                altered = {**grades, s: grade}; after = predict_courses(model, source, altered)
                counterfactuals.append({'scenario': name, 'changedSubject': s, 'from': grades[s], 'to': grade, 'beforeGrades': grades, 'afterGrades': altered,
                                       'before': signature(before), 'after': signature(after),
                                       'predictionChanged': any(signature(before)[k]['label'] != signature(after)[k]['label'] for k in signature(before)),
                                       'rankingChanged': any(signature(before)[k]['rank'] != signature(after)[k]['rank'] for k in signature(before))})
    cf = {'warning': WARNING, 'cases': counterfactuals, 'total': len(counterfactuals),
          'predictionChanges': sum(c['predictionChanged'] for c in counterfactuals), 'rankingChanges': sum(c['rankingChanged'] for c in counterfactuals),
          'bySubject': {s: {'predictionChanges': sum(c['predictionChanged'] for c in counterfactuals if c['changedSubject'] == s),
                            'rankingChanges': sum(c['rankingChanged'] for c in counterfactuals if c['changedSubject'] == s)} for s in SUBJECTS}}
    write(out/'evaluation.json', evaluation); write(out/'demonstration.json', demos); write(out/'counterfactuals.json', cf)
    write(out/'holdout-predictions.json', [{'pairId': labelled[i]['pairId'], 'target': str(y[i]), 'prediction': str(p)} for i, p in zip(te, pred)])
    (out/'tree.txt').write_text(export_text(tree, feature_names=FEATURES), encoding='utf8')
    export_graphviz(tree, out_file=str(out/'tree.dot'), feature_names=FEATURES, class_names=tree.classes_.tolist(), filled=True)
    fig, ax = plt.subplots(figsize=(16, 9)); plot_tree(tree, feature_names=FEATURES, class_names=tree.classes_.tolist(), filled=True, rounded=True, fontsize=8, ax=ax)
    ax.set_title('Synthetic Business experiment — learned Decision Tree (not admission policy)'); fig.tight_layout(); fig.savefig(out/'tree.png', dpi=160); plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 7)); ConfusionMatrixDisplay(confusion_matrix(y[te], pred, labels=LABELS), display_labels=['Priority', 'Developing', 'Strong']).plot(ax=ax, colorbar=False, cmap='Blues')
    ax.set_title('Student-group holdout: synthetic-policy agreement only'); fig.tight_layout(); fig.savefig(out/'confusion-matrix.png', dpi=150); plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 7)); order = np.argsort(tree.feature_importances_); ax.barh(np.array(FEATURES)[order], tree.feature_importances_[order], color='#158b96'); ax.set_title('Impurity importance — synthetic policy reconstruction'); ax.set_xlabel('Importance (not causal educational relevance)'); fig.tight_layout(); fig.savefig(out/'feature-importance.png', dpi=150); plt.close(fig)
    preserved = json.loads((out/'preservation-manifest.json').read_text(encoding='utf8'))['preservedFiles']
    if any(sha(p) != h for p, h in preserved.items()): raise ValueError('Existing source/artifact changed')
    write(out/'manifest.json', {'version': 'business-course-experiment-v1', 'labelOrigin': 'SYNTHETIC_POLICY_GENERATED', 'productionEnabled': False,
                               'sourceSha256': sha(out/'adopted-source.json'), 'modelSha256': sha(out/'model.joblib'), 'datasetSha256': sha(out/'dataset.json'),
                               'policySha256': sha(Path(__file__).with_name('policy.json')), 'sklearnVersion': sklearn.__version__, 'numpyVersion': np.__version__,
                               'features': FEATURES, 'labels': LABELS, 'warning': WARNING, 'originalFilesPreserved': len(preserved),
                               'sourceCodeHashes': {p.name: sha(p) for p in Path(__file__).parent.glob('*.py')}})
    print(json.dumps({'output': str(out), 'dataset': evaluation['dataset'], 'holdout': evaluation['holdout'],
                      'dummyAccuracy': evaluation['dummyHoldout']['accuracy'], 'treeDepth': tree.get_depth(), 'leafCount': tree.get_n_leaves(),
                      'counterfactualPredictionChanges': cf['predictionChanges'], 'counterfactualRankingChanges': cf['rankingChanges']}, default=lambda v: v.item() if isinstance(v, np.generic) else str(v)))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True); parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args(); run(args.source, args.out)
