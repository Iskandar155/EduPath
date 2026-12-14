import json
import unittest
from unittest.mock import patch
from engine import ROOT, RUN, SUBJECTS, LABELS, load_profiles, predict
from fit import split, cohort


class CatalogueExpansion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.profiles, cls.points = load_profiles()
        cls.results = json.loads((RUN / 'evaluation.json').read_bytes())

    def item(self, key, pattern='AECCB'):
        return dict(key=key, fingerprint=self.profiles[key]['fingerprint'],
                    grades=dict(zip(SUBJECTS, pattern)))

    def test_split_and_holdouts(self):
        train, test = split(self.points)
        self.assertEqual((len(train), len(test), len(set(train+test))), (1200,300,1500))
        self.assertTrue(set(train+test).isdisjoint(sum(cohort(self.points), [])))
        self.assertEqual(len(self.results['unseen']), 7)
        self.assertEqual(sum(r['n'] for r in self.results['unseen']), self.results['holdout']['n'])
        self.assertEqual(self.results['origin'], 'SYNTHETIC_POLICY_GENERATED')

    def test_site_coverage(self):
        rows = json.loads((ROOT/'inventory.json').read_bytes())
        self.assertEqual(len(rows),148)
        sites = {str(r['id'])+':'+str(s['id']) for r in rows for s in r['sites'] if s['status']!='ABSTAIN'}
        self.assertEqual(set(self.profiles), sites)
        self.assertEqual(len(sites),62)
        self.assertEqual(sum(r['covered']>0 for r in rows),36)
        self.assertNotIn('322:284', sites)
        self.assertNotIn('79:1647', sites)

    def test_real_tree_ties_and_changes(self):
        for grades, expected in self.results['examples'].items():
            result = predict([self.item(k,grades) for k in self.profiles])
            self.assertEqual({r['key']:r['label'] for r in result['predictions']},expected)
        a,b = [self.results['examples'][g] for g in ['AECCB','EACCB']]
        self.assertEqual(a['41:1558'],a['41:1559'])
        self.assertEqual(a['87:1672'],a['87:1673'])
        for key in ['79:1648','412:374','168:1832','87:1672']:
            self.assertNotEqual(a[key], b[key])
        self.assertEqual(set(self.results['examples']['AAAAA'].values()),{LABELS[2]})

    def test_reject_incomplete_or_tampered(self):
        row = self.item('89:1678')
        for batch in [[], [row,row], [dict(row, fingerprint='bad')],
                      [dict(row, grades=dict(row['grades'], SCI=None))]]:
            with self.assertRaises(ValueError):
                predict(batch)
        with patch('engine.joblib.load') as loader, patch('engine.digest',return_value='tampered'):
            with self.assertRaises(ValueError):
                predict([row])
            loader.assert_not_called()


if __name__ == '__main__':
    unittest.main()
