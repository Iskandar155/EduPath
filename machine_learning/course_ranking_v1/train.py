"""Separate synthetic experiment; never enters the human-reviewed export workflow."""
import argparse
import hashlib
import itertools
import json
import random
from pathlib import Path
import joblib
import numpy as np
import sklearn
from sklearn.dummy import DummyClassifier
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, confusion_matrix
from sklearn.model_selection import GroupShuffleSplit, GroupKFold, cross_validate
from sklearn.tree import DecisionTreeClassifier, export_text, export_graphviz
from model_contract import SUBJECTS, POINTS, LABELS, FEATURES, VERSION, WARNING, features, provisional_label

def metrics(y, predicted):
    return {'accuracy': accuracy_score(y, predicted), 'macroF1': f1_score(y, predicted, labels=LABELS, average='macro', zero_division=0),
            'macroPrecision': precision_score(y, predicted, labels=LABELS, average='macro', zero_division=0),
            'macroRecall': recall_score(y, predicted, labels=LABELS, average='macro', zero_division=0),
            'confusionMatrix': confusion_matrix(y, predicted, labels=LABELS).tolist(), 'labelOrder': LABELS}

def run(out):
    out.mkdir(parents=True, exist_ok=False)
    rng = random.Random(412)
    # Artificial concept masks exercise the model, NOT invented real courses.
    masks = [[s] for s in SUBJECTS] + [list(v) for v in itertools.combinations(SUBJECTS[:6], 2)]
    rows = []
    for n in range(300):
        grades = {s: rng.choice(list(POINTS)) if rng.random() > .06 else None for s in SUBJECTS}
        for i, subjects in enumerate(masks):
            x = features(grades, subjects)
            rows.append({'syntheticStudentGroup': f'SIM-{n:04}', 'syntheticConcept': f'CONCEPT-{i}',
                         'grades': grades, 'subjects': subjects, 'target': provisional_label(x),
                         'labelOrigin': 'PROVISIONAL_SYNTHETIC_NOT_HUMAN_REVIEWED', 'policy': VERSION,
                         'rationale': 'Deferred: missing mapped grade' if x is None else f'Experimental equal-topic summary: mean={x[0]:.3f}, minimum={x[1]}; no admission inference.'})
    complete = [r for r in rows if r['target'] is not None]
    X = np.array([features(r['grades'], r['subjects']) for r in complete])
    y = np.array([r['target'] for r in complete]); groups = np.array([r['syntheticStudentGroup'] for r in complete])
    train, test = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=412).split(X, y, groups))
    model = DecisionTreeClassifier(max_depth=4, min_samples_leaf=8, random_state=412)
    cv = cross_validate(model, X[train], y[train], groups=groups[train], cv=GroupKFold(5), scoring=['accuracy', 'f1_macro'], return_train_score=True)
    model.fit(X[train], y[train])
    baseline = DummyClassifier(strategy='most_frequent').fit(X[train], y[train])
    evaluation = {'warning': WARNING, 'dataset': {'profiles': 300, 'pairs': len(rows), 'labelledPairs': len(complete), 'deferredPairs': len(rows)-len(complete)},
                  'trainGroups': sorted(set(groups[train])), 'testGroups': sorted(set(groups[test])),
                  'groupOverlap': sorted(set(groups[train]) & set(groups[test])),
                  'training': metrics(y[train], model.predict(X[train])), 'holdout': metrics(y[test], model.predict(X[test])),
                  'baselineMostFrequent': metrics(y[test], baseline.predict(X[test])),
                  'policyOracleAccuracy': 1.0, 'policyOracleMeaning': 'Labels are defined by this policy, so agreement is tautological, not independent validation.',
                  'crossValidationTrainingOnly': {k: v.tolist() for k,v in cv.items() if 'score' in k or 'accuracy' in k or 'f1' in k},
                  'features': dict(zip(FEATURES, model.feature_importances_.tolist())), 'depth': model.get_depth(), 'leaves': model.get_n_leaves(),
                  'preprocessing': 'Fixed grade-point encoding, relevant-subject mean/min/count and evidence mask. No learned global preprocessing. Missing mapped evidence abstains.',
                  'limitations': ['Synthetic independent grades are not representative of real students.', 'Course concept masks are artificial, not catalogue programmes.',
                                  'Student groups are disjoint; this does not validate unseen course curricula.', 'No hyperparameter search or holdout tuning.',
                                  'High performance merely reconstructs the synthetic label policy.', 'No expert review, consent claim or educational outcome validation.']}
    evaluation['trainHoldoutAccuracyGap'] = evaluation['training']['accuracy'] - evaluation['holdout']['accuracy']
    cases = []
    for name, grades in [('math-strong', {'MATH':'A','SCI':'D'}), ('science-strong', {'MATH':'D','SCI':'A'}),
                         ('both-strong', {'MATH':'A','SCI':'A'}), ('both-weak', {'MATH':'E','SCI':'E'}),
                         ('missing', {'MATH':None,'SCI':'A'}), ('math-changed-only', {'MATH':'A','SCI':'A'})]:
        predictions = []
        for concept, subjects in [('SYNTHETIC-MATH-COURSE',['MATH']),('SYNTHETIC-SCIENCE-COURSE',['SCI'])]:
            x = features(grades, subjects)
            label = str(model.predict([x])[0]) if x is not None else None
            predictions.append({'concept': concept, 'label': label, 'priority': LABELS.index(label) if label else None})
        cases.append({'scenario':name,'grades':grades,'predictions':predictions,
                      'rankedConcepts': [p['concept'] for p in sorted([p for p in predictions if p['priority'] is not None],key=lambda p:(-p['priority'],p['concept']))]})
    joblib.dump(model, out/'model.joblib')
    manifest = {'version':VERSION,'sklearnVersion':sklearn.__version__,'modelSha256':hashlib.sha256((out/'model.joblib').read_bytes()).hexdigest(),
                'features':FEATURES,'labels':LABELS,'warning':WARNING,'trainingDataOrigin':'SYNTHETIC_ONLY',
                'contractSha256':hashlib.sha256(Path(__file__).with_name('model_contract.py').read_bytes()).hexdigest()}
    for name,data in [('dataset.json',rows),('evaluation.json',evaluation),('counterfactuals.json',cases),('manifest.json',manifest)]:
        (out/name).write_text(json.dumps(data,indent=2,default=lambda v:v.item() if isinstance(v,np.generic) else str(v)),encoding='utf-8')
    (out/'tree.txt').write_text(export_text(model,feature_names=FEATURES),encoding='utf-8')
    export_graphviz(model,out_file=str(out/'tree.dot'),feature_names=FEATURES,class_names=model.classes_,filled=True)
    print(json.dumps({'output':str(out),'holdout':evaluation['holdout'],'baseline':evaluation['baselineMostFrequent']['accuracy'],'groupOverlap':evaluation['groupOverlap']}))

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--out',type=Path,required=True)
    run(parser.parse_args().out)
