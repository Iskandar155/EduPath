"""Preserve source route text, including shared cells, without synthesising eligibility rules."""
import json,re,hashlib,logging
import pdfplumber
logging.disable(logging.CRITICAL)
from pathlib import Path
root=Path('tmp/bulk-completion-2026-11-07')
def read(name):return json.loads((root/name).read_text(encoding='utf8'))
def routes(label):
    s=label.upper()
    if 'STPM' in s:return ['STPM']
    if 'STAM' in s:return ['STAM']
    if 'MATRIKULASI' in s:return ['MATRICULATION','FOUNDATION']
    if 'FOUNDATION' in s or 'ASASI' in s:return ['FOUNDATION']
    if 'DIPLOMA' in s and not re.search(r'DVM|VOKASIONAL|DKM|DLKM',s):return ['DIPLOMA']
    if re.search(r'APEL|DVM|VOKASIONAL|DKM|DLKM|LEVEL|AUSMAT|IBD|KELAYAKAN SETARAF',s):return ['OTHER']
    return []
data=read('utm-requirements-extracted.json');records=[];last_codes=[];last_page=0
for p in data['pages']:
    if p['page']<24:continue
    ts=[t for t in p['tables'] if 'FAKULTI' in str(t['rows'][:2])]
    if not ts:continue
    t=ts[0];rows=t['rows'];body=next((i for i,r in enumerate(rows) if re.search(r'UT\d{7}',r[0] or '')),None)
    if body is None:
        if p['page']!=last_page+1:continue
        body=next((i for i,r in enumerate(rows) if any(len(c or '')>100 for c in r)),None)
        if body is None:continue
        codes=last_codes;identity='Continuation from previous page'
    else:
        identity=rows[body][0];codes=re.findall(r'UT\d{7}',identity)
        # Printed typo is explicitly isolated; do not attach AI criteria to Industrial Design.
        if p['page'] in [141,142,143]:codes=['UT6481007']
        last_codes=codes
    last_page=p['page']
    for col in range(1,len(rows[0])):
        label=' '.join((r[col] or '') for r in rows[:body]).strip()
        parts=[]
        def emit():
            text='\n\n'.join(parts).strip()
            if len(text)<80 or text=='TIDAK DITAWARKAN':return
            for code in codes:
                for route in routes(label):records.append({'provider':'UTM','code':code,'route':route,'label':label,'page':p['page'],'text':text,'identity':identity,'sourceFile':data['file'],'sourceHash':data['sha256']})
        for row in rows[body:]:
            text=row[col] or ''
            if re.fullmatch(r'\s*(?:LEPASAN\s+)?APEL\.?\s*A\s*',text,re.I):emit();parts=[];label=text
            elif text.strip():parts.append(text)
        emit()
(root/'utm-route-blocks.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
print('UTM blocks',len(records),'codes',len(set(r['code'] for r in records)))

# UPSI uses purple table borders plus black text-box rectangles. Restrict geometry
# to the actual purple borders so the text boxes cannot split/merge route cells.
upsi=[];identities=[];review=[]
for file in sorted(Path('tmp/course-completion').glob('upsi-F*.pdf')):
    sha=hashlib.sha256(file.read_bytes()).hexdigest()
    with pdfplumber.open(file) as doc:
        for number,page in enumerate(doc.pages,1):
            filtered=page.filter(lambda o:o['object_type']=='char' or o.get('non_stroking_color')==(0.439216,0.188235,0.627451))
            for table in filtered.find_tables():
                cells=[{'bbox':b,'text':page.crop(b,strict=False).extract_text(x_tolerance=1.5) or ''} for b in table.cells]
                ids=[c for c in cells if c['bbox'][0]<170 and c['bbox'][2]-c['bbox'][0]<150 and re.search(r'UA\d{7}',c['text'])]
                for identity in ids:
                    ib=identity['bbox'];codes=re.findall(r'UA\d{7}',identity['text'])
                    identities.append({'provider':'UPSI','codes':codes,'page':number,'text':identity['text'],'bbox':ib,'file':file.as_posix(),'sha256':sha})
                    headers=[c for c in cells if c['bbox'][0]>=ib[2]-1 and re.search('Kelayakan.*?Minimum',c['text'],re.S|re.I) and routes(c['text'])]
                    for h in headers:
                        hb=h['bbox'];center=(hb[0]+hb[2])/2
                        next_header=min([c['bbox'][1] for c in headers if c['bbox'][1]>hb[3]+1 and c['bbox'][0]<center<c['bbox'][2]] or [table.bbox[3]])
                        top=max(hb[3],ib[1]);bottom=min(next_header,ib[3])
                        if top>=bottom:continue
                        body=sorted([c for c in cells if c['bbox'][0]<=center<=c['bbox'][2] and c['bbox'][0]>=ib[2]-1 and c['bbox'][1]>=hb[3]-1 and c['bbox'][1]<bottom-1 and c['bbox'][3]>top+1 and c not in headers],key=lambda c:c['bbox'][1])
                        text='\n\n'.join(c['text'].strip() for c in body if c['text'].strip())
                        if len(text)<60:continue
                        for code in codes:
                            for route in routes(h['text']):upsi.append({'provider':'UPSI','code':code,'route':route,'label':h['text'].replace('\n',' '),'page':number,'text':text,'identity':identity['text'],'sourceFile':file.as_posix(),'sourceHash':sha,'cells':[c['bbox'] for c in body]})
                if ids:review.append({'file':file.as_posix(),'page':number,'codes':[code for i in ids for code in re.findall(r'UA\d{7}',i['text'])]})
(root/'upsi-route-blocks.json').write_text(json.dumps(upsi,ensure_ascii=False,indent=2),encoding='utf8')
(root/'upsi-programme-identities.json').write_text(json.dumps(identities,ensure_ascii=False,indent=2),encoding='utf8')
(root/'upsi-review-pages.json').write_text(json.dumps(review,ensure_ascii=False,indent=2),encoding='utf8')
print('UPSI blocks',len(upsi),'codes',len(set(r['code'] for r in upsi)))
