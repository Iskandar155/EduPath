"""Offline structural/provenance tests; passing is NOT expert approval."""
import copy
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import build_pilot as pilot

class PilotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.definition = pilot.read(pilot.ROOT / 'pilot_definition.json')
        cls.original = pilot.read(pilot.CATALOGUE)
        cls.result = pilot.assemble()

    def test_five_existing_fields_and_identity(self):
        self.assertEqual({m['identity']['field'] for m in self.result['mappings']},
                         {'COMPUTING', 'ICT', 'BUSINESS_STUDIES', 'ACCOUNTING', 'ENGINEERING'})
        original = {m['mappingKey']: m for m in self.original['mappings']}
        self.assertEqual(len(self.result['mappings']), 5)
        for m in self.result['mappings']:
            self.assertEqual(m['identity'], original[m['mappingKey']]['identity'])
            self.assertEqual(m['originalEvidenceHash'], original[m['mappingKey']]['evidenceHash'])
            self.assertIn(m['identity']['university'], {'UiTM', 'UTM', 'UTHM', 'UPSI'})

    def test_wrong_offering_rejected(self):
        d = copy.deepcopy(self.definition)
        d['courses'][0]['offeringId'] = d['courses'][1]['offeringId']
        with self.assertRaises(KeyError):
            pilot.assemble(definition=d)

    def test_field_mismatch_rejected(self):
        d = copy.deepcopy(self.definition)
        d['courses'][0]['field'] = 'ICT'
        with self.assertRaises(ValueError):
            pilot.assemble(definition=d)

    def test_duplicates_rejected(self):
        d = copy.deepcopy(self.definition)
        d['courses'].append(copy.deepcopy(d['courses'][0]))
        with self.assertRaises(ValueError):
            pilot.assemble(definition=d)

    def test_source_provenance_and_actual_capture(self):
        for src in self.result['sources']:
            self.assertTrue(src['requestedUrl'].startswith('https://'))
            self.assertTrue(src['locator'])
            self.assertTrue(src['documentPeriod'])
            self.assertTrue(src['limitation'])
            self.assertEqual(src['status'], 'FETCHED')
            path = pilot.CAPTURE / src['file']
            self.assertEqual(pilot.digest(path), src['sha256'])
            if src['format'] == 'PDF':
                self.assertTrue(path.read_bytes().startswith(b'%PDF'))

    def test_missing_or_changed_capture_rejected(self):
        records = pilot.read(pilot.CAPTURE / 'capture.json')
        records[0]['sha256'] = '0' * 64
        with self.assertRaises(ValueError):
            pilot.assemble(captures=records)
        records[0]['status'] = 'FAILED'
        with self.assertRaises(ValueError):
            pilot.assemble(captures=records)

    def test_candidates_require_both_curricula(self):
        d = copy.deepcopy(self.definition)
        d['courses'][1]['proposals'][0]['references'] = ['uthm-ict']
        with self.assertRaises(ValueError):
            pilot.assemble(definition=d)

    def test_unknowns_and_no_fabricated_labels(self):
        rows = [s for m in self.result['mappings'] for s in m['subjects']]
        self.assertEqual(len(rows), 60)
        self.assertEqual(sum(r['evidenceStatus'] == 'EVIDENCE_SUPPORTED_CANDIDATE' for r in rows), 5)
        for row in rows:
            self.assertEqual(row['relevance'], 'UNKNOWN')
            self.assertEqual(row['humanReviewStatus'], 'PENDING')
            self.assertIsNone(row['reviewRef'])
            self.assertTrue(row['missingEvidence'])
            for forbidden in ['target_field', 'weight', 'minimumGrade', 'readinessScore', 'approvalRef']:
                self.assertNotIn(forbidden, row)

    def test_missing_core_and_optional_subjects_remain_unknown(self):
        for m in self.result['mappings']:
            rows = {s['subjectCode']: s for s in m['subjects']}
            for code in ['BI', 'BM', 'HIST', 'DT', 'ADDMATH']:
                self.assertEqual(rows[code]['relevance'], 'UNKNOWN')
                self.assertEqual(rows[code]['evidenceStatus'], 'INSUFFICIENT_EVIDENCE')

    def test_computing_ambiguity_not_silently_resolved(self):
        m = next(m for m in self.result['mappings'] if m['identity']['field'] == 'COMPUTING')
        self.assertTrue(all(s['evidenceStatus'] == 'INSUFFICIENT_EVIDENCE' for s in m['subjects']))
        self.assertEqual(self.result['conflictRegister'][0]['programmeId'], 413)

    def test_separate_output_blank_human_worksheet_and_no_overwrite(self):
        before = pilot.digest(pilot.CATALOGUE)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'review'
            pilot.write_outputs(out)
            sheet = pilot.read(out / 'review-worksheet.json')
            self.assertEqual(len(sheet['rows']), 60)
            for row in sheet['rows']:
                self.assertEqual(len(row['reviews']), 2)
                for review in row['reviews']:
                    self.assertTrue(all(v is None for v in review.values()))
                self.assertTrue(all(v is None for v in row['resolution'].values()))
            saved = (out / 'proposed-mapping.json').read_bytes()
            with self.assertRaises(FileExistsError):
                pilot.write_outputs(out)
            self.assertEqual(saved, (out / 'proposed-mapping.json').read_bytes())
        self.assertEqual(before, pilot.digest(pilot.CATALOGUE))

    def test_original_unknown_snapshot_preserved(self):
        audit = pilot.read(pilot.ROOT / 'review-2026-12-08/audit.json')
        self.assertEqual(audit['baselineSnapshotSha256'], pilot.digest(pilot.CATALOGUE))
        self.assertEqual(len(self.original['mappings']), 349)
        for m in self.original['mappings']:
            self.assertTrue(all(s['relevance'] == 'UNKNOWN' for s in m['subjects']))

    def test_build_does_not_change_production_or_previous_research(self):
        repo = pilot.ROOT.parent.parent
        def protected():
            result = {}
            for folder in ['src', 'server', 'shared', 'prisma', 'machine_learning']:
                for path in (repo / folder).rglob('*'):
                    if not path.is_file() or pilot.ROOT in path.parents:
                        continue
                    if any(s in path.parts for s in ['.venv', '__pycache__', 'node_modules']):
                        continue
                    result[str(path.relative_to(repo))] = pilot.digest(path)
            for name in ['package.json', 'package-lock.json', 'vite.config.js']:
                path = repo / name
                if path.exists():
                    result[name] = pilot.digest(path)
            return result
        before = protected()
        with tempfile.TemporaryDirectory() as tmp:
            pilot.write_outputs(Path(tmp) / 'pilot')
        self.assertEqual(before, protected())

    def test_draft_contract_is_not_phase4a_training_contract(self):
        self.assertEqual(self.result['purpose'], 'RESEARCH_ONLY_NOT_TRAINING')
        self.assertEqual(self.result['status'], 'DRAFT_PENDING_HUMAN_REVIEW')
        self.assertNotIn('students', self.result)
        self.assertNotIn('labels', self.result)
        self.assertTrue(all(m['identity']['campus'] is None for m in self.result['mappings'] if m['identity']['university'] in {'UTM','UTHM'}))

if __name__ == '__main__':
    unittest.main()
