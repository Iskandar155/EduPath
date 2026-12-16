"""Tests for the isolated provisional run. No human labels/approvals or live calls."""
import csv
import json
import os
from pathlib import Path
import shutil
import tempfile
import unittest

import joblib
import numpy as np
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

from experiment_data import (HERE, ML, POLICY, POLICY_PATH, SOURCE, SOURCE_HASH, PROVENANCE,
                             ACADEMIC, INTERESTS, FEATURES, FIELDS, GRADES, feature_values,
                             label, load_source, prepare, protected_files, sha, write_json)
from run_experiment import GRID, SETS, pipeline, run
from historical_integrity import publication_hashes

ORIGINAL = HERE / 'runs/provisional-v1-2026-12-05-run02'
RUN = Path(os.environ.get('EDUPATH_EXPERIMENT_RUN', ORIGINAL)).resolve()
REPO = ML.parent
# First publication, five days AFTER the experiment. No commit exists for
# December 5. These seven paths have only the original before/after digests.
PRE_GIT_DIFFERENCES = {
    'src/App.jsx', 'src/CareerAssessment.jsx', 'src/EducationRoadmap.jsx',
    'src/HistoricalEducationRoadmap.jsx', 'server/academicResults.js',
    'server/index.js', 'server/roadmapReport.js',
}


def verify_files(root, expected):
    for relative, digest in expected.items():
        if sha(root / relative) != digest:
            raise AssertionError(f'SHA-256 mismatch: {relative}')


def verify_preservation(run, manifest):
    protected = manifest['protected_files_before']
    if protected != manifest['protected_files_after']:
        raise AssertionError('Protected inputs changed during the experiment')
    if run != ORIGINAL:
        # A new local run has no known Git revision. Keep the strict original
        # behaviour; never grant it the historical publication exceptions.
        verify_files(REPO, protected)
        return
    app = {p: h for p, h in protected.items() if not p.startswith('machine_learning/')}
    manifest_path = (ORIGINAL / 'manifest.json').relative_to(REPO).as_posix()
    archived = publication_hashes([manifest_path, *app])
    # Anchor even the pre-Git digests to the immutable published manifest.
    if sha(run / 'manifest.json') != archived[manifest_path]:
        raise AssertionError('Original manifest differs from the published run')
    differences = {p for p, h in app.items() if archived[p] != h}
    if differences != PRE_GIT_DIFFERENCES:
        raise AssertionError(f'Unexpected publication differences: {differences ^ PRE_GIT_DIFFERENCES}')
    verify_files(REPO, {p: h for p, h in protected.items() if p not in app})


def verify_current_tree(before):
    after = protected_files()
    changed = sorted(p for p in before.keys() | after.keys() if before.get(p) != after.get(p))
    if changed:
        raise AssertionError(f'Current protected files changed during tests: {changed}')


class ExperimentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.addClassCleanup(verify_current_tree, protected_files())
        complete = json.loads((RUN / 'COMPLETE.json').read_text(encoding='utf-8'))
        verify_files(RUN, {'manifest.json': complete['manifest_sha256']})
        cls.manifest = json.loads((RUN / 'manifest.json').read_text(encoding='utf-8'))
        verify_preservation(RUN, cls.manifest)
        verify_files(HERE, cls.manifest['code_sha256'])
        verify_files(RUN, cls.manifest['outputs_sha256'])
        cls.rows = load_source()
        cls.records = prepare(cls.rows)
        cls.report = json.loads((RUN / 'evaluation.json').read_text(encoding='utf-8'))
        cls.cf = json.loads((RUN / 'counterfactual_report.json').read_text(encoding='utf-8'))
        # Load only own local completed artifact with manifest-verified digest.
        cls.models = {}
        for key in SETS:
            path = RUN / (key + '.joblib')
            if sha(path) != cls.manifest['outputs_sha256'][path.name]:
                raise ValueError('Artifact hash mismatch; refusing deserialization')
            cls.models[key] = joblib.load(path)['pipeline']

    def test_source_original_models_and_production_preserved(self):
        self.assertEqual(sha(SOURCE), SOURCE_HASH)
        self.assertEqual(self.manifest['protected_files_before'], self.manifest['protected_files_after'])
        self.assertEqual(sha(SOURCE), self.manifest['source_sha256'])
        self.assertEqual(len(self.rows), 100)
        self.assertTrue(all(not r['target_field'] and not r['reviewer_id'] for r in self.rows))

    def test_all_outputs_complete_and_hash_verified(self):
        complete = json.loads((RUN / 'COMPLETE.json').read_text())
        self.assertEqual(sha(RUN / 'manifest.json'), complete['manifest_sha256'])
        self.assertEqual(sha(POLICY_PATH), self.manifest['policy_sha256'])
        for name, value in self.manifest['outputs_sha256'].items():
            self.assertEqual(sha(RUN / name), value, name)

    def test_tampered_model_copies_are_rejected_before_loading(self):
        for root, hashes in [(REPO, self.manifest['protected_files_before']),
                             (RUN, self.manifest['outputs_sha256'])]:
            model = next(p for p in hashes if p.endswith('.joblib'))
            with self.subTest(model=model), tempfile.TemporaryDirectory() as tmp:
                copy = Path(tmp) / Path(model).name
                shutil.copyfile(root / model, copy)
                expected = {copy.name: hashes[model]}
                verify_files(Path(tmp), expected)
                with copy.open('r+b') as handle:
                    first = handle.read(1)
                    handle.seek(0)
                    handle.write(bytes([first[0] ^ 1]))
                with self.assertRaisesRegex(AssertionError, 'SHA-256 mismatch'):
                    verify_files(Path(tmp), expected)
                self.assertEqual(sha(root / model), hashes[model])

    def test_policy_is_explicit_and_not_expert_validated(self):
        self.assertEqual(POLICY['grade_encoding'], GRADES)
        self.assertEqual(POLICY['academic_weight'] + POLICY['interest_weight'], 1)
        for weights in POLICY['academic_subject_weights'].values():
            self.assertAlmostEqual(sum(weights.values()), 1)
            self.assertTrue(set(weights) <= set(ACADEMIC))
        self.assertIsNone(POLICY['expert_approval'])
        self.assertIsNone(POLICY['reviewer_id'])

    def test_label_arithmetic_independently_computed(self):
        for r in self.rows:
            actual = label(r)
            scores = {f: 0.5 * sum(w * GRADES[r[s]] / 10 for s, w in POLICY['academic_subject_weights'][f].items()) +
                         0.5 * (int(r['interest_' + f.lower()]) - 3) / 12 for f in FIELDS}
            candidates = [f for f in FIELDS if max(scores.values()) - scores[f] <= 0.05 + 1e-12]
            self.assertEqual(actual['candidates'], candidates)
            self.assertEqual(actual['target_field'], candidates[0] if len(candidates) == 1 else None)

    def test_exact_ties_and_missing_evidence_stay_unlabelled(self):
        equal = {**dict.fromkeys(ACADEMIC, 'B'), **dict.fromkeys(INTERESTS, 9)}
        decision = label(equal)
        self.assertIsNone(decision['target_field'])
        self.assertEqual(decision['candidates'], FIELDS)
        missing = {**equal, 'mathematics': ''}
        self.assertEqual(label(missing)['status'], 'incomplete')
        self.assertIsNone(label(missing)['target_field'])
        # Ordering input keys cannot choose an arbitrary winner.
        tied = {**equal, 'mathematics': 'A+', 'science': 'A+'}
        self.assertEqual(label(tied), label(dict(reversed(list(tied.items())))))

    def test_weak_grades_do_not_exclude_interest_led_field(self):
        case = {**dict.fromkeys(ACADEMIC, 'F'), **dict.fromkeys(INTERESTS, 3), 'interest_engineering': 15}
        self.assertEqual(label(case)['target_field'], 'Engineering')
        self.assertEqual(set(label(case)['scores']), set(FIELDS))

    def test_actual_features_preserved_in_all_100_and_separate_ambiguities(self):
        with (RUN / 'experimental_all_100.csv').open(encoding='utf-8', newline='') as handle:
            all_rows = list(csv.DictReader(handle))
        with (RUN / 'experimental_labelled.csv').open(encoding='utf-8', newline='') as handle:
            labelled = list(csv.DictReader(handle))
        with (RUN / 'ambiguous_or_incomplete.csv').open(encoding='utf-8', newline='') as handle:
            excluded = list(csv.DictReader(handle))
        self.assertEqual(len(all_rows), 100)
        self.assertEqual(len(labelled) + len(excluded), 100)
        for original, derived in zip(self.rows, all_rows):
            self.assertEqual({f: original[f] for f in FEATURES}, {f: derived[f] for f in FEATURES})
            self.assertEqual(derived['label_source'], PROVENANCE)
            self.assertEqual(derived['data_origin'], 'SYNTHETIC_DEMO_NOT_REAL')
        self.assertTrue(all(not r['target_field'] for r in excluded))
        self.assertFalse(set(r['profile_id'] for r in labelled) & set(r['profile_id'] for r in excluded))

    def test_split_cv_exclusions_and_no_duplicate_leakage(self):
        train = set(self.report['split_ids']['train'])
        holdout = set(self.report['split_ids']['holdout'])
        labelled = {r['profile_id'] for r in self.records if r['target_field']}
        self.assertFalse(train & holdout)
        self.assertEqual(train | holdout, labelled)
        valid_occurrences = []
        for fold in self.report['cv_fold_ids']:
            fit, valid = set(fold['train']), set(fold['validation'])
            self.assertFalse(fit & valid)
            self.assertFalse((fit | valid) & holdout)
            self.assertEqual(fit | valid, train)
            valid_occurrences.extend(valid)
        self.assertEqual(set(valid_occurrences), train)
        self.assertEqual(len(valid_occurrences), len(train))
        fingerprints = [tuple(feature_values(r)) for r in self.rows]
        self.assertEqual(len(fingerprints), len(set(fingerprints)))

    def test_models_only_receive_whitelisted_features(self):
        for key, model in self.models.items():
            report = self.report['experiments'][key]
            self.assertEqual(report['features'], SETS[key])
            self.assertEqual(model.n_features_in_, len(SETS[key]))
            self.assertEqual(int(model['tree'].tree_.n_node_samples[0]), len(self.report['split_ids']['train']))
            self.assertEqual(len(report['cv_trials']), 30)
            self.assertEqual(self.report['parameter_grid'], GRID)

    def test_imputation_training_only(self):
        lookup = {r['profile_id']: r for r in self.rows}
        for key, model in self.models.items():
            X = np.asarray([feature_values(lookup[i]) for i in self.report['split_ids']['train']])[:, [FEATURES.index(f) for f in SETS[key]]]
            np.testing.assert_allclose(model['impute'].statistics_, np.median(X, axis=0))
        # Explicit missing-data unit test: held-out extreme cannot alter fitted median.
        p = pipeline()
        p.fit([[1, 3], [3, 5], [np.nan, 7], [5, 9]], ['Computing', 'Computing', 'ICT', 'ICT'])
        before = p['impute'].statistics_.copy()
        p.predict([[99999, np.nan]])
        np.testing.assert_allclose(p['impute'].statistics_, before)
        self.assertEqual(before[0], 3)

    def test_report_metrics_match_saved_predictions(self):
        for key, report in self.report['experiments'].items():
            rows = report['holdout_predictions']
            truth, predicted = [r['target'] for r in rows], [r['prediction'] for r in rows]
            self.assertEqual(report['holdout']['accuracy'], accuracy_score(truth, predicted))
            self.assertEqual(report['holdout']['confusion_matrix'], confusion_matrix(truth, predicted, labels=FIELDS).tolist())
            self.assertAlmostEqual(report['holdout']['macro_f1'], f1_score(truth, predicted, labels=FIELDS, average='macro', zero_division=0))
            self.assertAlmostEqual(sum(report['mdi_feature_importance'].values()), 1)
            self.assertAlmostEqual(report['accuracy_gap'], report['train']['accuracy'] - report['holdout']['accuracy'])

    def test_counterfactual_counts_and_negative_controls(self):
        summaries = self.cf['summaries']
        self.assertEqual(summaries['academic']['interventions'], 4500)
        self.assertEqual(summaries['interest']['interventions'], 6000)
        self.assertEqual(summaries['academic']['prediction_changes']['B_interest_only'], 0)
        self.assertEqual(summaries['interest']['prediction_changes']['A_academic_only'], 0)
        self.assertEqual(len(self.cf['examples']), 6)
        with (RUN / 'counterfactual_interventions.csv').open(encoding='utf-8', newline='') as handle:
            details = list(csv.DictReader(handle))
        self.assertEqual(len(details), 10500)
        for group, features in [('academic', ACADEMIC), ('interest', INTERESTS)]:
            rows = [r for r in details if r['changed_feature'] in features]
            for key in SETS:
                self.assertEqual(sum(r[key + '_before'] != r[key + '_after'] for r in rows), summaries[group]['prediction_changes'][key])

    def test_counterfactual_fixed_inputs_stay_fixed(self):
        by_name = {e['scenario']: e for e in self.cf['examples']}
        a, b = [c['features'] for c in by_name['grades_change_interests_fixed']['cases']]
        self.assertEqual([a[f] for f in INTERESTS], [b[f] for f in INTERESTS])
        a, b = [c['features'] for c in by_name['interests_change_grades_fixed']['cases']]
        self.assertEqual([a[f] for f in ACADEMIC], [b[f] for f in ACADEMIC])
        self.assertIsNone(by_name['similar_evidence']['cases'][0]['policy']['target_field'])

    def test_human_workflow_disabled_and_no_fake_reviews(self):
        policy = json.loads((ML / 'data_collection/local_workspace/policy.json').read_text())
        self.assertFalse(policy['real_collection_enabled'])
        self.assertFalse(policy['export_enabled'])
        # Existing user research records need not be empty: preserve them exactly.
        prefix = 'machine_learning/data_collection/local_workspace/'
        expected = {p for p in self.manifest['protected_files_before'] if p.startswith(prefix)}
        actual = {str(p.relative_to(ML.parent)).replace('\\', '/') for p in
                  (ML / 'data_collection/local_workspace').rglob('*') if p.is_file()}
        self.assertEqual(actual, expected)
        self.assertTrue(all(not r['human_review'] and r['reviewer_id'] is None and r['expert_approval'] is None for r in self.records))

    def test_output_path_and_overwrite_guards(self):
        with self.assertRaises(FileExistsError):
            run(RUN)
        with self.assertRaises(ValueError):
            run(ML / 'data_collection/local_workspace')
        with tempfile.TemporaryDirectory(prefix='edupath-json-test-') as d:
            target = Path(d) / 'bad.json'
            with self.assertRaises(TypeError):
                write_json(target, {'unsupported': object()})
            self.assertFalse(target.exists())

    def test_policy_audit_reports_actual_dependence_not_forced_balance(self):
        from audit_policy import audit
        result = audit()
        self.assertEqual(result['assigned_count'], self.report['labelled_count'])
        self.assertEqual(result['assigned_not_among_highest_interests'], 0)
        self.assertEqual(result['assigned_with_tied_highest_interests'], 1)
        self.assertEqual(result['ambiguous_with_unique_highest_interest'], 26)
        self.assertAlmostEqual(result['mean_academic_score_spread'], 0.08945)
        self.assertAlmostEqual(result['mean_rescaled_interest_spread'], 0.6233333333333333)


if __name__ == '__main__':
    unittest.main(verbosity=2)
