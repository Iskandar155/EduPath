"""SOFTWARE TEST FIXTURES ONLY. Fictional approvals/actors are never real reviews.

All generated records and test CSVs stay in disposable temporary directories.
No prototype model is imported, executed, trained or integrated.
"""
import contextlib
import csv
from datetime import date, timedelta
import io
import json
from pathlib import Path
import tempfile
import unittest

from workflow import (ROOT, FIELDS, SUBJECTS, FEATURES, Rejected, Workflow,
                      digest, file_hash, main, policy_template, profile_template,
                      read, resolution_template, review_template, validate_profile, write_new)
from prepare_templates import schema


def fixture_profile(identifier='TEST-0001'):
    p = profile_template()
    p.update(profile_id=identifier, collection_date=date.today().isoformat(),
             source_reference='SOFTWARE TEST FIXTURE NOT REAL PARTICIPANT',
             grades=dict.fromkeys(SUBJECTS, 'B+'), interest_totals=dict.fromkeys(FIELDS, 9))
    return p


class WorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Pin existing ML resources to already-recorded hashes before running tests.
        ml = ROOT.parent
        manifest = read(ml / 'review_workflow/outputs/ai-assisted-five-profiles-2026-12-05/manifest.json')
        cls.protected = {ml / p: h for p, h in manifest['protected_files_before'].items()}
        demo = ml / 'review_workflow/outputs/ai-assisted-five-profiles-2026-12-05/EduPath_Five_Profiles_AI_Demonstration.xlsx'
        cls.protected[demo] = manifest['workbook_sha256']
        cls.protected[ml / 'review_workflow/outputs/ai-assisted-five-profiles-2026-12-05/Five_Profile_Demonstration.txt'] = file_hash(ml / 'review_workflow/outputs/ai-assisted-five-profiles-2026-12-05/Five_Profile_Demonstration.txt')
        repo = ml.parent
        for directory in ['src', 'server', 'shared', 'prisma']:
            for p in (repo / directory).rglob('*'):
                if p.is_file():
                    cls.protected[p] = file_hash(p)
        for name in ['package.json', 'package-lock.json', 'vite.config.js']:
            cls.protected[repo / name] = file_hash(repo / name)
        for path, expected in cls.protected.items():
            if file_hash(path) != expected:
                raise AssertionError('Existing resource changed: ' + str(path))

    @classmethod
    def tearDownClass(cls):
        for path, expected in cls.protected.items():
            if file_hash(path) != expected:
                raise AssertionError('Protected resource changed during tests: ' + str(path))

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='edupath-software-test-')
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'workspace'
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(main(['--workspace', str(self.path), 'init']), 0)
        self.work = Workflow(self.path)
        self.policy = policy_template()

    def save_policy(self):
        # Only modifies this test's temporary fictional policy, never user policy.
        (self.path / 'policy.json').write_text(json.dumps(self.policy), encoding='utf-8')

    def evidence(self):
        path = self.path / 'evidence/SOFTWARE-TEST-ONLY.txt'
        if not path.exists():
            path.write_text('FICTIONAL SOFTWARE TEST FIXTURE. NOT APPROVAL OR CONSENT.', encoding='utf-8')
        return {'reference': 'SOFTWARE TEST ONLY', 'path': 'evidence/SOFTWARE-TEST-ONLY.txt',
                'sha256': file_hash(path), 'valid_from': (date.today() - timedelta(days=1)).isoformat(),
                'valid_until': (date.today() + timedelta(days=30)).isoformat(), 'checked_by': 'FICTIONAL TEST CHECKER'}

    def setup_review_policy(self):
        proof = self.evidence()
        self.policy['rubric'] = {'revision': 'SOFTWARE-TEST-ONLY', 'path': proof['path'], 'sha256': proof['sha256'], 'approval': proof}
        self.policy['reviewers'] = {'REV-0001': proof, 'REV-0002': proof}
        self.policy['coordinators'] = {'COORD-0001': proof}
        self.save_policy()

    def review(self, profile, number=1, supported=None):
        r = review_template()
        r.update(review_id=f'REVIEW-000{number}', profile_id=profile['profile_id'], profile_sha256=digest(profile),
                 reviewer_ref=f'REV-000{number}', rubric_revision=self.policy['rubric']['revision'],
                 rubric_sha256=self.policy['rubric']['sha256'], review_date=date.today().isoformat(),
                 author_type='HUMAN', independent_review=True, ai_or_simulated_label_used=False,
                 supported_fields=['Computing'] if supported is None else supported,
                 uncertainty='TEST ONLY: tied totals, not a real judgement', status='independently_reviewed',
                 rationale='SOFTWARE TEST ONLY: a shape-valid fixture, not human evidence', relied_on_nonfeature_evidence=False)
        for f in FIELDS:
            r['field_reviews'][f].update(academic_state='mixed', observed_subjects=['mathematics'],
                                       academic_rationale='SOFTWARE TEST: recorded Mathematics B+',
                                       interest_total=profile['interest_totals'][f],
                                       interest_rationale='SOFTWARE TEST: recorded totals tie',
                                       preparation_needs='SOFTWARE TEST: inspect topic evidence')
        return r

    def resolution(self, profile, status='consensus'):
        r = resolution_template()
        r.update(profile_id=profile['profile_id'], profile_sha256=digest(profile),
                 review_ids=['REVIEW-0001', 'REVIEW-0002'], coordinator_ref='COORD-0001',
                 rubric_revision=self.policy['rubric']['revision'], resolution_date=date.today().isoformat(),
                 status=status, supported_fields=['Computing'],
                 final_target_field='Computing' if status in ['consensus', 'adjudicated'] else None,
                 academic_rationale='SOFTWARE TEST ONLY: recorded Mathematics B+',
                 interest_rationale='SOFTWARE TEST ONLY: recorded Computing 9',
                 uncertainty_resolution='SOFTWARE TEST ONLY: simulated fixture, no actual human decision',
                 decision_rationale='SOFTWARE TEST ONLY: no actual training label', relied_on_nonfeature_evidence=False)
        return r

    def ready_case(self, status='consensus'):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for i in [1, 2]:
            self.work.submit_review(self.review(p, i))
        self.work.submit_resolution(self.resolution(p, status))
        return p

    def selection(self):
        return {'dataset_revision': 'DATA-0001', 'profile_ids': ['TEST-0001']}

    def approve_fixture_export(self):
        report, _ = self.work.export_plan(self.selection())
        self.assertIsNotNone(report['bundle_sha256'])
        self.policy['export_enabled'] = True
        self.policy['export_approval'] = {'evidence': self.evidence(), 'dataset_revision': 'DATA-0001', 'bundle_sha256': report['bundle_sha256']}
        self.save_policy()

    def test_valid_profile_submission_roundtrip(self):
        p = fixture_profile()
        self.work.submit_profile(p)
        self.assertEqual(self.work.load('profiles', p['profile_id']), p)

    def test_invalid_grades(self):
        for grade in ['Z', 'a', '', 0, False, ['A']]:
            with self.subTest(grade=grade), self.assertRaises(Rejected):
                p = fixture_profile()
                p['grades']['mathematics'] = grade
                validate_profile(p)

    def test_invalid_interest_totals(self):
        for score in [2, 16, 9.5, '9', True, float('nan')]:
            with self.subTest(score=score), self.assertRaises(Rejected):
                p = fixture_profile()
                p['interest_totals']['ICT'] = score
                validate_profile(p)

    def test_missing_evidence_requires_reason_and_stays_null(self):
        p = fixture_profile()
        p['grades']['mathematics'] = None
        with self.assertRaises(Rejected):
            self.work.submit_profile(p)
        p['missing_evidence']['mathematics'] = 'Not supplied in software test'
        self.work.submit_profile(p)
        self.assertIsNone(self.work.load('profiles', p['profile_id'])['grades']['mathematics'])
        report, _ = self.work.export_plan(self.selection())
        self.assertFalse(report['eligible'])
        self.assertIn('Incomplete features', report['errors'][0]['reason'])

    def test_all_evidence_missing_rejected(self):
        p = fixture_profile()
        p['grades'] = dict.fromkeys(SUBJECTS)
        p['interest_totals'] = dict.fromkeys(FIELDS)
        p['missing_evidence'] = dict.fromkeys(FEATURES, 'Not provided')
        with self.assertRaises(Rejected):
            validate_profile(p)

    def test_duplicate_ids_and_duplicate_submissions(self):
        self.work.submit_profile(fixture_profile())
        with self.assertRaisesRegex(Rejected, 'Duplicate profile ID'):
            self.work.submit_profile(fixture_profile())
        with self.assertRaisesRegex(Rejected, 'Duplicate academic'):
            self.work.submit_profile(fixture_profile('TEST-0002'))

    def test_schema_keys_origin_dates_and_privacy_columns(self):
        for key, value in [('email', 'test@example.invalid'), ('data_origin', 'REAL'), ('collection_date', '2026-02-30')]:
            with self.subTest(key=key), self.assertRaises(Rejected):
                p = fixture_profile()
                p[key] = value
                validate_profile(p)
        self.assertEqual(read(ROOT / 'research-schema.json'), schema())
        self.assertFalse(read(ROOT / 'templates/policy.json')['real_collection_enabled'])
        self.assertIsNone(read(ROOT / 'templates/resolution.json')['final_target_field'])

    def test_real_collection_disabled_and_missing_approval(self):
        p = fixture_profile()
        p.update(data_origin='CONSENTED_REAL', consent={'status': 'GRANTED', 'evidence': self.evidence()})
        with self.assertRaisesRegex(Rejected, 'disabled'):
            self.work.submit_profile(p)
        self.policy['real_collection_enabled'] = True
        self.save_policy()
        with self.assertRaises(Rejected):
            self.work.submit_profile(p)
        self.assertFalse(list((self.path / 'profiles').glob('*.json')))

    def test_real_fixture_needs_current_consent_and_approval(self):
        self.policy.update(real_collection_enabled=True, institutional_approval=self.evidence())
        self.save_policy()
        p = fixture_profile()
        p.update(data_origin='CONSENTED_REAL', consent={'status': 'PENDING', 'evidence': None})
        with self.assertRaises(Rejected):
            self.work.submit_profile(p)
        p['consent'] = {'status': 'GRANTED', 'evidence': self.evidence()}
        self.work.submit_profile(p)
        self.policy['withdrawn_profile_ids'] = [p['profile_id']]
        self.save_policy()
        with self.assertRaisesRegex(Rejected, 'withdrawn'):
            self.work.collection_gate(p, self.work.policy())

    def test_approval_hash_expiry_and_outside_paths(self):
        for key, value in [('sha256', 'wrong'), ('valid_until', '2000-01-01'), ('path', '../policy.json')]:
            with self.subTest(key=key), self.assertRaises(Rejected):
                e = self.evidence()
                e[key] = value
                self.work.evidence(e)

    def test_packet_has_no_reviews_or_final_label(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        before = self.work.packet(p['profile_id'])
        self.work.submit_review(self.review(p))
        self.assertEqual(before, self.work.packet(p['profile_id']))
        self.assertNotIn('consent', before['evidence'])
        self.assertEqual(before['review_form']['reviewer_ref'], '')
        self.assertFalse(before['review_form']['independent_review'])
        self.assertEqual(before['review_form']['supported_fields'], [])

    def test_incomplete_review_and_ai_attestations_rejected(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for key, value in [('reviewer_ref', ''), ('author_type', 'AI'), ('independent_review', False),
                           ('ai_or_simulated_label_used', True), ('status', 'in_progress'), ('rationale', ''), ('rubric_sha256', 'changed')]:
            with self.subTest(key=key), self.assertRaises(Rejected):
                r = self.review(p)
                r[key] = value
                self.work.submit_review(r)

    def test_review_field_evidence_must_match(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for key, value in [('interest_total', 15), ('observed_subjects', ['physics']), ('academic_rationale', ''), ('preparation_needs', '')]:
            with self.subTest(key=key), self.assertRaises(Rejected):
                r = self.review(p)
                r['field_reviews']['Computing'][key] = value
                self.work.submit_review(r)

    def test_two_reviewers_must_be_distinct(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        self.work.submit_review(self.review(p))
        second = self.review(p, 2)
        second['reviewer_ref'] = 'REV-0001'
        with self.assertRaisesRegex(Rejected, 'distinct'):
            self.work.submit_review(second)

    def test_ties_and_multiple_fields_allowed_without_labels(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for i in [1, 2]:
            self.work.submit_review(self.review(p, i, ['Computing', 'ICT']))
        result = self.resolution(p, 'unresolved')
        result['supported_fields'] = ['Computing', 'ICT']
        self.work.submit_resolution(result)
        self.assertIsNone(self.work.load('resolutions', p['profile_id'])['final_target_field'])

    def test_unresolved_cannot_have_final_label(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for i in [1, 2]:
            self.work.submit_review(self.review(p, i))
        r = self.resolution(p, 'unresolved')
        r['final_target_field'] = 'Computing'
        with self.assertRaisesRegex(Rejected, 'null final'):
            self.work.submit_resolution(r)

    def test_consensus_does_not_hide_disagreement(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        self.work.submit_review(self.review(p, 1, ['Computing']))
        self.work.submit_review(self.review(p, 2, ['ICT']))
        with self.assertRaisesRegex(Rejected, 'Consensus'):
            self.work.submit_resolution(self.resolution(p))
        self.work.submit_resolution(self.resolution(p, 'adjudicated'))

    def test_missing_review_or_same_coordinator_rejected(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        self.work.submit_review(self.review(p))
        with self.assertRaises(OSError):
            self.work.submit_resolution(self.resolution(p))
        self.work.submit_review(self.review(p, 2))
        self.policy['coordinators']['REV-0001'] = self.evidence()
        self.save_policy()
        result = self.resolution(p)
        result['coordinator_ref'] = 'REV-0001'
        with self.assertRaisesRegex(Rejected, 'separate coordinator'):
            self.work.submit_resolution(result)

    def test_export_default_denial_creates_no_csv(self):
        self.ready_case()
        report, _ = self.work.export_plan(self.selection())
        self.assertFalse(report['eligible'])
        self.assertIsNotNone(report['bundle_sha256'])
        with self.assertRaises(Rejected):
            self.work.export(self.selection())
        self.assertEqual(list((self.path / 'exports').rglob('*.csv')), [])

    def test_unresolved_export_rejection(self):
        self.ready_case('unresolved')
        report, _ = self.work.export_plan(self.selection())
        self.assertFalse(report['eligible'])
        self.assertIsNone(report['bundle_sha256'])
        with self.assertRaises(Rejected):
            self.work.export(self.selection())

    def test_fixture_export_exact_feature_whitelist_and_provenance(self):
        self.ready_case()
        self.approve_fixture_export()
        output = self.work.export(self.selection())
        with (output / 'training.csv').open(encoding='utf-8', newline='') as handle:
            reader = csv.DictReader(handle)
            self.assertEqual(reader.fieldnames, FEATURES + ['target_field'])
            rows = list(reader)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['target_field'], 'Computing')
        self.assertEqual(read(output / 'provenance.json')['rows'][0]['data_origin'], 'SYNTHETIC_DEMO')
        self.assertEqual(read(output / 'COMPLETE.json')['training_sha256'], file_hash(output / 'training.csv'))
        with self.assertRaises(FileExistsError):
            self.work.export(self.selection())

    def test_wrong_bundle_or_selection_approval_rejected(self):
        self.ready_case()
        self.approve_fixture_export()
        self.policy['export_approval']['bundle_sha256'] = 'wrong'
        self.save_policy()
        self.assertFalse(self.work.export_plan(self.selection())[0]['eligible'])
        with self.assertRaises(Rejected):
            self.work.export({'dataset_revision': 'DATA-0001', 'profile_ids': ['TEST-0001', 'TEST-0001']})

    def test_nonfeature_evidence_blocks_training_export(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for i in [1, 2]:
            r = self.review(p, i)
            r['relied_on_nonfeature_evidence'] = True
            self.work.submit_review(r)
        self.work.submit_resolution(self.resolution(p))
        report, _ = self.work.export_plan(self.selection())
        self.assertIn('outside proposed predictors', report['errors'][0]['reason'])

    def test_snapshot_tamper_detected_and_overwrite_refused(self):
        self.work.submit_profile(fixture_profile())
        path = self.path / 'profiles/TEST-0001.json'
        value = read(path)
        value['record']['grades']['mathematics'] = 'A+'
        path.write_text(json.dumps(value), encoding='utf-8')
        with self.assertRaisesRegex(Rejected, 'changed'):
            self.work.load('profiles', 'TEST-0001')

    def test_cli_rejection_exit_and_lock_cleanup(self):
        invalid = self.path / 'invalid.json'
        write_new(invalid, profile_template())
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(main(['--workspace', str(self.path), 'submit-profile', str(invalid)]), 2)
        self.assertFalse((self.path / '.write-lock').exists())
        duplicate = self.path / 'duplicate.json'
        duplicate.write_text('{"profile_id":"TEST-0001","profile_id":"TEST-0002"}', encoding='utf-8')
        with self.assertRaisesRegex(Rejected, 'Duplicate JSON'):
            read(duplicate)

    def test_audit_reports_incomplete_workflow_without_approving(self):
        p = fixture_profile()
        p['grades']['science'] = None
        p['missing_evidence']['science'] = 'Not supplied'
        self.work.submit_profile(p)
        report = self.work.audit()
        self.assertTrue(report['valid_record_structure'])
        self.assertEqual(report['cases'][0]['missing_features'], ['science'])
        self.assertEqual(report['cases'][0]['resolution_status'], 'not_recorded')
        self.assertFalse(self.work.policy()['export_enabled'])

    def test_audit_rejects_orphan_records(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.save('reviews', 'REVIEW-0001', self.review(p))
        report = self.work.audit()
        self.assertFalse(report['valid_record_structure'])
        self.assertIn('parent profile', report['errors'][0]['reason'])

    def test_authorized_bundle_still_rejects_later_withdrawal(self):
        self.ready_case()
        self.approve_fixture_export()
        self.policy['withdrawn_profile_ids'] = ['TEST-0001']
        self.save_policy()
        with self.assertRaises(Rejected):
            self.work.export(self.selection())
        self.assertFalse(list((self.path / 'exports').rglob('training.csv')))

    def test_deferred_reviews_cannot_become_resolved_label(self):
        self.setup_review_policy()
        p = fixture_profile()
        self.work.submit_profile(p)
        for i in [1, 2]:
            r = self.review(p, i)
            r['status'] = 'deferred'
            self.work.submit_review(r)
        with self.assertRaisesRegex(Rejected, 'Deferred'):
            self.work.submit_resolution(self.resolution(p))
        self.work.submit_resolution(self.resolution(p, 'deferred'))

    def test_mutating_commands_respect_workspace_lock(self):
        with self.work.locked():
            with self.assertRaisesRegex(Rejected, 'Workspace busy'):
                self.work.submit_profile(fixture_profile())
        self.assertFalse((self.path / '.write-lock').exists())


if __name__ == '__main__':
    unittest.main(verbosity=2)
