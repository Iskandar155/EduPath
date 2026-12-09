"""Read-only research index; raw text is NOT verified admission logic."""
import json, re, hashlib
from pathlib import Path
from pypdf import PdfReader
path = Path('tmp/pdfs/uthm-book-2026.pdf')
data = path.read_bytes()
assert hashlib.sha256(data).hexdigest() == '5e59a19df7daeb41d9bedf7a51d75ee20b513b895e5c015d43e48ed47faa4d1b'
reader = PdfReader(path)
pages = [{'page': i + 1, 'text': p.extract_text() or ''} for i, p in enumerate(reader.pages)]
rows = []
for page in pages[5:11]:
    text = re.sub(r'\s+', ' ', page['text'])
    for m in re.finditer(r'(D[A-Z]{2})\s*/\s*(UB\d{7})', text):
        before = text[:m.start()]
        name = re.search(r'(DIPLOMA (?:KEJURUTERAAN|TEKNOLOGI|SAINS)[^/]*?)\s*$', before)
        if name:
            # Start at the nearest numbered diploma row, not a prior table title.
            official = re.split(r'\d+\.\s*', before)[-1].strip()
            rows.append({'internalCode': m[1], 'officialCode': m[2], 'name': official, 'level': 'DIPLOMA', 'page': page['page']})
    for m in re.finditer(r'(B[A-Z]{2})\s*/\s*(UB\d{7})\s+(SARJANA MUDA.*?)' r'(?=\s+B[A-Z]{2}\s*/|\s+FAKULTI |\s+SENARAI |\s+\* Penawaran|$)', text):
        rows.append({'internalCode': m[1], 'officialCode': m[2], 'name': m[3].strip(), 'level': 'BACHELOR_DEGREE', 'page': page['page']})
assert len({r['officialCode'] for r in rows}) == len(rows)
for r in rows:
    r['requirementCandidatePages'] = [p['page'] for p in pages[11:123] if r['officialCode'] in p['text'] or re.search(r'\b' + r['internalCode'] + r'\b', p['text'])]
report = {'source': 'https://amo.uthm.edu.my/images/UPKP/2026/BUKU%20-%20Syarat%20Kemasukan%20Penuh%20V3_.pdf',
          'sourceHash': hashlib.sha256(data).hexdigest(), 'sourcePages': len(pages), 'session': None,
          'availabilityCaveat': 'Offerings are subject to the semester specified by each faculty (printed p.8).',
          'rows': rows, 'unreviewedRequirementPages': pages[11:123]}
Path('docs/uthm-book-research-index.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'programmes': len(rows), 'diploma': sum(r['level'] == 'DIPLOMA' for r in rows), 'bachelor': sum(r['level'] == 'BACHELOR_DEGREE' for r in rows), 'databaseWrites': 0}))
