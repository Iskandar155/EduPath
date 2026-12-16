import copy
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import joblib
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import accuracy_score
from experiment import *
from predict_expanded import load_run

sys.path.insert(0, str(HERE.parent))
from historical_integrity import publication_hashes

RUN=HERE/'run-v1'
class ExpandedTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model,cls.source=load_run(RUN)
        cls.data=json.loads((RUN/'dataset.json').read_text(encoding='utf8'))
        cls.e=json.loads((RUN/'evaluation.json').read_text(encoding='utf8'))
        cls.cf=json.loads((RUN/'counterfactuals.json').read_text(encoding='utf8'))
        cls.rows=[r for r in cls.data['pairs'] if r['targetLabel'] is not None]

    def test_01_old_artifacts_preserved(self):
        manifest=json.loads((HERE/'input-v1/manifest.json').read_text(encoding='utf8'))
        # This historical inventory includes the test harness itself. Its
        # published bytes match the recorded digest; the running test evolves.
        harness = 'machine_learning/experimental_academic_interest/test_experiment.py'
        historical = publication_hashes([harness])[harness]
        for p,h in manifest['preservedFiles'].items():
            actual = historical if Path(p)==HERE.parents[1]/harness else sha(p)
            self.assertEqual(actual,h,p)

    def test_02_actual_identities_level_and_uniqueness(self):
        self.assertEqual(len(self.source['profiles']),13)
        for p in self.source['profiles']:
            f=p['recordedFacts'];c=next(c for c in self.source['catalogue'] if c['programmeId']==f['programmeId'])
            self.assertIn(f['offeringId'],[o['offeringId'] for o in c['offerings']]);self.assertEqual(c['name'],f['name']);self.assertEqual(f['level'],'BACHELOR_DEGREE')
        self.assertEqual({f:sum(p['recordedFacts']['field']==f for p in self.source['profiles']) for f in FIELDS},dict(zip(FIELDS,[3,2,3,2,3])))

    def test_03_no_fabricated_adoptions(self):
        previous=json.loads((Path(self.source['sourceCheckpoint'])/'course-profiles.json').read_text(encoding='utf8'))
        self.assertEqual(previous,self.source['profiles'][:3])
        for p in self.source['profiles'][3:]:
            self.assertEqual(p['review']['status'],'PROPOSED')
            self.assertTrue(all(v is None for k,v in p['review'].items() if k!='status'))
            self.assertTrue(all(a['basis']=='RESEARCH_ASSUMPTION' for a in p['academicProfile'].values()))

    def test_04_provenance_gaps_not_admission_rules(self):
        refs={s['id'] for s in self.source['sources']}
        for a in self.source['evidenceAudit']:
            self.assertTrue(set(a['sourceRefs'])<=refs);self.assertTrue(a['unknowns']);self.assertEqual(a['humanReviewStatus'],'PENDING_HUMAN_REVIEW')
        for r in self.data['pairs']:
            self.assertEqual(r['labelOrigin'],'SYNTHETIC_POLICY_GENERATED');self.assertIsNone(r['researcherRef']);self.assertIsNone(r['reviewedAt'])

    def test_05_missing_evidence_stays_missing(self):
        for r in self.data['pairs']:
            for i,s in enumerate(SUBJECTS):
                if r['grades'][s] is None:self.assertIsNone(r['features'][i])
            if r['simulationEvidence']['relevantMissing']:self.assertIsNone(r['targetLabel'])

    def test_06_policy_generation_and_pairs(self):
        profiles={p['profileId']:p for p in self.source['profiles']}
        self.assertEqual(len({r['pairId'] for r in self.data['pairs']}),len(self.data['pairs']))
        self.assertEqual(len(self.data['pairs']),len(self.data['students'])*13)
        for r in self.data['pairs']:
            label,status,_=simulate(r['grades'],profiles[r['context']['profileId']],self.source['gradePoints'])
            self.assertEqual(label,r['targetLabel']);self.assertEqual(status,r['status'])

    def test_07_student_groups_and_cv(self):
        s=self.e['split'];a,b=set(s['trainGroups']),set(s['holdoutGroups']);self.assertFalse(a&b)
        self.assertEqual(len(a|b),len(self.data['students']))
        for fold in s['cv']:
            x,y=set(fold['trainGroups']),set(fold['validationGroups']);self.assertFalse(x&y);self.assertFalse((x|y)&b);self.assertTrue((x|y)<=a)
        for r in self.data['pairs']:self.assertEqual(r['studentGroup'],group_key(r['grades']))
        self.assertFalse((a|b)&set(self.data['reservedDemonstrationGroups']))

    def test_08_genuine_models_shared_holdout_and_preprocessing(self):
        X=np.array(matrix(self.rows));y=np.array([r['targetLabel'] for r in self.rows]);tr=self.e['split']['trainRows'];te=self.e['split']['holdoutRows']
        for name,cols in FEATURE_SETS.items():
            m=joblib.load(RUN/f'{name}.joblib');self.assertIsInstance(m.named_steps['tree'],DecisionTreeClassifier)
            self.assertEqual(accuracy_score(y[te],m.predict(X[te])),self.e['models'][name]['holdout']['accuracy'])
            np.testing.assert_allclose(m.named_steps['imputer'].statistics_,np.nanmedian(X[tr][:,cols],axis=0))
            self.assertEqual(m.named_steps['tree'].tree_.n_node_samples[0],len(tr))

    def test_09_ablations_are_really_disjoint(self):
        self.assertEqual(FEATURE_SETS['course_only'],list(range(5,10)))
        self.assertEqual(FEATURE_SETS['grade_only'],list(range(5))+list(range(10,15)))
        self.assertFalse(set(FEATURE_SETS['course_only'])&set(FEATURE_SETS['grade_only']))
        self.assertEqual(len(FEATURES),17)

    def test_10_inference_is_not_simulation(self):
        with patch('dataset.simulate',side_effect=AssertionError('No simulation at inference')):
            for f in FIELDS:self.assertTrue(rank(self.model,self.source,dict.fromkeys(SUBJECTS,'B'),f)['courses'])

    def test_11_same_engine_for_custom_and_assessment(self):
        for f in FIELDS:
            a=rank(self.model,self.source,dict.fromkeys(SUBJECTS,'B'),f,'CUSTOM');b=rank(self.model,self.source,dict.fromkeys(SUBJECTS,'B'),f,'ASSESSMENT')
            self.assertEqual(a['courses'],b['courses']);self.assertEqual(a['field'],f)
        with self.assertRaises(ValueError):rank(self.model,self.source,dict.fromkeys(SUBJECTS,'B'),'MEDICINE')

    def test_12_no_mixing_levels_and_outside_pilot_browsable(self):
        for f in FIELDS:
            r=rank(self.model,self.source,dict.fromkeys(SUBJECTS,'B'),f);self.assertLessEqual(len(r['courses']),3)
            expected={c['programmeId'] for c in self.source['catalogue'] if c['field']==f and c['level']=='BACHELOR_DEGREE'}
            self.assertEqual({c['programmeId'] for c in r['courses']}|{c['programmeId'] for c in r['outsidePilot']},expected)
            diploma=rank(self.model,self.source,dict.fromkeys(SUBJECTS,'B'),f,level='DIPLOMA');self.assertEqual(diploma['courses'],[])
        self.assertEqual(len(self.source['catalogue']),120)

    def test_13_identical_profiles_retain_ties(self):
        for f in ['ICT','ACCOUNTING','ENGINEERING']:
            for _,g in scenarios():
                r=rank(self.model,self.source,g,f);self.assertEqual(len({c['label'] for c in r['courses']}),1)
            self.assertEqual(self.cf['perField'][f]['rankingChanges'],0)

    def test_14_predictions_change_in_all_fields_ranks_where_profiles_differ(self):
        for f in FIELDS:self.assertGreater(self.cf['perField'][f]['predictionChanges'],0)
        for f in ['COMPUTING','BUSINESS_STUDIES']:self.assertGreater(self.cf['perField'][f]['rankingChanges'],0)
        for f in FIELDS:
            case=next(c for c in self.cf['cases'] if c['field']==f and c['predictionChanged'])
            self.assertEqual([s for s in SUBJECTS if case['beforeGrades'][s]!=case['afterGrades'][s]],[case['changedSubject']])
            self.assertEqual(signature(rank(self.model,self.source,case['afterGrades'],f)),case['after'])

    def test_15_weak_grades_never_remove_options(self):
        for f in FIELDS:
            r=rank(self.model,self.source,dict.fromkeys(SUBJECTS,'F'),f)
            self.assertEqual(len(r['courses']),sum(p['recordedFacts']['field']==f for p in self.source['profiles']))

    def test_16_missing_grades_defer_without_zero(self):
        for f in FIELDS:
            r=rank(self.model,self.source,{**dict.fromkeys(SUBJECTS,'A'),'MATH':None},f)
            self.assertTrue(all(c['label'] is None and c['rank'] is None for c in r['courses']))

    def test_17_names_and_identity_do_not_predict(self):
        changed=copy.deepcopy(self.source)
        for p in changed['profiles']:p['recordedFacts']['name']='Not a predictor';p['recordedFacts']['university']='Not a predictor'
        changed['profiles'].reverse()
        for f in FIELDS:self.assertEqual(signature(rank(self.model,self.source,scenarios()[0][1],f)),signature(rank(self.model,changed,scenarios()[0][1],f)))

    def test_18_original_human_worksheet_unchanged_and_offline(self):
        p=json.loads((Path(self.source['sourceCheckpoint'])/'pair-worksheet.json').read_text(encoding='utf8'))
        self.assertEqual(sum(r['decision']['status']=='NOT_REVIEWED' for r in p),36)
        self.assertFalse(json.loads((RUN/'manifest.json').read_text())['productionEnabled'])

if __name__=='__main__':unittest.main(verbosity=2)
