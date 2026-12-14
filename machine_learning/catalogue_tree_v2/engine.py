"""Version 2: exact-site evidence, shared feature contract, no simulation at inference."""
import json
import sys
from pathlib import Path
import joblib
import sklearn
from sklearn.tree import DecisionTreeClassifier

ROOT = Path(__file__).resolve().parent
V1 = ROOT.parent / 'catalogue_tree_v1'
sys.path.insert(0, str(V1))
from predict import SUBJECTS, FEATURES, LABELS, digest, features, sources, PILOT

VERSION = 'catalogue-tree-v2'
RUN = ROOT / 'run-v2'


def load_profiles():
    prior = json.loads((V1 / 'run-v1/manifest.json').read_bytes())
    for path, key in [('bridges.mjs', 'bridges'), ('additional.json', 'additional'),
                      ('run-v1/tree.joblib', 'model'), (PILOT / 'source.json', 'pilot')]:
        if digest(V1 / path) != prior[key]:
            raise ValueError('Changed baseline')
    records, points = sources()
    evidence = json.loads((ROOT / 'evidence.json').read_bytes())
    approved_scope = {(code, site): topic for topic, group in evidence['groups'].items()
                      for code, sites in group.items() for site in sites}
    for p in json.loads((ROOT / 'profiles.json').read_bytes()):
        key = p['key']
        topic = approved_scope.pop((p['code'], int(key.split(':')[1])))
        central = p['subjects']
        if (key in records or not p['campus'] or not p['sources'] or not central
                or central != evidence['topics'][topic]['subjects'] or not set(central) <= set(SUBJECTS)
                or p['assumptionStatus'] != 'RESEARCH_ASSUMPTION'):
            raise ValueError('Invalid profile')
        records[key] = dict(field=p['field'], level=p['level'], central=central, support=[],
                            fingerprint=p['fingerprint'])
    if approved_scope:
        raise ValueError('Incomplete site set')
    return records, points


def provenance():
    return dict(version=VERSION, features=FEATURES, sklearn=sklearn.__version__,
                baseline=digest(V1 / 'run-v1/manifest.json'), profiles=digest(ROOT / 'profiles.json'),
                evidence=digest(ROOT / 'evidence.json'), adapter=digest(ROOT / 'engine.py'),
                featuresSource=digest(V1 / 'predict.py'))


def predict(items):
    manifest = json.loads((RUN / 'manifest.json').read_bytes())
    if provenance() != manifest['inputs'] or digest(RUN / 'tree.joblib') != manifest['model']:
        raise ValueError('Integrity mismatch')
    profiles, points = load_profiles()
    if not 0 < len(items) <= len(profiles) or len({i['key'] for i in items}) != len(items):
        raise ValueError('Invalid batch')
    x = []
    for item in items:
        p = profiles[item['key']]
        row = features(item['grades'], p, points)
        if item['fingerprint'] != p['fingerprint'] or row is None:
            raise ValueError('Inadequate or stale evidence')
        x.append(row)
    tree = joblib.load(RUN / 'tree.joblib')
    if not isinstance(tree, DecisionTreeClassifier) or set(tree.classes_) != set(LABELS) or tree.n_features_in_ != len(FEATURES):
        raise ValueError('Estimator mismatch')
    return dict(version=VERSION, invoked=True, modelSha256=manifest['model'],
                predictions=[dict(key=i['key'], label=str(y), priority=LABELS.index(y), status='PREDICTED')
                             for i, y in zip(items, tree.predict(x))])


if __name__ == '__main__':
    try:
        print(json.dumps(predict(json.loads(sys.stdin.buffer.read(65536))['items'])))
    except Exception:
        sys.exit(1)
