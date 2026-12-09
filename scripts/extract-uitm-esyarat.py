import json,logging
from pathlib import Path
import pdfplumber
logging.disable(logging.CRITICAL)
root=Path('tmp/uitm-esyarat-2026-11-08')
downloads=json.loads(Path('docs/uitm-esyarat-2026-11-08/downloads.json').read_text(encoding='utf8'))
def success(r):
    if r.get('file'):yield r
    if r.get('recoveredAttempt'):yield from success(r['recoveredAttempt'])
    if r.get('publicAttempt'):yield from success(r['publicAttempt'])
    for a in r.get('legacyAttempts',[]):yield from success(a)
records=[]
for entry in downloads:
    docs=list(success(entry))
    if not docs:continue
    item=docs[0];out=root/(Path(item['file']).stem+'-extracted.json')
    if out.exists():
        data=json.loads(out.read_text(encoding='utf8'))
    else:
        data={**item,'codes':entry['codes'],'pages':[]}
        with pdfplumber.open(item['file']) as doc:
            for n,page in enumerate(doc.pages,1):
                tables=[]
                for t in page.find_tables():
                    tables.append({'bbox':t.bbox,'rows':t.extract(),'cells':[{'bbox':b,'text':page.crop(b,strict=False).extract_text() or ''} for b in t.cells]})
                data['pages'].append({'page':n,'width':page.width,'height':page.height,'text':page.extract_text() or '','tables':tables})
        out.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    records.append({'file':item['file'],'extracted':out.as_posix(),'codes':entry['codes'],'pages':len(data['pages']),'imageOnlyPages':[p['page'] for p in data['pages'] if len(p['text'].strip())<50]})
    if len(records)%20==0:print('Extracted',len(records),flush=True)
(root/'extraction-index.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
print('Complete',len(records), 'documents',sum(r['pages'] for r in records),'pages',flush=True)
