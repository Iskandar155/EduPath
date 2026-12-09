"""Create a separate simulated-target copy; never modify the unlabelled source."""
import argparse
from pathlib import Path

from prototype_data import (SOURCE, SIMULATED, EXTRA_COLUMNS, RULE, WARNING,
                            csv_bytes, distribution, json_bytes, read_csv, sha256,
                            simulated_rows, validate_rows, write_new_or_identical)


def prepare(source=SOURCE, output=SIMULATED):
    source, output = Path(source), Path(output)
    if source.resolve() == output.resolve():
        raise ValueError('The source and output must be separate files.')
    before = sha256(source)
    columns, rows = read_csv(source)
    audit = validate_rows(columns, rows, unlabelled=True)
    if set(columns) & set(EXTRA_COLUMNS):
        raise ValueError('Source already has simulation metadata.')
    copied = simulated_rows(rows)
    data = csv_bytes(columns + EXTRA_COLUMNS, copied)
    report = {'warning': WARNING, 'source_file': source.name, 'source_sha256': before,
              'source_audit': audit, 'labelling_rule': RULE,
              'method': 'Maximum of the five raw interest totals. Deterministic SHA256 tie choice.',
              'academic_labels_validated': False, 'expert_validated': False,
              'review_metadata': 'Original reviewer fields retained unchanged; not human reviewed.',
              'class_distribution': distribution([row['target_field'] for row in copied]),
              'tied_rows': sum('|' in row['simulated_tied_fields'] for row in copied)}
    # Check both outputs before writing either, protecting any existing user work.
    outputs = [(output, data), (output.with_suffix('.metadata.json'), json_bytes(report))]
    for path, content in outputs:
        if path.exists() and path.read_bytes() != content:
            raise FileExistsError(f'Refusing to overwrite: {path}')
    for path, content in outputs:
        write_new_or_identical(path, content)
    if sha256(source) != before:
        raise RuntimeError('Source changed during preparation.')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=SOURCE)
    parser.add_argument('--output', type=Path, default=SIMULATED)
    args = parser.parse_args()
    print(json_bytes(prepare(args.source, args.output)).decode('utf-8'))
