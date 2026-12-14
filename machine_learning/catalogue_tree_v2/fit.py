"""Fit into a NEW folder. Only distinct grade tuples and unique emphasis signatures."""
import itertools
import json
import random
import sys
import joblib
import numpy as np
from pathlib import Path
from sklearn.tree import DecisionTreeClassifier
from sklearn.dummy import DummyClassifier
from engine import provenance, load_profiles, features, SUBJECTS, LABELS, FEATURES, digest, V1
from train import simulate, metrics, cohort

SEED = 51214


def split(points):
    # Even previously used synthetic grade patterns are excluded.
    excluded = set(sum(cohort(points), []))
    pool = [g for g in itertools.product(points, repeat=len(SUBJECTS)) if g not in excluded]
    people = random.Random(SEED).sample(pool, 1500)
    return people[:1200], people[1200:]


def signature(p):
    return p['level'], tuple(p['central']), tuple(p['support'])


def train(out):
    profiles, points = load_profiles()
    unique = {signature(p): p for p in profiles.values()}
    train_set, test_set = split(points)

    def pairs(people, courses):
        rows = [features(dict(zip(SUBJECTS, grades)), p, points) for grades in people for p in courses]
        return np.array(rows), [simulate(row) for row in rows]

    def fit(courses):
        x, y = pairs(train_set, courses)
        return DecisionTreeClassifier(max_depth=6, min_samples_leaf=8, random_state=SEED).fit(x, y)

    def score(model, people, courses):
        x, y = pairs(people, courses)
        return metrics(y, model.predict(x))

    tree = fit(unique.values())
    dummy = DummyClassifier(strategy='most_frequent').fit(*pairs(train_set, unique.values()))
    report = dict(origin='SYNTHETIC_POLICY_GENERATED', labels=LABELS, seed=SEED,
                  trainStudents=len(train_set), holdoutStudents=len(test_set), signatures=len(unique),
                  depth=int(tree.get_depth()), leaves=int(tree.get_n_leaves()),
                  importance=dict(zip(FEATURES, tree.feature_importances_.tolist())),
                  train=score(tree, train_set, unique.values()), holdout=score(tree, test_set, unique.values()),
                  dummy=score(dummy, test_set, unique.values()), unseen=[], fields={}, examples={})
    # Remove both levels together for the same subject combination.
    for emphasis in sorted({k[1:] for k in unique}):
        other = fit([p for k,p in unique.items() if k[1:] != emphasis])
        test = [p for k,p in unique.items() if k[1:] == emphasis]
        report['unseen'].append(dict(emphasis=emphasis, **score(other, test_set, test)))
    for field, level in sorted({(p['field'], p['level']) for p in profiles.values()}):
        selected = {k:p for k,p in profiles.items() if (p['field'], p['level']) == (field, level)}
        programmes = {k.split(':')[0]:p for k,p in selected.items()}
        report['fields'][field+'/'+level] = dict(programmes=len(programmes), offerings=len(selected),
                                                 **score(tree, test_set, programmes.values()))
    for pattern in ['AAAAA','AECCB','EACCB','CCAAB','FFFFF']:
        x, _ = pairs([pattern], profiles.values())
        report['examples'][pattern] = dict(zip(profiles, tree.predict(x).tolist()))
    out.mkdir(exist_ok=False)
    joblib.dump(tree, out/'tree.joblib', compress=3)
    manifest = dict(inputs=provenance(), model=digest(out/'tree.joblib'), policy=digest(V1/'train.py'),
                    trainer=digest(Path(__file__)))
    for name, data in [('manifest', manifest), ('evaluation', report)]:
        (out/(name+'.json')).write_bytes((json.dumps(data, indent=2)+'\n').encode())
    print(report['holdout'], report['dummy'])


if __name__ == '__main__':
    train(Path(sys.argv[1]))
