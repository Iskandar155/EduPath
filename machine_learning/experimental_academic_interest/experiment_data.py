"""Isolated provisional labels. Never imports human collection workflow or app."""
from collections import Counter
import csv
import hashlib
import json
import os
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ML = HERE.parent
sys.path.insert(0, str(ML))
from prototype_data import ACADEMIC, FEATURES, FIELDS, GRADES, INTERESTS, feature_values, read_csv, validate_rows

SOURCE = ML / 'dataset/EduPath_100_Profiles_Unlabelled.csv'
SOURCE_HASH = '579e64d86515b30d91596fd56ee17f7b5e0c862aa5963e7b3ebe447d7277cda5'
POLICY_PATH = HERE / 'policy-v1.json'
POLICY = json.loads(POLICY_PATH.read_text(encoding='utf-8'))
PROVENANCE = POLICY['provenance']
WARNING = ('Provisional synthetic-label agreement only. NOT expert-reviewed, real educational '
           'suitability, admission probability or actual student outcomes. No live activation.')


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def write_json(path, value):
    content = json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + '\n'
    with Path(path).open('x', encoding='utf-8') as handle:
        handle.write(content)


def write_csv(path, columns, rows):
    with Path(path).open('x', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def load_source():
    if sha(SOURCE) != SOURCE_HASH:
        raise ValueError('Pinned synthetic source changed; inspect and version separately, never silently relabel real/new data.')
    columns, rows = read_csv(SOURCE)
    validate_rows(columns, rows, unlabelled=True)
    if len(rows) != 100 or any(r['reviewer_id'] or r['review_status'] != 'UNLABELLED' for r in rows):
        raise ValueError('Expected the original 100 unlabelled synthetic profiles only.')
    return rows


def label(row):
    values = feature_values(row)  # Reuse original fixed encoding/validation, no fitting.
    missing = [f for f, value in zip(FEATURES, values) if value != value]
    if missing:
        return {'status': 'incomplete', 'target_field': None, 'candidates': [], 'scores': {},
                'margin': None, 'rationale': 'Missing evidence; no provisional label: ' + ', '.join(missing),
                'label_source': PROVENANCE}
    scores = {}
    for field in FIELDS:
        weights = POLICY['academic_subject_weights'][field]
        contributions = {s: {'grade': row[s], 'weight': w, 'contribution': w * GRADES[row[s]] / 10}
                         for s, w in weights.items()}
        academic = sum(x['contribution'] for x in contributions.values())
        raw = int(float(row['interest_' + field.lower()]))
        interest = (raw - 3) / 12
        scores[field] = {'academic': academic, 'raw_interest': raw, 'interest': interest,
                         'combined': POLICY['academic_weight'] * academic + POLICY['interest_weight'] * interest,
                         'academic_contributions': contributions}
    order = sorted(FIELDS, key=lambda f: -scores[f]['combined'])
    maximum = scores[order[0]]['combined']
    margin = maximum - scores[order[1]]['combined']
    candidates = [f for f in FIELDS if maximum - scores[f]['combined'] <= POLICY['ambiguity_margin_inclusive'] + 1e-12]
    target = candidates[0] if len(candidates) == 1 else None
    details = '; '.join(f"{f}: academic={scores[f]['academic']:.4f}, interest={scores[f]['raw_interest']}/15 "
                        f"(rescaled={scores[f]['interest']:.4f}), combined={scores[f]['combined']:.4f}" for f in FIELDS)
    return {'status': 'provisional' if target else 'ambiguous', 'target_field': target,
            'candidates': candidates, 'scores': scores, 'margin': margin,
            'rationale': details + f'; top-two gap={margin:.4f}. ' +
                         ('Provisional rule target: ' + target if target else 'No single target; retain candidate set.'),
            'label_source': PROVENANCE}


def prepare(rows):
    records = []
    for row in rows:
        decision = label(row)
        records.append({'profile_id': row['profile_id'], **{f: row[f] for f in FEATURES},
                        **decision, 'policy_version': POLICY['version'], 'data_origin': 'SYNTHETIC_DEMO_NOT_REAL',
                        'reviewer_id': None, 'human_review': False, 'expert_approval': None})
    return records


def protected_files():
    """Hash existing ML and production sources, including human-workflow gates."""
    result = {}
    repo = ML.parent
    for directory in [ML, repo / 'src', repo / 'server', repo / 'shared', repo / 'prisma']:
        for base, dirs, files in os.walk(directory):
            dirs[:] = [d for d in dirs if d not in ['.venv', '__pycache__', 'node_modules', HERE.name]]
            for name in files:
                path = Path(base) / name
                result[str(path.relative_to(repo)).replace('\\', '/')] = sha(path)
    for name in ['package.json', 'package-lock.json', 'vite.config.js']:
        result[name] = sha(repo / name)
    return result


def counts(values):
    c = Counter(values)
    return {f: c.get(f, 0) for f in FIELDS}


def save_dataset(output, records):
    columns = ['profile_id'] + FEATURES + ['target_field', 'label_status', 'candidate_fields', 'label_source', 'policy_version', 'data_origin']
    rows = [{**{k: r[k] for k in ['profile_id'] + FEATURES}, 'target_field': r['target_field'] or '',
             'label_status': r['status'], 'candidate_fields': '|'.join(r['candidates']),
             **{k: r[k] for k in ['label_source', 'policy_version', 'data_origin']}} for r in records]
    write_csv(output / 'experimental_all_100.csv', columns, rows)
    write_csv(output / 'experimental_labelled.csv', columns, [r for r in rows if r['target_field']])
    write_csv(output / 'ambiguous_or_incomplete.csv', columns, [r for r in rows if not r['target_field']])
    write_json(output / 'label_rationales.json', records)
