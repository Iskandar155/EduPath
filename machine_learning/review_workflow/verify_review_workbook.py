"""Verify the generated BLANK template, not later completed reviews. Read-only.

Uses only Python's standard library to inspect the saved XLSX ZIP/XML and source
CSV. No Excel rewriting, database access, label generation or model training.
"""
import csv
import hashlib
import json
import posixpath
import unittest
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
ML = HERE.parent
OUTPUT = HERE / 'outputs/dataset-review-2026-12-04'
NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
FIELDS = ['Computing', 'ICT', 'Business', 'Accounting', 'Engineering']
SUBJECTS = ['mathematics', 'science', 'english', 'bahasa_melayu', 'history']


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class WorkbookTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (ML / 'dataset/EduPath_100_Profiles_Unlabelled.csv').open(encoding='utf-8-sig', newline='') as handle:
            cls.source = list(csv.DictReader(handle))
        cls.manifest = json.loads((OUTPUT / 'manifest.json').read_text())
        cls.sheets = {}
        cls.cells = {}
        with ZipFile(OUTPUT / 'EduPath_Dataset_Review.xlsx') as archive:
            strings = []
            if 'xl/sharedStrings.xml' in archive.namelist():
                strings = [''.join(si.itertext()) for si in ET.fromstring(archive.read('xl/sharedStrings.xml'))]
            relationships = {r.attrib['Id']: r.attrib['Target'] for r in
                             ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))}
            root = ET.fromstring(archive.read('xl/workbook.xml'))
            for sheet in root.find('s:sheets', NS):
                target = relationships[sheet.attrib[REL]]
                filename = target.lstrip('/') if target.startswith('/') else posixpath.normpath('xl/' + target)
                tree = ET.fromstring(archive.read(filename))
                name = sheet.attrib['name']
                cls.sheets[name] = tree
                cells = {}
                for cell in tree.findall('.//s:sheetData/s:row/s:c', NS):
                    kind = cell.attrib.get('t')
                    value = cell.find('s:v', NS)
                    content = '' if value is None else value.text or ''
                    if kind == 's':
                        content = strings[int(content)]
                    elif kind == 'inlineStr':
                        content = ''.join(cell.find('s:is', NS).itertext())
                    formula = cell.find('s:f', NS)
                    cells[cell.attrib['r']] = {'value': content, 'type': kind,
                                               'formula': formula.text if formula is not None else None}
                cls.cells[name] = cells

    def value(self, sheet, cell):
        return self.cells[sheet].get(cell, {}).get('value', '')

    def test_all_original_ml_files_preserved(self):
        self.assertEqual(self.manifest['original_files_sha256_before'], self.manifest['original_files_sha256_after'])
        for relative, expected in self.manifest['original_files_sha256_before'].items():
            with self.subTest(path=relative):
                self.assertEqual(digest(ML / relative), expected)
        self.assertEqual(digest(OUTPUT / 'EduPath_Dataset_Review.xlsx'), self.manifest['workbook_sha256'])

    def test_all_100_source_profiles_and_separate_evidence(self):
        self.assertEqual(len(self.source), 100)
        self.assertEqual(list(self.sheets), ['Case Review', 'Field Review', 'Resolution', 'Evidence', 'Examples'])
        for i, row in enumerate(self.source, 8):
            self.assertEqual(self.value('Evidence', f'A{i}'), row['profile_id'])
            self.assertEqual(row['target_field'], '')
            for column, subject in zip('BCDEF', SUBJECTS):
                self.assertEqual(self.value('Evidence', f'{column}{i}'), row[subject])
            for column, field in zip('GHIJK', FIELDS):
                cell = self.cells['Evidence'][f'{column}{i}']
                self.assertNotIn(cell['type'], ['s', 'inlineStr'])
                self.assertEqual(float(cell['value']), int(row['interest_' + field.lower()]))
            self.assertEqual(self.value('Evidence', f'L{i}'), 'SYNTHETIC_DEMO_NOT_REAL')

    def test_500_field_slots_and_exact_lookup_values(self):
        for index, row in enumerate(self.source):
            for offset, field in enumerate(FIELDS):
                r = 8 + index * 5 + offset
                self.assertEqual(self.value('Field Review', f'A{r}'), row['profile_id'])
                self.assertEqual(self.value('Field Review', f'B{r}'), field)
                score = self.cells['Field Review'][f'E{r}']
                self.assertEqual(float(score['value']), int(row['interest_' + field.lower()]))
                self.assertIn(f'VLOOKUP(A{r}', score['formula'])
                self.assertIn(f'MATCH(B{r}', score['formula'])
                self.assertIn('FALSE', score['formula'])
                for column in 'CDFGH':
                    self.assertEqual(self.value('Field Review', f'{column}{r}'), '')

    def test_all_human_decisions_and_identities_blank(self):
        for cell in ['B4', 'E4', 'H4']:
            self.assertEqual(self.value('Case Review', cell), '')
        for i, row in enumerate(self.source, 8):
            self.assertEqual(self.value('Case Review', f'A{i}'), row['profile_id'])
            self.assertEqual(self.value('Case Review', f'H{i}'), 'pending')
            for column in 'BCDEFG':
                self.assertEqual(self.value('Case Review', f'{column}{i}'), '')
            self.assertEqual(self.value('Resolution', f'A{i}'), row['profile_id'])
            self.assertEqual(self.value('Resolution', f'D{i}'), 'pending')
            for column in 'BCEFGHIJKL':
                self.assertEqual(self.value('Resolution', f'{column}{i}'), '')

    def test_no_automatic_labels_or_formula_errors(self):
        formulas = []
        for name, cells in self.cells.items():
            for address, cell in cells.items():
                self.assertNotEqual(cell['type'], 'e', (name, address, cell['value']))
                if cell['formula']:
                    formulas.append((name, address))
                    self.assertEqual(name, 'Field Review')
                    self.assertTrue(address.startswith('E'))
        self.assertEqual(len(formulas), 500)
        self.assertEqual(self.manifest['generated_final_labels'], 0)
        self.assertEqual(self.manifest['generated_reviewer_identities'], 0)
        self.assertFalse(self.manifest['retraining_performed'])

    def test_dropdowns_filters_and_frozen_identifiers(self):
        expected = {'Case Review': ['G8:G107', 'H8:H107'],
                    'Field Review': ['D8:D507', 'G8:G507'],
                    'Resolution': ['D8:D107', 'F8:F107']}
        for name, ranges in expected.items():
            validators = self.sheets[name].findall('.//s:dataValidation', NS)
            self.assertEqual({v.attrib['sqref'] for v in validators}, set(ranges))
            self.assertTrue(all(v.attrib['type'] == 'list' for v in validators))
        for name in ['Case Review', 'Field Review', 'Resolution', 'Evidence']:
            pane = self.sheets[name].find('.//s:pane', NS)
            self.assertIsNotNone(pane)
            self.assertEqual(float(pane.attrib.get('xSplit', '0')), 1)
            self.assertEqual(float(pane.attrib.get('ySplit', '0')), 7)
            self.assertIsNotNone(self.sheets[name].find('s:tableParts', NS))

    def test_examples_use_real_synthetic_source_values_without_labels(self):
        for start, identifier in zip([7, 16, 25], ['DEMO-006', 'DEMO-014', 'DEMO-017']):
            source = next(row for row in self.source if row['profile_id'] == identifier)
            self.assertEqual(self.value('Examples', f'A{start}'), identifier)
            self.assertEqual(self.value('Examples', f'B{start + 1}'),
                             '; '.join(f'{subject}: {source[subject]}' for subject in SUBJECTS))
            self.assertEqual(self.value('Examples', f'B{start + 2}'),
                             '; '.join(f'{field}: {source["interest_" + field.lower()]}' for field in FIELDS))
            self.assertEqual(self.value('Examples', f'B{start + 6}'), 'Not assigned — example only')
        self.assertEqual(self.manifest['example_exposed_profiles'], ['DEMO-006', 'DEMO-014', 'DEMO-017'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
