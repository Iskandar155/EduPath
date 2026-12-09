"""Offline tests. Temporary outputs only; no database or application imports."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import joblib
import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline

from prepare_simulated_targets import prepare
from prototype_data import (ACADEMIC, EXTRA_COLUMNS, FEATURES, FIELDS, GRADES,
                            INTERESTS, ROOT, SOURCE, SIMULATED, ProfileEncoder,
                            csv_bytes, feature_values, load_verified_simulation,
                            read_csv, sha256, simulated_target, validate_rows)
from train_prototype import fit_experiment, train


class PrototypeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original_hash = sha256(SOURCE)
        cls.rows, cls.audit = load_verified_simulation()
        cls.model, cls.report, cls.trials, cls.predictions, cls.X_test = fit_experiment(cls.rows)

    @classmethod
    def tearDownClass(cls):
        if sha256(SOURCE) != cls.original_hash:
            raise AssertionError('Original CSV changed!')

    def test_original_and_separate_copy(self):
        columns, original = read_csv(SOURCE)
        copied_columns, copied = read_csv(SIMULATED)
        self.assertEqual(copied_columns, columns + EXTRA_COLUMNS)
        self.assertEqual(len(original), 100)
        self.assertTrue(all(row['target_field'] == '' for row in original))
        for source, derived in zip(original, copied):
            for column in columns:
                if column != 'target_field':
                    self.assertEqual(source[column], derived[column])

    def test_all_five_classes_and_complete_features(self):
        self.assertEqual(set(row['target_field'] for row in self.rows), set(FIELDS))
        self.assertEqual(sum(self.audit['missing_features'].values()), 0)

    def test_grade_encoding_matches_project(self):
        for grade, expected in GRADES.items():
            row = {**self.rows[0], 'mathematics': grade}
            self.assertEqual(feature_values(row)[0], expected)
        self.assertEqual(feature_values({**self.rows[0], 'mathematics': 'F'})[0], 0)
        self.assertTrue(np.isnan(feature_values({**self.rows[0], 'mathematics': ''})[0]))

    def test_invalid_grades_and_interest_scores(self):
        for value in ['G', '85', 'a+']:
            with self.subTest(value=value), self.assertRaises(ValueError):
                feature_values({**self.rows[0], 'science': value})
        for value in ['2', '16', 'NaN', 'inf', '3.5', 'bad']:
            with self.subTest(value=value), self.assertRaises(ValueError):
                feature_values({**self.rows[0], 'interest_ict': value})

    def test_missing_column_rejected(self):
        row = dict(self.rows[0])
        del row['science']
        with self.assertRaises(ValueError):
            feature_values(row)

    def test_all_missing_profile_rejected(self):
        with self.assertRaises(ValueError):
            feature_values(dict.fromkeys(FEATURES, ''))

    def test_missing_interest_not_invented_for_label(self):
        with self.assertRaises(ValueError):
            simulated_target({**self.rows[0], 'interest_ict': ''})

    def test_max_interest_and_reproducible_ties(self):
        row = {**self.rows[0], **dict.fromkeys(INTERESTS, '3'), 'interest_accounting': '15'}
        self.assertEqual(simulated_target(row), ('Accounting', ['Accounting']))
        tied = {**row, **dict.fromkeys(INTERESTS, '15')}
        target, candidates = simulated_target(tied)
        self.assertEqual(candidates, FIELDS)
        self.assertIn(target, candidates)
        changed = {**tied, 'profile_id': 'DIFFERENT', **dict.fromkeys(ACADEMIC, 'F')}
        self.assertEqual(simulated_target(tied), simulated_target(changed))

    def test_ids_and_duplicate_profiles_rejected(self):
        columns, rows = read_csv(SOURCE)
        for duplicate in [dict(rows[0]), {**rows[0], 'profile_id': 'ANOTHER'}]:
            with self.subTest(duplicate=duplicate['profile_id']), self.assertRaises(ValueError):
                validate_rows(columns, rows + [duplicate], unlabelled=True)

    def test_existing_targets_and_real_data_rejected(self):
        columns, rows = read_csv(SOURCE)
        for changes in [{'target_field': 'Computing'}, {'data_origin': 'REAL'}]:
            modified = copy.deepcopy(rows)
            modified[0].update(changes)
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                validate_rows(columns, modified, unlabelled=True)

    def test_preparation_idempotent_and_source_protected(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as folder:
            path = Path(folder) / 'simulated.csv'
            prepare(output=path)
            initial_hash = sha256(path)
            prepare(output=path)
            self.assertEqual(sha256(path), initial_hash)
            path.write_text('existing user work', encoding='utf-8')
            with self.assertRaises(FileExistsError):
                prepare(output=path)
            self.assertEqual(path.read_text(), 'existing user work')
        with self.assertRaises(ValueError):
            prepare(output=SOURCE)

    def test_tampered_simulation_rejected(self):
        columns, rows = read_csv(SIMULATED)
        rows[0]['target_field'] = 'Invented'
        with tempfile.TemporaryDirectory(dir=ROOT) as folder:
            path = Path(folder) / 'tampered.csv'
            path.write_bytes(csv_bytes(columns, rows))
            with self.assertRaises(ValueError):
                load_verified_simulation(labelled=path)

    def test_no_feature_or_partition_leakage(self):
        self.assertEqual(self.report['features'], FEATURES)
        split = self.report['split_ids']
        self.assertFalse(set(split['train']) & set(split['test']))
        self.assertEqual(len(split['train']) + len(split['test']), len(self.rows))
        self.assertEqual(len(self.trials), 36)
        self.assertEqual(sum(sum(row) for row in self.report['confusion_matrix']), len(split['test']))
        for partition in ['train', 'test']:
            self.assertTrue(all(count > 0 for count in self.report['class_distribution'][partition].values()))

    def test_imputation_uses_training_only_and_handles_blanks(self):
        pipeline = Pipeline([('encode', ProfileEncoder()),
                             ('impute', SimpleImputer(strategy='median', add_indicator=True))])
        train_rows = [{**self.rows[0], 'mathematics': grade} for grade in ['F', 'B', '']]
        pipeline.fit(train_rows)
        self.assertEqual(pipeline['impute'].statistics_[0], 3)
        test_rows = [{**self.rows[0], 'mathematics': grade} for grade in ['A+', '']]
        values = pipeline.transform(test_rows)
        self.assertEqual(values[1][0], 3)
        self.assertEqual(pipeline['impute'].statistics_[0], 3)
        self.assertTrue(np.isfinite(values).all())

    def test_feature_order_and_metadata_dont_affect_predictions(self):
        rows = [{**dict(reversed(list(row.items()))), 'profile_id': 'ignored',
                 'target_field': 'ignored', 'label_source': 'ignored'} for row in self.X_test]
        np.testing.assert_array_equal(self.model.predict(rows), self.model.predict(self.X_test))

    def test_training_is_reproducible(self):
        second, report, _, _, X_test = fit_experiment(self.rows)
        self.assertEqual(report, self.report)
        np.testing.assert_array_equal(second.predict(X_test), self.model.predict(self.X_test))

    def test_end_to_end_persistence_and_cli(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as folder:
            output, report = train(output=Path(folder) / 'run', plots=False)
            self.assertTrue(report['persistence_roundtrip_passed'])
            self.assertFalse(report['live_activation'])
            bundle = joblib.load(output / 'simulated_prototype.joblib')
            np.testing.assert_array_equal(bundle['pipeline'].predict(self.X_test), self.model.predict(self.X_test))
            command = [sys.executable, str(ROOT / 'predict_prototype.py'), '--model',
                       str(output / 'simulated_prototype.joblib'), '--csv', str(SOURCE)]
            refusal = subprocess.run(command, capture_output=True, text=True)
            self.assertNotEqual(refusal.returncode, 0)
            result = subprocess.run(command + ['--trust-local-model'], capture_output=True, text=True, check=True)
            self.assertEqual(len(json.loads(result.stdout)['predictions']), len(self.rows))
            with self.assertRaises(FileExistsError):
                train(output=output, plots=False)


if __name__ == '__main__':
    unittest.main(verbosity=2)
