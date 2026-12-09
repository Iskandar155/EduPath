"""Read-only audit of the fixed policy's actual source-data dependence."""
import json
from statistics import mean
from experiment_data import FIELDS, INTERESTS, load_source, prepare, counts, WARNING


def audit():
    records = prepare(load_source())
    assigned = [r for r in records if r['target_field']]
    def top(r):
        maximum = max(int(r[i]) for i in INTERESTS)
        return [f for f in FIELDS if int(r['interest_' + f.lower()]) == maximum]
    return {'warning': WARNING, 'assigned_count': len(assigned),
            'assigned_not_among_highest_interests': sum(r['target_field'] not in top(r) for r in assigned),
            'assigned_with_tied_highest_interests': sum(len(top(r)) > 1 for r in assigned),
            'ambiguous_with_unique_highest_interest': sum(r['status'] == 'ambiguous' and len(top(r)) == 1 for r in records),
            'mean_academic_score_spread': mean(max(v['academic'] for v in r['scores'].values()) - min(v['academic'] for v in r['scores'].values()) for r in records),
            'mean_rescaled_interest_spread': mean(max(v['interest'] for v in r['scores'].values()) - min(v['interest'] for v in r['scores'].values()) for r in records),
            'labelled_class_counts': counts([r['target_field'] for r in assigned])}


if __name__ == '__main__':
    print(json.dumps(audit(), indent=2, allow_nan=False))
