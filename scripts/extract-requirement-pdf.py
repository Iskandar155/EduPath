"""Read-only PDF text extraction. stdout only; never marks data verified/imports it.
Usage: python scripts/extract-requirement-pdf.py official.pdf --pages 40,42
Image-only pages need visual/manual review (no fabricated OCR or inferred rules).
"""
import argparse
import hashlib
import json
from pathlib import Path
from pypdf import PdfReader

parser = argparse.ArgumentParser()
parser.add_argument('pdf')
parser.add_argument('--pages', required=True, help='Comma-separated one-based pages')
args = parser.parse_args()
path = Path(args.pdf)
if path.stat().st_size > 50 * 1024 * 1024:
    raise SystemExit('PDF exceeds 50 MB; split the official document before review.')
data = path.read_bytes()
if not data.startswith(b'%PDF-'):
    raise SystemExit('Not a PDF. The source may have returned an error/HTML page.')
reader = PdfReader(path)
rows = []
for number in map(int, args.pages.split(',')):
    if number < 1 or number > len(reader.pages):
        raise SystemExit('Page outside document range')
    text = reader.pages[number - 1].extract_text() or ''
    rows.append({'page': number, 'text': text, 'status': 'MANUAL_REVIEW_REQUIRED' if text.strip() else 'IMAGE_ONLY_VISUAL_REVIEW_REQUIRED'})
print(json.dumps({'sha256': hashlib.sha256(data).hexdigest(), 'pages': rows, 'databaseWrites': 0}, ensure_ascii=True, indent=2))
