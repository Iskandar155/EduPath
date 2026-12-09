"""Validate every generated page and render contact sheets for visual review."""
import json
import re
import subprocess
from pathlib import Path
import pdfplumber
from PIL import Image, ImageDraw

folder = Path('docs/admin-reports')
results = []
for stem in ['programmes-live-en', 'layout-stress-en']:
    source = folder / (stem + '.pdf')
    with pdfplumber.open(source) as pdf:
        texts = []
        for index, page in enumerate(pdf.pages):
            assert abs(page.width - 595.28) < 1 and abs(page.height - 841.89) < 1, 'Not A4'
            text = page.extract_text() or ''
            texts.append(text)
            assert len(text.strip()) > 100, 'Blank or near-empty page'
            assert '(cid:' not in text, 'Unmapped font glyph'
            assert re.search(rf'{index+1}\s*/\s*{len(pdf.pages)}', text), 'Missing page number'
            assert 'Confidential' in text, 'Missing report footer'
            for word in page.extract_words():
                assert word['x0'] >= 42 and word['x1'] <= page.width - 40, 'Horizontal clipping'
                assert word['top'] >= 40 and word['bottom'] <= page.height - 24, 'Vertical clipping'
        whole = '\n'.join(texts)
        if stem.startswith('layout'):
            for n in range(1, 51):
                assert re.search(rf'Layout fixture\s+{n}\b', whole), f'Missing stress row {n}'
        if stem.startswith('programmes'):
            expected = json.loads((folder / 'programme-pdf-expected.json').read_text(encoding='utf-8'))
            normalize = lambda s: re.sub(r'\s+', '', re.sub('[–—−]', '-', str(s)))
            # Extract individual columns so adjacent cells cannot interleave a
            # wrapped programme name during PDF reading-order reconstruction.
            weights = [.13, .43, .11, .18, .15]
            columns = []
            for c in range(5):
                x0 = 44 + sum(weights[:c]) * (595.28-88)
                x1 = x0 + weights[c] * (595.28-88)
                columns.append(normalize('\n'.join(page.crop((x0, 0, x1, page.height)).extract_text() or '' for page in pdf.pages)))
            for row in expected['rows']:
                for c, value in enumerate(row):
                    assert normalize(value) in columns[c], f'Preview value missing from PDF column {c}: {value}'
        assert '"decisionTrace"' not in whole and '"password"' not in whole
        results.append({'file': source.name, 'pages': len(pdf.pages), 'a4': True, 'noBlankPages': True, 'textWithinMargins': True, 'allPageNumbers': True})
    prefix = folder / (stem + '-thumb')
    subprocess.run(['pdftoppm', '-scale-to', '340', '-png', str(source), str(prefix)], check=True)
    thumbs = sorted(folder.glob(stem + '-thumb-*.png'))
    columns = 4
    sheet = Image.new('RGB', (columns * 255, ((len(thumbs)+columns-1)//columns) * 370), '#e2e8f0')
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(thumbs):
        with Image.open(name) as im:
            im.thumbnail((245, 340))
            x, y = (i % columns) * 255 + 5, (i // columns) * 370 + 5
            sheet.paste(im, (x, y))
            draw.text((x+5, y+344), f'Page {i+1}', fill='black')
    sheet.save(folder / (stem + '-contact-sheet.png'))
(folder / 'pdf-validation.json').write_text(json.dumps({'passed': True, 'files': results}, indent=2), encoding='utf-8')
print(json.dumps({'passed': True, 'files': results}))
