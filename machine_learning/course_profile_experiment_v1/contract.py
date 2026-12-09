"""Research features and inference only. Simulation target generation lives elsewhere."""
import hashlib
import json
import math
from pathlib import Path

SUBJECTS = ['MATH', 'SCI', 'BI', 'BM', 'HIST']
LABELS = ['PREPARATION_PRIORITY', 'DEVELOPING_FOUNDATION', 'STRONG_FOUNDATION']
EMPHASIS = {'NOT_EMPHASISED': 0, 'SUPPORTING': 1, 'CENTRAL': 2}
FEATURES = ([f'grade_{s}' for s in SUBJECTS] + [f'emphasis_{s}' for s in SUBJECTS]
            + [f'missing_{s}' for s in SUBJECTS] + ['central_mean', 'supporting_mean'])
WARNING = 'Agreement with synthetic simulation labels, NOT real educational suitability, admission eligibility or success probability.'

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def load_source(folder):
    folder = Path(folder)
    manifest = json.loads((folder/'manifest.json').read_text(encoding='utf8'))
    if sha(folder/'source.json') != manifest['sourceSha256']:
        raise ValueError('Frozen source hash mismatch')
    source = json.loads((folder/'source.json').read_text(encoding='utf8'))
    if source['subjects'] != SUBJECTS or any(p['review']['status'] != 'ADOPTED_RESEARCH_PROVISIONAL' for p in source['profiles']):
        raise ValueError('Unadopted or incompatible source')
    return source

def inspect(grades, profile, points):
    if set(grades) != set(SUBJECTS):
        raise ValueError('Exactly five explicit grades/nulls required')
    if any(g is not None and g not in points for g in grades.values()):
        raise ValueError('Invalid grade, missing must be null')
    levels = {s: profile['academicProfile'][s]['emphasis'] for s in SUBJECTS}
    if any(v not in EMPHASIS for v in levels.values()):
        raise ValueError('Unknown course emphasis')
    relevant_missing = [s for s in SUBJECTS if grades[s] is None and levels[s] != 'NOT_EMPHASISED']
    means = {}
    for name, value in [('central_mean', 'CENTRAL'), ('supporting_mean', 'SUPPORTING')]:
        subjects = [s for s in SUBJECTS if levels[s] == value]
        means[name] = (sum(points[grades[s]] for s in subjects)/len(subjects)
                       if subjects and all(grades[s] is not None for s in subjects) else None)
    return levels, relevant_missing, means

def features(grades, profile, points):
    levels, missing, means = inspect(grades, profile, points)
    values = ([points[g] if g is not None else None for g in (grades[s] for s in SUBJECTS)]
              + [EMPHASIS[levels[s]] for s in SUBJECTS]
              + [int(grades[s] is None) for s in SUBJECTS]
              + [means['central_mean'], means['supporting_mean']])
    return values

def matrix(rows):
    # JSON retains null. Only a transient numeric matrix represents it as NaN.
    return [[float('nan') if v is None else v for v in r['features']] for r in rows]

def predict_courses(model, source, grades):
    """NO policy thresholds/calls here. Only missing-evidence guard then trained predict."""
    options = []
    for profile in source['profiles']:
        _, missing, means = inspect(grades, profile, source['gradePoints'])
        context = {k: profile['recordedFacts'][k] for k in ['programmeId', 'offeringId', 'officialCode', 'name', 'field']}
        result = {**context, 'missingRelevantGrades': missing, 'label': None, 'rank': None, 'modelLeafFractions': None}
        if missing or any(v is None for v in means.values()):
            result['status'] = 'DEFERRED_INSUFFICIENT_EVIDENCE'
        else:
            X = matrix([{'features': features(grades, profile, source['gradePoints'])}])
            result.update(status='MODEL_PREDICTION', label=str(model.predict(X)[0]),
                          modelLeafFractions=dict(zip(model.classes_.tolist(), model.predict_proba(X)[0].tolist())))
        options.append(result)
    present = sorted({LABELS.index(o['label']) for o in options if o['label']}, reverse=True)
    for o in options:
        if o['label']:
            o['rank'] = present.index(LABELS.index(o['label'])) + 1
    # Stable input order within a tie, explicitly NOT an academic tie-break score.
    options.sort(key=lambda o: o['rank'] if o['rank'] is not None else math.inf)
    return {'warning': WARNING, 'grades': grades, 'courses': options,
            'tieGroups': [[o['programmeId'] for o in options if o['rank'] == r] for r in range(1, len(present)+1)],
            'rankingMethod': 'Dense rank of trained predicted classes. Equal classes tied; profile input order within ties is display-only.',
            'leafFractionsMeaning': 'Uncalibrated synthetic training-leaf class fractions, not admission or success probabilities.'}
