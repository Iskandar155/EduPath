"""Run directly with the trusted private evidence present."""
import json
import unittest
import joblib
from sklearn.tree import DecisionTreeClassifier
from predict import ROOT, SUBJECTS, LABELS, sources, predict, features
from train import cohort, simulate


class CatalogueTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.profiles, cls.points = sources()
        cls.report = json.loads((ROOT / "run-v1/evaluation.json").read_bytes())

    def items(self, pattern):
        return [dict(key=k, grades=dict(zip(SUBJECTS, pattern)), fingerprint=p["fingerprint"])
                for k, p in self.profiles.items()]

    def test_grouped(self):
        train, test = cohort(self.points)
        self.assertEqual((len(train), len(test), len(set(train+test))), (800, 200, 1000))
        self.assertEqual(len(self.profiles), 28)
        self.assertEqual(len({k.split(":")[0] for k in self.profiles}), 20)
        self.assertEqual(self.report["holdout"]["n"], len(test)*self.report["distinctSignatures"])

    def test_estimator_and_examples(self):
        for pattern, expected in self.report["examples"].items():
            result = predict(self.items(pattern))
            self.assertEqual({r["key"]: r["label"] for r in result["predictions"]}, expected)
        tree = joblib.load(ROOT / "run-v1/tree.joblib")
        self.assertIsInstance(tree, DecisionTreeClassifier)
        self.assertEqual(tree.n_features_in_, 5)

    def test_single_topic_changes_and_ties(self):
        high, low = self.report["examples"]["AECCB"], self.report["examples"]["EACCB"]
        self.assertEqual(high["319:281"], high["324:286"])
        self.assertNotEqual(high["319:281"], low["319:281"])
        self.assertNotEqual(high["320:282"], low["320:282"])
        self.assertEqual(set(self.report["examples"]["AAAAA"].values()), {LABELS[2]})

    def test_rejects_missing_or_mismatched(self):
        items = self.items("AAAAA")
        items[-1]["fingerprint"] = "changed"
        with self.assertRaises(ValueError):
            predict(items)
        with self.assertRaises(ValueError):
            predict(self.items([None]*5))
        self.assertIsNone(features(dict.fromkeys(SUBJECTS), self.profiles["319:281"], self.points))
        self.assertEqual(simulate(features(dict.fromkeys(SUBJECTS, "F"), self.profiles["319:281"], self.points)), LABELS[0])


if __name__ == "__main__":
    unittest.main()
