"""Tests use the completed offline run and do not fit/activate models or write reviews."""
import copy
import json
from pathlib import Path
import unittest
from unittest.mock import patch
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import accuracy_score, confusion_matrix
from contract import SUBJECTS, FEATURES, LABELS, features, matrix, predict_courses, sha, load_source
from dataset import simulate, group_key, generate
from predict import load_run

ROOT = Path(__file__).parent
RUN = ROOT/'run-v2'

class ExperimentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model, cls.source = load_run(RUN)
        cls.data = json.loads((RUN/'dataset.json').read_text(encoding='utf8'))
        cls.report = json.loads((RUN/'evaluation.json').read_text(encoding='utf8'))
        cls.demos = json.loads((RUN/'demonstration.json').read_text(encoding='utf8'))
        cls.cf = json.loads((RUN/'counterfactuals.json').read_text(encoding='utf8'))
        cls.rows = cls.data['pairs']

    def test_01_original_files_unchanged(self):
        preserved = json.loads((RUN/'preservation-manifest.json').read_text(encoding='utf8'))['preservedFiles']
        for path, digest in preserved.items(): self.assertEqual(sha(path), digest, path)

    def test_02_actual_profiles_exactly_preserved(self):
        original = json.loads((Path(self.source['sourceCheckpoint'])/'course-profiles.json').read_text(encoding='utf8'))
        self.assertEqual(original, self.source['profiles'])
        self.assertEqual({(p['recordedFacts']['programmeId'], p['recordedFacts']['offeringId']) for p in original}, {(167,1822),(165,1812),(169,1836)})
        self.assertEqual(load_source(ROOT/'input-v1'), self.source)

    def test_03_original_decisions_not_completed(self):
        pairs = json.loads((Path(self.source['sourceCheckpoint'])/'pair-worksheet.json').read_text(encoding='utf8'))
        self.assertEqual(sum(p['decision']['status']=='NOT_REVIEWED' for p in pairs), 36)

    def test_04_separate_synthetic_origin_and_no_review_attestation(self):
        self.assertEqual(len(self.data['students']),1200);self.assertEqual(len(self.rows),3600)
        for r in self.rows:
            self.assertEqual(r['labelOrigin'],'SYNTHETIC_POLICY_GENERATED')
            self.assertIsNone(r['researcherRef']);self.assertIsNone(r['reviewedAt']);self.assertFalse(r['independentlyValidated'])

    def test_05_policy_labels_reproducible_and_id_independent(self):
        profiles={p['profileId']:p for p in self.source['profiles']}
        for r in self.rows:
            label,status,evidence=simulate(r['grades'],profiles[r['context']['profileId']],self.source['gradePoints'])
            self.assertEqual((label,status,evidence),(r['targetLabel'],r['status'],r['simulationEvidence']))
        altered=copy.deepcopy(self.source['profiles'][0]);altered['recordedFacts']={'name':'Unrelated','programmeId':999}
        r=self.rows[0];self.assertEqual(features(r['grades'],altered,self.source['gradePoints']),r['features'])

    def test_06_missing_is_not_f_and_deferral_is_not_training_class(self):
        missing=0
        for r in self.rows:
            for i,s in enumerate(SUBJECTS):
                if r['grades'][s] is None:missing+=1;self.assertIsNone(r['features'][i])
                elif r['grades'][s]=='F':self.assertEqual(r['features'][i],0)
            if r['simulationEvidence']['relevantMissing']:
                self.assertIsNone(r['targetLabel']);self.assertEqual(r['status'],'DEFERRED')
        self.assertGreater(missing,0);self.assertEqual(set(self.model.classes_),set(LABELS))

    def test_07_no_identifier_or_policy_label_in_features(self):
        self.assertEqual(len(FEATURES),17)
        self.assertFalse(any(any(s in f.lower() for s in ['id','name','interest','target','policy','workflow']) for f in FEATURES))
        for r in self.rows:self.assertEqual(len(r['features']),len(FEATURES))

    def test_08_pair_uniqueness_and_course_identity(self):
        self.assertEqual(len({r['pairId'] for r in self.rows}),3600)
        profiles={p['profileId']:p for p in self.source['profiles']}
        for r in self.rows:
            p=profiles[r['context']['profileId']]
            self.assertEqual(r['context']['profileRevision'],p['revision'])
            self.assertEqual(r['context']['profileContentHash'],self.source['courseHashes'][p['profileId']])
            self.assertEqual(r['studentGroup'],group_key(r['grades']))

    def test_09_grouped_holdout_and_cv_no_leakage(self):
        split=self.report['split'];train=set(split['trainGroups']);test=set(split['testGroups'])
        self.assertFalse(train&test);self.assertEqual(len(train|test),1200)
        for fold in split['cvFolds']:
            a,b=set(fold['trainGroups']),set(fold['validationGroups'])
            self.assertFalse(a&b);self.assertFalse((a|b)&test);self.assertTrue((a|b)<=train)
        for student in self.data['students']:
            pairs=[r for r in self.rows if r['studentId']==student['studentId']]
            self.assertEqual(len(pairs),3);self.assertEqual(len({r['studentGroup'] for r in pairs}),1)

    def test_10_identical_grade_pattern_groups_and_demo_isolation(self):
        self.assertEqual(group_key(dict(zip(SUBJECTS,['B']*5))),group_key(dict(reversed(list(zip(SUBJECTS,['B']*5))))))
        self.assertFalse({s['studentGroup'] for s in self.data['students']}&set(self.data['reservedDemonstrationGroups']))

    def test_11_imputation_fitted_on_training_only(self):
        train=set(self.report['split']['trainGroups'])
        rows=[r for r in self.rows if r['targetLabel'] is not None and r['studentGroup'] in train]
        expected=np.nanmedian(np.array(matrix(rows)),axis=0)
        np.testing.assert_allclose(expected,self.model.named_steps['imputer'].statistics_)
        self.assertEqual(self.model.named_steps['tree'].tree_.n_node_samples[0],len(rows))

    def test_12_genuine_tree_and_reload_metrics(self):
        self.assertIsInstance(self.model.named_steps['tree'],DecisionTreeClassifier)
        test=set(self.report['split']['testGroups'])
        rows=[r for r in self.rows if r['targetLabel'] is not None and r['studentGroup'] in test]
        y=[r['targetLabel'] for r in rows];pred=self.model.predict(matrix(rows))
        self.assertEqual(accuracy_score(y,pred),self.report['holdout']['accuracy'])
        self.assertEqual(confusion_matrix(y,pred,labels=LABELS).tolist(),self.report['holdout']['confusionMatrix'])
        self.assertEqual(self.report['leafCount'],self.model.named_steps['tree'].get_n_leaves())

    def test_13_inference_does_not_call_simulation(self):
        with patch('dataset.simulate',side_effect=AssertionError('Policy cannot rank')):
            result=predict_courses(self.model,self.source,self.demos[0]['grades'])
        self.assertEqual(result['courses'],self.demos[0]['courses'])

    def test_14_real_course_differentiation_and_ties(self):
        self.assertTrue(any(len({c['label'] for c in d['courses']})>1 for d in self.demos))
        self.assertTrue(any(len(g)>1 for d in self.demos for g in d['tieGroups']))
        for d in self.demos:
            self.assertEqual(len({c['programmeId'] for c in d['courses']}),3)
            for a in d['courses']:
                for b in d['courses']:
                    if a['label']==b['label']:self.assertEqual(a['rank'],b['rank'])

    def test_15_counterfactual_predictions_and_actual_ranking_changes(self):
        self.assertGreater(self.cf['rankingChanges'],0);self.assertGreater(self.cf['predictionChanges'],0)
        for case in self.cf['cases']:
            self.assertEqual([s for s in SUBJECTS if case['beforeGrades'][s]!=case['afterGrades'][s]],[case['changedSubject']])
        # Replay a representative changed case through the saved model, not stored ranks.
        case=next(c for c in self.cf['cases'] if c['rankingChanged'])
        result=predict_courses(self.model,self.source,case['afterGrades'])
        self.assertEqual({str(c['programmeId']):{'label':c['label'],'rank':c['rank']} for c in result['courses']},case['after'])

    def test_16_weak_grades_do_not_remove_course_choices(self):
        result=predict_courses(self.model,self.source,dict.fromkeys(SUBJECTS,'F'))
        self.assertEqual(len(result['courses']),3);self.assertTrue(all(c['label'] for c in result['courses']))

    def test_17_missing_relevant_grades_abstain_at_inference(self):
        result=predict_courses(self.model,self.source,{**dict.fromkeys(SUBJECTS,'A'),'MATH':None})
        self.assertTrue(all(c['rank'] is None and c['label'] is None for c in result['courses']))
        with self.assertRaises(ValueError):predict_courses(self.model,self.source,{'MATH':'A'})
        with self.assertRaises(ValueError):predict_courses(self.model,self.source,dict.fromkeys(SUBJECTS,'Z'))

    def test_18_identity_and_tie_display_order_do_not_predict(self):
        changed=copy.deepcopy(self.source);changed['profiles'].reverse()
        for p in changed['profiles']:p['recordedFacts']['name']='Renamed display only'
        a=predict_courses(self.model,self.source,self.demos[0]['grades']);b=predict_courses(self.model,changed,self.demos[0]['grades'])
        def result(d):return {c['programmeId']:(c['label'],c['rank']) for c in d['courses']}
        self.assertEqual(result(a),result(b))

    def test_19_artifact_integrity_and_offline_scope(self):
        m=json.loads((RUN/'manifest.json').read_text(encoding='utf8'))
        self.assertEqual(sha(RUN/'dataset.json'),m['datasetSha256']);self.assertFalse(m['productionEnabled'])
        self.assertEqual(m['labelOrigin'],'SYNTHETIC_POLICY_GENERATED')
        for name in ['tree.png','tree.dot','tree.txt','confusion-matrix.png','feature-importance.png']:
            self.assertGreater((RUN/name).stat().st_size,100)

    def test_20_generator_determinism_and_old_targets_unused(self):
        regenerated=generate(self.source,count=5)
        self.assertEqual(regenerated['students'],self.data['students'][:5])
        self.assertEqual(regenerated['pairs'],self.rows[:15])

if __name__=='__main__':unittest.main(verbosity=2)
