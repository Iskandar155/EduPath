"""Offline prediction demonstration. Never load an untrusted joblib/pickle file."""
import argparse
from pathlib import Path

import joblib

from prototype_data import FEATURES, WARNING, json_bytes, read_csv, validate_rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', required=True, type=Path)
    parser.add_argument('--csv', required=True, type=Path)
    parser.add_argument('--trust-local-model', action='store_true',
                        help='Confirm this is your locally generated model; loading pickle can execute code.')
    args = parser.parse_args()
    if not args.trust_local_model:
        parser.error('Only load your own generated artifact. Pass --trust-local-model to confirm.')
    columns, rows = read_csv(args.csv)
    validate_rows(columns, rows)
    bundle = joblib.load(args.model)
    if bundle.get('prototype_only') is not True or bundle.get('features') != FEATURES:
        raise ValueError('Not a compatible isolated prototype artifact.')
    predictions = bundle['pipeline'].predict(rows)
    print(json_bytes({'warning': WARNING, 'live_activation': False,
                      'predictions': [{'profile_id': row['profile_id'], 'simulated_prediction': str(value)}
                                      for row, value in zip(rows, predictions)]}).decode('utf-8'))
