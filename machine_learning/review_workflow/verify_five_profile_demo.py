"""Read-only validation of the separate AI demonstration; no model/DB access."""
import csv
import hashlib
import json
import posixpath
import re
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ML = HERE.parent
OUT = HERE / 'outputs/ai-assisted-five-profiles-2026-12-05'
NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
FIELDS = ['Computing', 'ICT', 'Business', 'Accounting', 'Engineering']
SUBJECTS = ['mathematics', 'science', 'english', 'bahasa_melayu', 'history']


class DemoTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (ML / 'dataset/EduPath_100_Profiles_Unlabelled.csv').open(encoding='utf-8-sig', newline='') as file:
            cls.source = list(csv.DictReader(file))
        cls.demo = json.loads((OUT / 'demonstration.json').read_text(encoding='utf-8'))
        cls.manifest = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8'))
        cls.cells = {}
        cls.formulas = []
        cls.errors = []
        with ZipFile(OUT / 'EduPath_Five_Profiles_AI_Demonstration.xlsx') as archive:
            strings = []
            if 'xl/sharedStrings.xml' in archive.namelist():
                strings = [''.join(x.itertext()) for x in ET.fromstring(archive.read('xl/sharedStrings.xml'))]
            rels = {x.attrib['Id']: x.attrib['Target'] for x in ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))}
            for sheet in ET.fromstring(archive.read('xl/workbook.xml')).find('s:sheets', NS):
                target = rels[sheet.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']]
                filename = target.lstrip('/') if target.startswith('/') else posixpath.normpath('xl/' + target)
                cells = {}
                for cell in ET.fromstring(archive.read(filename)).findall('.//s:sheetData/s:row/s:c', NS):
                    kind = cell.attrib.get('t')
                    val = cell.find('s:v', NS)
                    value = '' if val is None else val.text or ''
                    if kind == 's':
                        value = strings[int(value)]
                    elif kind == 'inlineStr':
                        value = ''.join(cell.find('s:is', NS).itertext())
                    cells[cell.attrib['r']] = value
                    if kind == 'e':
                        cls.errors.append(value)
                    if cell.find('s:f', NS) is not None:
                        cls.formulas.append(cell.attrib['r'])
                cls.cells[sheet.attrib['name']] = cells

    def value(self, sheet, address):
        return self.cells[sheet].get(address, '')

    def test_original_files_preserved(self):
        before = self.manifest['protected_files_before']
        self.assertEqual(before, self.manifest['protected_files_after'])
        self.assertEqual(hashlib.sha256((OUT / 'EduPath_Five_Profiles_AI_Demonstration.xlsx').read_bytes()).hexdigest(), self.manifest['workbook_sha256'])
        for filename, expected in before.items():
            with self.subTest(filename=filename):
                self.assertEqual(hashlib.sha256((ML / filename).read_bytes()).hexdigest(), expected)
        self.assertEqual(len(self.source), 100)
        self.assertTrue(all(not p['target_field'] and not p['reviewer_id'] for p in self.source))

    def test_exact_five_profiles_and_evidence(self):
        self.assertEqual(list(self.cells), ['Case Review', 'Field Review', 'Resolution', 'Evidence', 'How to Use'])
        self.assertEqual([p['profile_id'] for p in self.demo['profiles']], [p['profile_id'] for p in self.source[:5]])
        for row, source in enumerate(self.source[:5], 8):
            expected = [source['profile_id']] + [source[s] for s in SUBJECTS] + [source['interest_' + f.lower()] for f in FIELDS] + [source['data_origin']]
            self.assertEqual([self.value('Evidence', f'{c}{row}') for c in 'ABCDEFGHIJKL'], expected)
        for sheet, count in [('Case Review', 5), ('Evidence', 5), ('Field Review', 25), ('Resolution', 5)]:
            ids = [v for k, v in self.cells[sheet].items() if re.fullmatch(r'A\d+', k) and v.startswith('DEMO-')]
            self.assertEqual(len(ids), count)

    def test_all_field_entries_and_interest_scores(self):
        for index, source in enumerate(self.source[:5]):
            for offset, field in enumerate(FIELDS):
                row = 8 + index * 5 + offset
                self.assertEqual(self.value('Field Review', f'A{row}'), source['profile_id'])
                self.assertEqual(self.value('Field Review', f'B{row}'), field)
                self.assertEqual(float(self.value('Field Review', f'E{row}')), int(source['interest_' + field.lower()]))
                for col in 'CFH':
                    self.assertTrue(self.value('Field Review', f'{col}{row}').startswith('AI illustration:'))
                for col in 'DG':
                    self.assertTrue(self.value('Field Review', f'{col}{row}').startswith('AI example:'))

    def test_reviewers_approvals_targets_blank(self):
        for cell in ['B4', 'E4', 'H4']:
            self.assertEqual(self.value('Case Review', cell), '')
        for row in range(8, 13):
            for col in 'GH':
                self.assertEqual(self.value('Case Review', f'{col}{row}'), '')
            for col in 'BCDEFGHIJKL':
                self.assertEqual(self.value('Resolution', f'{col}{row}'), '')
        for profile in self.demo['profiles']:
            for key in ['reviewer_id', 'review_status', 'approval', 'proposed_field', 'final_target_field']:
                self.assertIsNone(profile[key])
            self.assertFalse(profile['training_eligible'])
            self.assertFalse(profile['independent_review'])

    def test_provenance_and_case_explanations(self):
        for row in range(8, 13):
            for col in 'BCDEF':
                self.assertTrue(self.value('Case Review', f'{col}{row}').startswith('AI illustration:'))
        for sheet, end in [('Case Review', 13), ('Field Review', 33)]:
            for row in range(8, end):
                self.assertIn('NOT AN INDEPENDENT HUMAN REVIEW', self.value(sheet, f'I{row}'))
        for profile in self.demo['profiles']:
            self.assertEqual(profile['provenance'], 'ILLUSTRATIVE_AI_ASSISTED_NOT_INDEPENDENT_HUMAN_REVIEW')

    def test_json_evidence_and_cited_grades(self):
        names = dict(zip(['Mathematics', 'Science', 'English', 'Bahasa Melayu', 'History'], SUBJECTS))
        pattern = r'\b(Mathematics|Science|English|Bahasa Melayu|History) (A\+|A-|A|B\+|B|C\+|C|D|E|F)(?![\w+-])'
        for source, profile in zip(self.source, self.demo['profiles']):
            self.assertEqual(profile['academic_source'], {s: source[s] for s in SUBJECTS})
            self.assertEqual(profile['interest_source'], {f: int(source['interest_' + f.lower()]) for f in FIELDS})
            for subject, grade in re.findall(pattern, json.dumps(profile)):
                self.assertEqual(grade, source[names[subject]], (source['profile_id'], subject, grade))
            scores = profile['interest_source']
            self.assertEqual(set(profile['leading_expressed_interests']), {f for f in FIELDS if scores[f] == max(scores.values())})

    def test_no_formula_or_error_cells(self):
        self.assertEqual(self.formulas, [])
        self.assertEqual(self.errors, [])
        guide = ' '.join(self.cells['How to Use'].values())
        self.assertIn('two reviewers', guide)
        self.assertIn('Unresolved/deferred cases retain blank targets', guide)


if __name__ == '__main__':
    unittest.main(verbosity=2)
