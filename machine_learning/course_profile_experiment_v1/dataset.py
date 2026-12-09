"""Explicit synthetic policy labels; never writes to a researcher review worksheet."""
import hashlib
import json
import random
from pathlib import Path
from contract import SUBJECTS, features, inspect

POLICY = json.loads(Path(__file__).with_name('policy.json').read_text(encoding='utf8'))
SEED = 4309

def group_key(grades):
    return 'ACADEMIC-' + hashlib.sha256(json.dumps(grades, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

def simulate(grades, profile, points):
    _, missing, means = inspect(grades, profile, points)
    evidence = {'relevantMissing': missing, **means}
    if missing or any(v is None for v in means.values()):
        return None, 'DEFERRED', evidence
    c, s = means['central_mean'], means['supporting_mean']
    if c >= POLICY['strongCentralMeanMinimum'] and s >= POLICY['strongSupportingMeanMinimum']:
        label = 'STRONG_FOUNDATION'
    elif c < POLICY['priorityCentralMeanBelow'] or s < POLICY['prioritySupportingMeanBelow']:
        label = 'PREPARATION_PRIORITY'
    else:
        label = 'DEVELOPING_FOUNDATION'
    return label, 'SYNTHETIC_LABEL', evidence

def demo_grades():
    rows = [
        ('math-strong-languages-moderate', ['A', 'B', 'C', 'C', 'B']),
        ('languages-strong-math-moderate', ['C', 'B', 'A', 'A', 'B']),
        ('balanced-strong', ['A', 'A', 'A', 'A', 'A']),
        ('balanced-developing', ['B', 'B', 'B', 'B', 'B']),
        ('balanced-needs-preparation', ['E', 'E', 'E', 'E', 'E']),
        ('math-low-language-moderate', ['D', 'B', 'C', 'C', 'B']),
        ('missing-math', [None, 'B', 'A', 'A', 'B']),
        ('missing-non-emphasised-science', ['A', None, 'C', 'C', 'B']),
    ]
    return [(name, dict(zip(SUBJECTS, values))) for name, values in rows]

def generate(source, count=1200):
    rng = random.Random(SEED)
    reserved = {group_key(g) for _, g in demo_grades()}
    # Reserve all displayed single-subject counterfactuals before any split or training.
    for _, grades in demo_grades()[:6]:
        for s in SUBJECTS:
            for grade in source['grades']:
                reserved.add(group_key({**grades, s: grade}))
    students, used = [], set()
    while len(students) < count:
        latent = rng.randrange(len(source['grades']))
        grades = {s: (rng.choice(source['grades']) if len(students) % 2 == 0 else source['grades'][max(0, min(9, latent+rng.randint(-2, 2)))]) for s in SUBJECTS}
        grades = {s: None if rng.random() < .05 else grade for s, grade in grades.items()}
        group = group_key(grades)
        if group in used or group in reserved:
            continue
        used.add(group)
        students.append({'studentId': f'SIM4D3-{len(students)+1:04}', 'studentGroup': group, 'origin': 'SYNTHETIC_DEMO', 'grades': grades})
    pairs = []
    for student in students:
        for profile in source['profiles']:
            target, status, evidence = simulate(student['grades'], profile, source['gradePoints'])
            pairs.append({'pairId': student['studentId']+'__'+profile['profileId'],
                          'studentId': student['studentId'], 'studentGroup': student['studentGroup'],
                          'context': {'profileId': profile['profileId'], 'profileRevision': profile['revision'],
                                      'programmeId': profile['recordedFacts']['programmeId'], 'offeringId': profile['recordedFacts']['offeringId'],
                                      'profileContentHash': source['courseHashes'][profile['profileId']]},
                          'grades': student['grades'], 'features': features(student['grades'], profile, source['gradePoints']),
                          'targetLabel': target, 'status': status, 'labelOrigin': 'SYNTHETIC_POLICY_GENERATED',
                          'policyVersion': POLICY['version'], 'simulationEvidence': evidence,
                          'researcherRef': None, 'reviewedAt': None, 'independentlyValidated': False,
                          'requirementsUse': 'INFORMATIONAL_ONLY_NOT_USED',
                          'rationale': 'Simulation policy applied to adopted research emphasis and synthetic grades only; not an individually reviewed judgement.'})
    return {'version': 'business-synthetic-dataset-v1', 'seed': SEED, 'policy': POLICY, 'students': students, 'pairs': pairs,
            'reservedDemonstrationGroups': sorted(reserved), 'sourceBundleHash': source['sourceBundleHash']}
