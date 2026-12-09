"""Offline synthetic prototype data contract. Never imports EduPath or connects to MySQL."""
import csv
import hashlib
import io
import json
from collections import Counter
from pathlib import Path

import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'dataset/EduPath_100_Profiles_Unlabelled.csv'
SIMULATED = ROOT / 'dataset/EduPath_100_Profiles_Simulated_Targets.csv'
GRADES = {'A+': 10, 'A': 9, 'A-': 8, 'B+': 7, 'B': 6, 'C+': 5.5,
          'C': 5, 'D': 3, 'E': 1, 'F': 0}
ACADEMIC = ['mathematics', 'science', 'english', 'bahasa_melayu', 'history']
FIELDS = ['Computing', 'ICT', 'Business', 'Accounting', 'Engineering']
INTERESTS = ['interest_' + field.lower() for field in FIELDS]
FEATURES = ACADEMIC + INTERESTS
PROVENANCE = 'SIMULATED_NOT_EXPERT_VALIDATED'
RULE = 'highest-interest-sha256-tie-v1'
WARNING = ('Synthetic profiles and simulated targets only. Metrics measure agreement '
           'with a proxy labelling rule, not real educational suitability, admission '
           'probability, expert validation or performance on real students. Not for live use.')
EXTRA_COLUMNS = ['label_source', 'simulation_rule', 'simulated_tied_fields']


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def read_csv(path):
    with Path(path).open(encoding='utf-8-sig', newline='') as handle:
        reader = csv.DictReader(handle)
        columns = reader.fieldnames
        if not columns or len(columns) != len(set(columns)):
            raise ValueError('Missing or duplicate CSV column names.')
        rows = list(reader)
    if not rows or any(None in row or None in row.values() for row in rows):
        raise ValueError('Empty CSV or malformed row width.')
    return columns, rows


def feature_values(row):
    """Fixed grade encoding mirrors shared/academics.js. Blank != grade F/zero."""
    result = []
    for column in FEATURES:
        if column not in row:
            raise ValueError(f'Missing column: {column}. Use an empty value for missing data.')
        value = row[column]
        value = '' if value is None else str(value).strip()
        if not value:
            result.append(float('nan'))
        elif column in ACADEMIC:
            if value not in GRADES:
                raise ValueError(f'Invalid grade in {column}: {value!r}')
            result.append(GRADES[value])
        else:
            try:
                number = float(value)
            except ValueError as exc:
                raise ValueError(f'Invalid interest score in {column}: {value!r}') from exc
            if not np.isfinite(number) or not number.is_integer() or not 3 <= number <= 15:
                raise ValueError(f'{column} must be an integer total from 3 to 15.')
            result.append(number)
    if all(np.isnan(value) for value in result):
        raise ValueError('A profile must contain at least one observed feature.')
    return result


class ProfileEncoder(TransformerMixin, BaseEstimator):
    """Persisted, deterministic encoding shared by training and offline prediction."""
    def fit(self, X, y=None):
        self.transform(X)
        self.n_features_in_ = len(FEATURES)
        return self

    def transform(self, X):
        return np.asarray([feature_values(row) for row in X], dtype=float)

    def get_feature_names_out(self, input_features=None):
        return np.asarray(FEATURES, dtype=object)


def validate_rows(columns, rows, unlabelled=False):
    required = FEATURES + ['profile_id', 'target_field', 'data_origin']
    if missing := sorted(set(required) - set(columns)):
        raise ValueError(f'Missing required columns: {missing}')
    ids, fingerprints = set(), set()
    for row in rows:
        identifier = row['profile_id'].strip()
        if not identifier or identifier in ids:
            raise ValueError('Empty or duplicate profile_id. Resolve before splitting.')
        ids.add(identifier)
        if row['data_origin'] != 'SYNTHETIC_DEMO_NOT_REAL':
            raise ValueError('This prototype accepts only explicitly synthetic profiles.')
        values = feature_values(row)
        fingerprint = tuple(None if np.isnan(value) else value for value in values)
        if fingerprint in fingerprints:
            raise ValueError('Duplicate feature profile: refusing potential train/test leakage.')
        fingerprints.add(fingerprint)
        if unlabelled and row['target_field'].strip():
            raise ValueError('Source already contains targets; refusing to replace labels.')
    return {'rows': len(rows), 'unique_profile_ids': len(ids),
            'duplicate_feature_profiles': 0,
            'missing_features': {f: sum(not row[f].strip() for row in rows) for f in FEATURES},
            'data_origin': 'SYNTHETIC_DEMO_NOT_REAL'}


def simulated_target(row):
    """Explicit proxy, NOT expert labels or an academic recommendation rule.

    Highest raw interest wins. For ties, SHA256 of the five canonical interest
    totals selects one tied field. IDs, grades and row order do not affect ties.
    All tied fields are retained in the copy. No forced class balancing.
    """
    scores = feature_values(row)[len(ACADEMIC):]
    if any(np.isnan(score) for score in scores):
        raise ValueError('Simulation needs all five interest totals; no invented scores.')
    ties = [field for field, score in zip(FIELDS, scores) if score == max(scores)]
    key = ','.join(str(int(score)) for score in scores)
    index = int(hashlib.sha256(key.encode('ascii')).hexdigest(), 16) % len(ties)
    return ties[index], ties


def simulated_rows(rows):
    labelled = []
    for row in rows:
        target, ties = simulated_target(row)
        labelled.append({**row, 'target_field': target, 'label_source': PROVENANCE,
                         'simulation_rule': RULE, 'simulated_tied_fields': '|'.join(ties)})
    return labelled


def csv_bytes(columns, rows):
    handle = io.StringIO(newline='')
    writer = csv.DictWriter(handle, fieldnames=columns, lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
    return handle.getvalue().encode('utf-8')


def write_new_or_identical(path, content):
    """Idempotent, but never overwrite a different existing file."""
    path = Path(path)
    if path.exists():
        if path.read_bytes() != content:
            raise FileExistsError(f'Refusing to overwrite different existing file: {path}')
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('xb') as handle:
        handle.write(content)


def json_bytes(value):
    return (json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + '\n').encode('utf-8')


def distribution(targets):
    counts = Counter(targets)
    return {field: counts.get(field, 0) for field in FIELDS}


def load_verified_simulation(source=SOURCE, labelled=SIMULATED):
    columns, original = read_csv(source)
    audit = validate_rows(columns, original, unlabelled=True)
    copied_columns, copied = read_csv(labelled)
    if copied_columns != columns + EXTRA_COLUMNS or copied != simulated_rows(original):
        raise ValueError('Simulated copy does not match source and documented labelling rule.')
    return copied, audit
