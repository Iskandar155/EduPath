"""Post-fit synthetic interventions; not causal effects and never training rows."""
import numpy as np
from experiment_data import ACADEMIC, FEATURES, FIELDS, GRADES, INTERESTS, WARNING, feature_values, label


def model_predictions(models, rows, sets):
    matrix = np.asarray([feature_values(row) for row in rows], dtype=float)
    result = {}
    for key, model in models.items():
        X = matrix[:, [FEATURES.index(f) for f in sets[key]]]
        labels = model.predict(X).tolist()
        votes = model.predict_proba(X)
        result[key] = [{'prediction': prediction,
                        'tied_maximum_classes': model['tree'].classes_[np.isclose(vote, np.max(vote), rtol=0, atol=1e-12)].tolist()}
                       for prediction, vote in zip(labels, votes)]
    return result


def scenarios():
    def row(grade='B', interest=9, **changes):
        return {**dict.fromkeys(ACADEMIC, grade), **dict.fromkeys(INTERESTS, interest), **changes}
    return [
        ('strong_academics_low_interest', 'All A+ grades; Computing interest 3, other totals 9. Academic strength is not an automatic Computing choice.',
         [row('A+', interest_computing=3)]),
        ('strong_interest_weak_academics', 'Engineering interest 15 with Mathematics/Science D; no policy field exclusion.',
         [row('C', 6, mathematics='D', science='D', interest_engineering=15)]),
        ('both_sources_agree', 'Mathematics/Science A+ and Engineering 15; other interests 4.',
         [row('B', 4, mathematics='A+', science='A+', history='C', interest_engineering=15)]),
        ('similar_evidence', 'All B grades and all interests 9: exact equal policy scores. Model still emits a class; do not interpret that as resolved uncertainty.',
         [row()]),
        ('grades_change_interests_fixed', 'Same five totals 10. Change only the five grades from uniform B to Mathematics/Science A+ and languages/History D.',
         [row('B', 10), row('D', 10, mathematics='A+', science='A+')]),
        ('interests_change_grades_fixed', 'Same B grades. Move the leading interest from Computing to Engineering, keeping all other totals 3.',
         [row('B', 3, interest_computing=15), row('B', 3, interest_engineering=15)])
    ]


def run_counterfactuals(models, sets, source):
    examples = []
    for name, description, rows in scenarios():
        predictions = model_predictions(models, rows, sets)
        examples.append({'scenario': name, 'description': description, 'constructed_not_observed': True,
                         'cases': [{'features': r, 'policy': label(r),
                                    'models': {k: predictions[k][i] for k in models}} for i, r in enumerate(rows)]})
    original_predictions = model_predictions(models, source, sets)
    original_policies = [label(row) for row in source]
    mutations, metadata = [], []
    for index, row in enumerate(source):
        for feature in FEATURES:
            possible = list(GRADES) if feature in ACADEMIC else list(range(3, 16))
            original = row[feature] if feature in ACADEMIC else int(row[feature])
            for value in possible:
                if value == original:
                    continue
                mutations.append({**row, feature: value})
                metadata.append((index, feature, original, value))
    changed_predictions = model_predictions(models, mutations, sets)
    detail = []
    summaries = {name: {'interventions': 0, 'policy_candidate_set_changes': 0,
                        'single_target_to_different_single_target': 0,
                        'prediction_changes': {k: 0 for k in models}} for name in ['academic', 'interest'] + FEATURES}
    for j, (index, feature, before, after) in enumerate(metadata):
        old_policy, new_policy = original_policies[index], label(mutations[j])
        group = 'academic' if feature in ACADEMIC else 'interest'
        item = {'profile_id': source[index]['profile_id'], 'changed_feature': feature, 'before': before, 'after': after,
                'old_policy_candidates': '|'.join(old_policy['candidates']), 'new_policy_candidates': '|'.join(new_policy['candidates']),
                'old_policy_target': old_policy['target_field'] or '', 'new_policy_target': new_policy['target_field'] or ''}
        for name in [group, feature]:
            s = summaries[name]
            s['interventions'] += 1
            s['policy_candidate_set_changes'] += int(old_policy['candidates'] != new_policy['candidates'])
            s['single_target_to_different_single_target'] += int(bool(old_policy['target_field'] and new_policy['target_field'] and old_policy['target_field'] != new_policy['target_field']))
        for key in models:
            old = original_predictions[key][index]['prediction']
            new = changed_predictions[key][j]['prediction']
            item[key + '_before'] = old
            item[key + '_after'] = new
            for name in [group, feature]:
                summaries[name]['prediction_changes'][key] += int(old != new)
        detail.append(item)
    return {'warning': WARNING,
            'method': 'All 100 original synthetic profiles; change ONE observed feature at a time to EVERY other allowed value. Post-fit diagnostics only; no retuning.',
            'limitations': ['Interventions may be implausible profiles and outside observed joint support.',
                            'A change in model output is sensitivity, not correctness or causal educational effect.',
                            'No response to a particular intervention is reported honestly, never repaired by forcing splits.',
                            'Tree hard predictions can mask changes in leaf composition; class ties are exposed in named scenarios.',
                            'No intervention is added to training/CV/holdout data.'],
            'prediction_ties': 'sklearn predict chooses first maximum class; tied_maximum_classes exposes ties, not resolved guidance.',
            'summaries': summaries, 'examples': examples}, detail


def text_report(report):
    lines = ['COUNTERFACTUAL REPORT — PROVISIONAL SYNTHETIC EXPERIMENT', report['warning'], '', report['method'], '']
    for group in ['academic', 'interest']:
        s = report['summaries'][group]
        lines.append(f"{group}: {s['interventions']} single-feature interventions; policy candidate set changed {s['policy_candidate_set_changes']} times.")
        for model, changes in s['prediction_changes'].items():
            lines.append(f'  {model}: {changes}/{s["interventions"]} hard predictions changed ({changes / s["interventions"]:.1%}).')
    lines.extend(['', 'Named examples (predefined, not selected for successful changes):'])
    for example in report['examples']:
        lines.extend(['', example['scenario'], example['description']])
        for i, case in enumerate(example['cases'], 1):
            lines.append(f"  Case {i}: " + str(case['features']))
            lines.append('  Policy target: ' + str(case['policy']['target_field']) + '; candidates: ' + ', '.join(case['policy']['candidates']))
            for key, value in case['models'].items():
                lines.append(f"  {key}: {value['prediction']}; maximum-class ties: {value['tied_maximum_classes']}")
    lines.extend(['', 'Limitations:', *report['limitations'], report['prediction_ties']])
    return '\n'.join(lines) + '\n'
