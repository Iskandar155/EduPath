"""Offline synthetic research only. Always write to an unused output folder."""
import argparse
import json
import random
from pathlib import Path
import joblib
import sklearn
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.dummy import DummyClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from predict import ROOT, PILOT, LABELS, SUBJECTS, FEATURES, VERSION, digest, features, sources


def simulate(x):
    # Preserve the old central/support policy when both groups are documented.
    # A single topic has no supporting-group constraint.
    c, s, _, count, _ = x
    if c >= 7 and (not count or s >= 5):
        return LABELS[2]
    if c < 5 or (count and s < 3):
        return LABELS[0]
    return LABELS[1]


def cohort(points):
    rng = random.Random(51013)
    patterns = set()
    while len(patterns) < 1000:
        patterns.add(tuple(rng.choice(list(points)) for _ in SUBJECTS))
    people = sorted(patterns)
    rng.shuffle(people)
    return people[:800], people[800:]


def metrics(y, pred):
    cm = confusion_matrix(y, pred, labels=LABELS)
    return dict(n=len(y), distribution=cm.sum(axis=1).tolist(), confusion=cm.tolist(),
                accuracy=accuracy_score(y, pred), macroF1=f1_score(y, pred, labels=LABELS, average="macro", zero_division=0))


def train(out):
    profiles, points = sources()
    # Only one teaching example per unique emphasis/level signature per person.
    groups = {}
    for p in profiles.values():
        signature = (p["level"], tuple(p["central"]), tuple(p["support"]))
        groups.setdefault(signature, p)
    train_students, test_students = cohort(points)
    assert not set(train_students).intersection(test_students)

    def data(people, ps):
        x = [features(dict(zip(SUBJECTS, g)), p, points) for g in people for p in ps]
        return np.asarray(x), np.asarray([simulate(row) for row in x])

    def fit(ps):
        x, y = data(train_students, ps)
        return DecisionTreeClassifier(max_depth=6, min_samples_leaf=8, random_state=51013).fit(x, y)

    x, y = data(train_students, groups.values())
    tx, ty = data(test_students, groups.values())
    tree = fit(groups.values())
    dummy = DummyClassifier(strategy="most_frequent").fit(x, y)
    report = dict(labelOrigin="SYNTHETIC_POLICY_GENERATED", labels=LABELS, trainingStudents=len(train_students),
                  holdoutStudents=len(test_students), distinctSignatures=len(groups), treeDepth=int(tree.get_depth()),
                  leaves=int(tree.get_n_leaves()), importance=dict(zip(FEATURES, tree.feature_importances_.tolist())),
                  train=metrics(y, tree.predict(x)), holdout=metrics(ty, tree.predict(tx)),
                  dummy=metrics(ty, dummy.predict(tx)), byFieldLevel={}, unseenProfiles=[], examples={})
    for signature, profile in groups.items():
        other = fit([p for k, p in groups.items() if k != signature])
        xx, yy = data(test_students, [profile])
        report["unseenProfiles"].append(dict(signature=signature, **metrics(yy, other.predict(xx))))
    programmes = {}
    for key, p in profiles.items():
        programmes.setdefault(key.split(':')[0], p)
    for field, level in sorted({(p["field"], p["level"]) for p in programmes.values()}):
        subset = [p for p in programmes.values() if (p["field"], p["level"]) == (field, level)]
        xx, yy = data(test_students, subset)
        report["byFieldLevel"][field+'/'+level] = dict(programmes=len(subset), **metrics(yy, tree.predict(xx)))
    for pattern in ["AAAAA", "AECCB", "EACCB", "CCAAB", "FFFFF"]:
        xx, _ = data([pattern], profiles.values())
        report["examples"][pattern] = dict(zip(profiles, tree.predict(xx).tolist()))
    out.mkdir(exist_ok=False)
    joblib.dump(tree, out/"tree.joblib", compress=3)
    manifest = dict(version=VERSION, features=FEATURES, sklearn=sklearn.__version__,
                    model=digest(out/"tree.joblib"), additional=digest(ROOT/"additional.json"),
                    pilot=digest(PILOT/"source.json"), bridges=digest(ROOT/"bridges.mjs"))
    for name, value in [("manifest", manifest), ("evaluation", report)]:
        (out/(name+".json")).write_text(json.dumps(value, indent=2)+"\n", encoding="utf8")
    print(report["holdout"], report["dummy"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    train(parser.parse_args().output)
