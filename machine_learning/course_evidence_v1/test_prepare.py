"""All attestations/reviews in these tests are artificial in-memory fixtures.
They are never claims about real reviewers, consent or actual student outcomes.
"""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from prepare import prepare, validate_mapping, digest, file_hash, read

ROOT=Path(__file__).resolve().parent

class PreparationTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        self.rubric=self.root/'rubric.txt';self.rubric.write_text('SYNTHETIC TEST ONLY, not an approved rubric')
        proof=self.root/'proof.txt';proof.write_text('UNIT TEST ONLY. No human review or consent asserted.')
        self.att={'path':'proof.txt','sha256':file_hash(proof)}
        original=read(ROOT/'catalogue-2026-12-07/mapping.json')
        self.mapping={'version':'course-evidence-v1','mappings':[copy.deepcopy(original['mappings'][0])]}
        m=self.mapping['mappings'][0];m['humanReviewStatus']='APPROVED';m['reviewRef']='TEST-MAPPING'
        host={'UiTM':'uitm.edu.my','UTM':'utm.my','UTHM':'uthm.edu.my','UPSI':'upsi.edu.my'}[m['identity']['university']]
        subject=next(s for s in m['subjects'] if s['code']=='MATH');subject.update(relevance='RELEVANT',sourceRefs=[{'kind':'CURRICULUM_TO_FORM3_BRIDGE','verificationStatus':'VERIFIED_REFERENCE','url':'https://'+host+'/SYNTHETIC-TEST','locator':'SYNTHETIC page','contentHash':self.att['sha256'],'bridgeRationale':'Test only','reviewRef':'TEST-MAPPING','evidenceFile':self.att}])
        review={'reviewerRef':'TEST-R1','rubricHash':file_hash(self.rubric),'status':'COMPLETED_HUMAN','label':'DEVELOPING_FOUNDATION','rationale':'TEST ONLY','subjectEvidence':'TEST MATH B','uncertainty':'TEST uncertainty documented','mappingReviewRef':m['reviewRef']}
        pair={'pairRef':'TEST-P1','studentRef':'R-0000000000000001','origin':'CONSENTED_REAL','collectedAt':'2000-01-01','consentRef':'TEST-C1','mappingKey':m['mappingKey'],'identity':m['identity'],'evidenceHash':m['evidenceHash'],'grades':{'MATH':'B','SCI':None},'missingEvidence':'TEST other subjects not recorded','reviews':[review,{**review,'reviewerRef':'TEST-R2'}],'resolution':{'coordinatorRef':'TEST-COORD','status':'RESOLVED','target':'DEVELOPING_FOUNDATION','rationale':'TEST ONLY'}}
        second=copy.deepcopy(pair);second.update(pairRef='TEST-P2',studentRef='R-0000000000000002',consentRef='TEST-C2')
        self.bundle={'version':'course-pairs-v1','mappingDigest':digest(self.mapping),'pairs':[pair,second]}
        self.grant={'status':'APPROVED','bundleDigest':digest(self.bundle),'mappingDigest':digest(self.mapping),'rubricHash':file_hash(self.rubric),'validUntil':'2099-01-01','exportEnabled':True,'protocol':'TEST ONLY','reviewers':['TEST-R1','TEST-R2'],'coordinator':'TEST-COORD','attestation':self.att,'consents':{p['consentRef']:{'studentRef':p['studentRef'],'status':'ACTIVE','validFrom':'1999-01-01','validUntil':'2099-01-01'} for p in self.bundle['pairs']}}
    def run_prepare(self,rebind=False):
        if rebind:
            self.bundle['mappingDigest']=digest(self.mapping);self.grant['mappingDigest']=digest(self.mapping);self.grant['bundleDigest']=digest(self.bundle)
        return prepare(self.bundle,self.mapping,self.grant,self.root,self.rubric)
    def test_current_inventory_has_no_approved_or_fabricated_relevance(self):
        m=read(ROOT/'catalogue-2026-12-07/mapping.json');validate_mapping(m)
        self.assertEqual(len(m['mappings']),349)
        self.assertTrue(all(s['relevance']=='UNKNOWN' and not s['sourceRefs'] for r in m['mappings'] for s in r['subjects']))
    def test_exact_identity(self):
        self.bundle['pairs'][0]['identity']=dict(self.bundle['pairs'][0]['identity'],offeringId=-1)
        with self.assertRaisesRegex(ValueError,'identity|mismatched'):self.run_prepare(True)
    def test_missing_source(self):
        next(s for s in self.mapping['mappings'][0]['subjects'] if s['code']=='MATH')['sourceRefs']=[]
        with self.assertRaisesRegex(ValueError,'provenance'):self.run_prepare(True)
    def test_spm_not_curriculum_bridge(self):
        next(s for s in self.mapping['mappings'][0]['subjects'] if s['code']=='MATH')['sourceRefs'][0]['kind']='SPM_ADMISSION'
        with self.assertRaisesRegex(ValueError,'curriculum bridge'):self.run_prepare(True)
    def test_missing_grade_preserved_and_only_allowlisted_features(self):
        rows,manifest=self.run_prepare();f=rows[0]['features']
        self.assertIsNone(f['SCI_grade']);self.assertFalse(f['SCI_observed']);self.assertEqual(f['MATH_grade'],'B')
        self.assertEqual(len(f),38);self.assertFalse(any('id' in k.lower() or 'interest' in k or 'mode' in k for k in f))
        self.assertIn('studentRef',manifest[0]);self.assertNotIn('studentRef',rows[0])
    def test_ambiguous_student_evidence(self):
        other=copy.deepcopy(self.bundle['pairs'][0]);other['pairRef']='TEST-P3';other['grades']['MATH']='A';self.bundle['pairs'].append(other)
        with self.assertRaisesRegex(ValueError,'Ambiguous'):self.run_prepare(True)
    def test_grouping_across_multiple_pairs(self):
        other=copy.deepcopy(self.bundle['pairs'][0]);other['pairRef']='TEST-P3';other['collectedAt']='2001-01-01';self.bundle['pairs'].append(other)
        _,manifest=self.run_prepare(True);groups={}
        for r in manifest:groups.setdefault(r['studentRef'],set()).add(r['partition'])
        self.assertTrue(all(len(v)==1 for v in groups.values()));self.assertEqual({r['partition'] for r in manifest},{'TRAIN','HOLDOUT'})
    def test_synthetic_never_exported_as_human(self):
        self.bundle['pairs'][0]['origin']='SYNTHETIC_DEMO'
        with self.assertRaisesRegex(ValueError,'Synthetic'):self.run_prepare(True)
    def test_unapproved_labels_and_deferred(self):
        for target in [None,'DEFERRED','COMPUTING']:
            self.bundle['pairs'][0]['resolution']['target']=target
            with self.assertRaisesRegex(ValueError,'Unresolved'):self.run_prepare(True)
    def test_independent_reviewers(self):
        self.bundle['pairs'][0]['reviews'][1]['reviewerRef']='TEST-R1'
        with self.assertRaisesRegex(ValueError,'reviewer'):self.run_prepare(True)
    def test_all_missing_relevant_grade_defers(self):
        self.bundle['pairs'][0]['grades']['MATH']=None
        with self.assertRaisesRegex(ValueError,'defer'):self.run_prepare(True)
    def test_no_automatic_label(self):
        self.bundle['pairs'][0]['reviews'][0]['label']=None
        with self.assertRaisesRegex(ValueError,'review'):self.run_prepare(True)
    def test_approval_digest_and_withdrawal(self):
        self.bundle['pairs'][0]['grades']['MATH']='A'
        with self.assertRaisesRegex(ValueError,'bind'):self.run_prepare()
        self.grant['consents']['TEST-C1']['status']='WITHDRAWN'
        with self.assertRaisesRegex(ValueError,'consent'):self.run_prepare(True)
    def test_unexpected_private_or_interest_fields_rejected(self):
        self.bundle['pairs'][0]['email']='test@example.invalid'
        with self.assertRaisesRegex(ValueError,'properties'):self.run_prepare(True)
    def test_inputs_and_original_artifacts_unchanged(self):
        before=digest([self.mapping,self.bundle,self.grant]);original=ROOT.parent/'dataset'/'EduPath_100_Profiles_Unlabelled.csv';h=file_hash(original)
        self.run_prepare();self.assertEqual(before,digest([self.mapping,self.bundle,self.grant]));self.assertEqual(h,file_hash(original))
    def test_cli_unapproved_export_creates_nothing(self):
        target=self.root/'must-not-exist'
        r=subprocess.run([sys.executable,str(ROOT/'prepare.py'),'export','--mapping',str(ROOT/'catalogue-2026-12-07/mapping.json'),'--bundle',str(ROOT/'templates/pair-review.json'),'--out',str(target)],capture_output=True,text=True)
        self.assertNotEqual(r.returncode,0);self.assertIn('REJECTED',r.stderr);self.assertFalse(target.exists())

if __name__=='__main__':unittest.main(verbosity=2)
