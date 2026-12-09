"""Offline ablation checks; existing data, scripts and artifacts remain unchanged."""
import copy
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from evaluate_ablation import (ORIGINAL, SETS, pipeline, preserved_files, resolve_split,
                               run_study, save_study, text_report)
from prototype_data import FIELDS, ROOT, load_verified_simulation


class AblationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.before = preserved_files()
        cls.study = run_study(repeats=3)
        cls.rows, _ = load_verified_simulation()

    @classmethod
    def tearDownClass(cls):
        if preserved_files() != cls.before:
            raise AssertionError('An original protected file changed.')

    def test_original_model_reproduced_and_inputs_preserved(self):
        self.assertTrue(self.study['original_combined_reproduced'])
        self.assertEqual(self.study['protected_files_sha256_before'], self.study['protected_files_sha256_after'])
        original = json.loads((ORIGINAL / 'evaluation.json').read_text())
        for mode in ['fixed_original_parameters', 'train_cv_tuned']:
            combined = self.study['experiments']['C_combined'][mode]
            self.assertEqual(combined['holdout']['confusion_matrix'], original['confusion_matrix'])

    def test_identical_disjoint_partition_and_training_only_cv(self):
        protocol = self.study['protocol']
        train, test = set(protocol['split_ids']['train']), set(protocol['split_ids']['test'])
        self.assertFalse(train & test)
        self.assertEqual((len(train), len(test)), (80, 20))
        validation = []
        for fold in protocol['cv_fold_ids']:
            fit, valid = set(fold['train']), set(fold['validation'])
            self.assertFalse(fit & valid)
            self.assertEqual(fit | valid, train)
            self.assertFalse((fit | valid) & test)
            validation.extend(fold['validation'])
        self.assertEqual(len(validation), len(set(validation)))
        self.assertEqual(set(validation), train)

    def test_only_selected_features_and_equal_search_budget(self):
        for key, variants in self.study['experiments'].items():
            for values in variants.values():
                self.assertEqual(values['features'], SETS[key])
                self.assertEqual(set(values['mdi_feature_importance']), set(SETS[key]))
                self.assertAlmostEqual(sum(values['mdi_feature_importance'].values()), 1)
            self.assertEqual(len(variants['train_cv_tuned']['cv_trials']), 36)

    def test_confusion_matrices_reconcile_to_predictions(self):
        lookup = {row['profile_id']: row['target_field'] for row in self.rows}
        truth = [lookup[key] for key in self.study['protocol']['split_ids']['test']]
        for variants in self.study['experiments'].values():
            for values in variants.values():
                matrix = np.zeros((5, 5), dtype=int)
                for expected, actual in zip(truth, values['holdout_predictions']):
                    matrix[FIELDS.index(expected), FIELDS.index(actual)] += 1
                np.testing.assert_array_equal(matrix, values['holdout']['confusion_matrix'])
                self.assertEqual(matrix.sum(), 20)
                self.assertAlmostEqual(matrix.trace() / 20, values['holdout']['accuracy'])

    def test_counterfactual_and_eligibility_claims(self):
        audit = self.study['label_audit']
        self.assertEqual(audit['grade_counterfactual_checks'], 1000)
        self.assertEqual(audit['changed_targets'], 0)
        self.assertEqual(audit['teacher_rule_agreement'], 1)
        self.assertFalse(self.study['live_activation'])
        report = text_report(self.study)
        self.assertIn('NOT a new independent confirmation set', report)
        self.assertIn('not evidence that academics are unimportant', report)

    def test_pipeline_imputes_from_training_only(self):
        model = pipeline()
        X = np.array([[1, 3], [3, 4], [np.nan, 5], [5, 6]])
        model.fit(X, ['Computing', 'ICT', 'Business', 'Accounting'])
        initial = model['impute'].statistics_.copy()
        self.assertEqual(initial[0], 3)
        model.predict(np.array([[1000, 8], [np.nan, 9]]))
        np.testing.assert_array_equal(initial, model['impute'].statistics_)
        self.assertEqual(model['impute'].transform([[np.nan, 9]])[0, 0], 3)

    def test_invalid_split_rejected(self):
        reference = {'split_ids': copy.deepcopy(self.study['protocol']['split_ids'])}
        reference['split_ids']['test'][0] = reference['split_ids']['train'][0]
        with self.assertRaises(ValueError):
            resolve_split(self.rows, reference)

    def test_existing_output_directory_protected(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as folder:
            with self.assertRaises(ValueError):
                save_study(Path(folder))
        with self.assertRaises(ValueError):
            save_study(ROOT.parent / 'not-allowed')


if __name__ == '__main__':
    unittest.main(verbosity=2)
