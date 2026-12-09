"""Read-only source extraction. Retain physical cells, pages and text; no admissions inference."""
import json, hashlib, logging
from pathlib import Path
import pdfplumber
logging.disable(logging.CRITICAL)
root=Path('tmp/bulk-completion-2026-11-07')
files=sorted(set(Path('tmp/pdfs').glob('*.pdf')) | set(Path('tmp/course-completion').glob('*.pdf')) | set(root.glob('*.pdf')))
inventory=[]
for file in files:
    raw=file.read_bytes(); entry={'file':file.as_posix(),'sha256':hashlib.sha256(raw).hexdigest()}
    if not raw.startswith(b'%PDF-'):
        inventory.append({**entry,'error':'Not PDF: returned HTML or inaccessible source'});continue
    output=root/(file.stem+'-extracted.json')
    if output.exists():
        saved=json.loads(output.read_text(encoding='utf8'))
        if saved['sha256']==entry['sha256']:
            inventory.append({**entry,'pages':len(saved['pages']),'extracted':output.as_posix(),'imageOnlyPages':[p['page'] for p in saved['pages'] if len(p['text'].strip())<30]});continue
    with pdfplumber.open(file) as doc:
        pages=[]
        for number,p in enumerate(doc.pages,1):
            tables=p.find_tables();selected=[]
            for t in sorted(tables,key=lambda t:-(t.bbox[2]-t.bbox[0])*(t.bbox[3]-t.bbox[1])):
                if any(t.bbox[0]>=q['bbox'][0] and t.bbox[1]>=q['bbox'][1] and t.bbox[2]<=q['bbox'][2] and t.bbox[3]<=q['bbox'][3] for q in selected):continue
                cells=[{'bbox':b,'text':p.crop(b,strict=False).extract_text(x_tolerance=1.5) or ''} for b in t.cells]
                selected.append({'bbox':t.bbox,'rows':t.extract(x_tolerance=1.5),'cells':cells})
            pages.append({'page':number,'width':p.width,'height':p.height,'text':p.extract_text(x_tolerance=1.5) or '', 'tables':selected})
        output.write_text(json.dumps({**entry,'pages':pages},ensure_ascii=False,indent=2),encoding='utf8')
        inventory.append({**entry,'pages':len(pages),'extracted':output.as_posix(),'imageOnlyPages':[p['page'] for p in pages if len(p['text'].strip())<30]})
    print(file.as_posix(),len(pages),flush=True)
(root/'pdf-inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),encoding='utf8')
