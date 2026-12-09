"""Extract actual source PDFs; retain full text and programme-specific table cells."""
import json, hashlib
from pathlib import Path
import pdfplumber
from pypdf import PdfReader
root=Path('tmp/bulk-completion-2026-11-07')
source=root/'utm-guidebook-2025.pdf'
reader=PdfReader(source)
pages=[{'page':i+1,'text':p.extract_text()} for i,p in enumerate(reader.pages)]
with pdfplumber.open(source) as pdf:
    for row in pages:
        if 'Study Duration' in row['text'] and 'Programme Name' in row['text']:
            p=pdf.pages[row['page']-1]
            row['tables']=p.extract_tables()
            p.to_image(resolution=95).save(root/f"utm-spec-{row['page']}.png")
            print(row['page'],row['text'][:2400],flush=True)
output={'file':source.as_posix(),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'pages':pages}
(root/'utm-guidebook-2025-extracted.json').write_text(json.dumps(output,ensure_ascii=False,indent=2),encoding='utf8')
