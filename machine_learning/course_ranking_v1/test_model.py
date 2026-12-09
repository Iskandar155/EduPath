import json
import unittest
from pathlib import Path
from model_contract import features, provisional_label, LABELS, FEATURES
from predict import predict

ROOT=Path(__file__).resolve().parent
class ModelTests(unittest.TestCase):
    def test_missing_not_failure(self):
        self.assertIsNone(features({'MATH':None},['MATH']))
        self.assertEqual(provisional_label(features({'MATH':'F'},['MATH'])),LABELS[0])
    def test_invalid_grade_rejected(self):
        with self.assertRaises(ValueError):features({'MATH':'Z'},['MATH'])
    def test_unknown_subject_rejected(self):
        with self.assertRaises(ValueError):features({'FAKE':'A'},['FAKE'])
    def test_actual_model_grade_response_and_course_mask(self):
        r=predict({'items':[{'key':'math','grades':{'MATH':'A','SCI':'D'},'subjects':['MATH']},
                            {'key':'science','grades':{'MATH':'A','SCI':'D'},'subjects':['SCI']}]})
        self.assertTrue(r['invoked']);self.assertGreater(r['predictions'][0]['priority'],r['predictions'][1]['priority'])
    def test_missing_abstains(self):
        r=predict({'items':[{'key':'x','grades':{},'subjects':['MATH']}]})
        self.assertIsNone(r['predictions'][0]['label'])
    def test_grouped_holdout_and_cv(self):
        e=json.loads((ROOT/'bundle-v1/evaluation.json').read_text())
        self.assertFalse(set(e['trainGroups']) & set(e['testGroups']))
        self.assertEqual(len(e['trainGroups']),240);self.assertEqual(len(e['testGroups']),60)
        self.assertEqual(len(e['crossValidationTrainingOnly']['test_accuracy']),5)
    def test_synthetic_only_no_human_claims(self):
        rows=json.loads((ROOT/'bundle-v1/dataset.json').read_text())
        self.assertTrue(all(r['labelOrigin']=='PROVISIONAL_SYNTHETIC_NOT_HUMAN_REVIEWED' for r in rows))
        self.assertTrue(any(r['target'] is None for r in rows))
        for r in rows:self.assertEqual(r['target'],provisional_label(features(r['grades'],r['subjects'])))
    def test_feature_exclusions(self):
        self.assertFalse(any(w in f.lower() for f in FEATURES for w in ['interest','student','university','programme','workflow','target']))
    def test_fixed_interests_not_a_predictor(self):
        self.assertEqual(features({'MATH':'A','SCI':'F'},['MATH']),features({'MATH':'A','SCI':'A'},['MATH']))
    def test_counterfactual_top_order_switches(self):
        cases=json.loads((ROOT/'bundle-v1/counterfactuals.json').read_text())
        self.assertNotEqual(cases[0]['rankedConcepts'][0],cases[1]['rankedConcepts'][0])

if __name__=='__main__':unittest.main()
