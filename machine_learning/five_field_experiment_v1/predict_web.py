"""Bounded stdin-only Phase 4E bridge; trusted local model, no retraining or files written."""
import json
import sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'course_profile_experiment_v1'))
from contract import LABELS, features, inspect, matrix, sha
import joblib


def predict(payload):
    run = HERE / 'run-v1'
    manifest = json.loads((run / 'manifest.json').read_text(encoding='utf8'))
    if manifest['version'] != 'five-field-experiment-v1' or manifest['productionEnabled'] is not False:
        raise ValueError('Artifact contract')
    if sha(run / 'source.json') != manifest['sourceSha256'] or sha(run / 'combined.joblib') != manifest['models']['combined']:
        raise ValueError('Artifact integrity')
    source = json.loads((run / 'source.json').read_text(encoding='utf8'))
    profiles = {f"{p['recordedFacts']['programmeId']}:{p['recordedFacts']['offeringId']}": p for p in source['profiles']}
    items = payload['items']
    if set(payload) != {'items'} or not 1 <= len(items) <= 13 or len({i['key'] for i in items}) != len(items):
        raise ValueError('Batch contract')
    rows = []
    for item in items:
        if set(item) != {'key', 'fingerprint', 'grades'}:
            raise ValueError('Input contract')
        profile = profiles[item['key']]
        if item['fingerprint'] != profile['recordedFacts']['catalogueSnapshotHash']:
            raise ValueError('Course evidence changed')
        _, missing, means = inspect(item['grades'], profile, source['gradePoints'])
        if missing or any(v is None for v in means.values()):
            raise ValueError('Insufficient evidence')
        rows.append({'features': features(item['grades'], profile, source['gradePoints'])})
    model = joblib.load(run / 'combined.joblib')  # Fixed repository artifact, never user-uploaded pickle.
    if model.n_features_in_ != 17 or set(model.classes_) != set(LABELS):
        raise ValueError('Model feature contract')
    predictions = model.predict(matrix(rows))  # Actual fitted sklearn prediction; no simulation policy.
    return {'version': 'five-field-web-v1', 'invoked': True, 'modelSha256': manifest['models']['combined'],
            'predictions': [{'key': item['key'], 'status': 'PREDICTED', 'label': str(label),
                             'priority': LABELS.index(str(label))} for item, label in zip(items, predictions)]}


if __name__ == '__main__':
    try:
        raw = sys.stdin.buffer.read(65537)
        if len(raw) > 65536:
            raise ValueError('Input limit')
        print(json.dumps(predict(json.loads(raw))))
    except Exception:
        sys.exit(1)  # Do not leak grades, paths or raw model errors.
