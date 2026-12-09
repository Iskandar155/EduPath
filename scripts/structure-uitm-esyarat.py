"""Separate PDF columns before reading requirements; retain every route and CGPA/MUET row."""
import json,re,logging
from pathlib import Path
import pdfplumber
logging.disable(logging.CRITICAL)
root=Path('tmp/uitm-esyarat-2026-11-08')
read=lambda p:json.loads(Path(p).read_text(encoding='utf8'))
index=read(root/'extraction-index.json')
records=[];issues=[];campuses=[];legends={}
def compact(t):return re.sub(r'\s+','',t).lower()
def routes(label):
    s=label.upper()
    if 'APEL' in s or re.search(r'PRA\s*-?\s*DIPLOMA|SIJIL|SKM|DVM|DKM|DLKM|VOKASIONAL',s):return ['OTHER']
    if 'STPM' in s:return ['STPM']
    if 'STAM' in s:return ['STAM']
    if 'MATRIK' in s:return ['MATRICULATION','FOUNDATION'] if 'ASASI' in s else ['MATRICULATION']
    if 'ASASI' in s:return ['FOUNDATION']
    if 'DIPLOMA' in s:return ['DIPLOMA']
    if 'SPM' in s:return ['SPM']
    return ['OTHER']
for entry in index:
    d=read(entry['extracted'])
    # Campus cells include their own codes, avoiding inferred column offsets.
    if 'TABURAN' in d['file']:
        for p in d['pages']:
            for t in p['tables']:
                for r in t['rows']:
                    values=[(x or '').strip() for x in r]
                    code=next((x for x in values if re.fullmatch(r'[A-Z]{2,6}\d{3}',x)),None)
                    if code:
                        ci=values.index(code);name=values[ci+1];count=next((int(x) for x in values[ci+2:] if re.fullmatch(r'\d{1,2}',x)),None)
                        assigned=[x for x in values[ci+2:] if re.fullmatch(r'[A-Z]\d{0,2}',x)]
                        if count!=len(assigned):issues.append({'kind':'CAMPUS_COUNT','code':code,'page':p['page'],'count':count,'assigned':assigned})
                        campuses.append({'code':code,'name':name,'campusCodes':assigned,'count':count,'page':p['page'],'sourceFile':d['file'],'sourceUrl':d['url'],'sourceHash':d['sha256']})
            # Prefer diploma legend: its spelling is intact, unlike embedded
            # font character loss in parts of the degree document legend.
            if 'TABURAN-DIPLOMA' in d['file']:
                for line in p['text'].splitlines():
                    m=re.match(r'^([A-Z]\d{0,2})\s+(UiTM\s+.*?)\s+(NEGERI SEMBILAN|PULAU PINANG|PERAK|SELANGOR|PAHANG|KELANTAN|JOHOR|KEDAH|MELAKA|SARAWAK|PERLIS|SABAH|TERENGGANU)$',line)
                    if m:legends[m[1]]={'name':m[2],'state':m[3],'page':p['page'],'sourceFile':d['file'],'sourceUrl':d['url'],'sourceHash':d['sha256']}
        continue
    general=[];blocks=[];identity=[];last_geometry=None;current=None;skipped=[]
    with pdfplumber.open(d['file']) as doc:
        for p in d['pages']:
            page=doc.pages[p['page']-1]
            if entry['codes']==['EE270']:
                # This PDF draws its grid as vector paths, not detectable table
                # lines. The white-on-black route headings delimit actual rows.
                white=[c for c in page.chars if c['x0']>263 and c['top']>160 and c.get('non_stroking_color')==(1.0,)]
                ys=sorted(set(round(c['top'],1) for c in white));groups=[]
                for y in ys:
                    if not groups or y-groups[-1][-1]>20:groups.append([])
                    groups[-1].append(y)
                if p['page']==1:
                    text=page.crop((105,160,263,740)).extract_text() or ''
                    general.append({'page':1,'text':text});identity.append(text)
                for i,g in enumerate(groups):
                    top=g[0]-1;end=g[-1]+11;bottom=groups[i+1][0]-2 if i+1<len(groups) else 740
                    label=page.crop((263,top,540,end)).extract_text().replace('\n',' ')
                    minimum=page.crop((263,end,308,bottom)).extract_text() or ''
                    body=page.crop((308,end,540,bottom)).extract_text() or ''
                    blocks.append({'label':label,'pages':[p['page']],'text':['[Min CGPA / PNGK / MUET: '+minimum.replace('\n',' ')+']',body]})
                continue
            table=next((t for t in p['tables'] if any('namaprogram' in compact(c['text']) for c in t['cells'])),None)
            if table:
                nc=next(c for c in table['cells'] if 'namaprogram' in compact(c['text']))
                sh=[c for c in table['cells'] if 'syaratkhasprogram' in compact(c['text']) and c['bbox'][0]>=nc['bbox'][2]-2 and len(c['text'])<100]
                if not sh:issues.append({'kind':'NO_SPECIFIC_HEADER','file':d['file'],'page':p['page']});continue
                top=max(c['bbox'][3] for c in sh);left=nc['bbox'][0];split=nc['bbox'][2];right=table['bbox'][2];bottom=table['bbox'][3]
                body_start=min(c['bbox'][0] for c in sh);last_geometry=(left,split,right,body_start)
            elif last_geometry and len(p['text'])>60:
                left,split,right,body_start=last_geometry
                # Continuation sheets omit the repeated header altogether.
                top=min((t['bbox'][1] for t in p['tables']),default=page.bbox[1]);bottom=max((t['bbox'][3] for t in p['tables']),default=page.height-45)
            else:
                skipped.append({'page':p['page'],'text':p['text']});continue
            if top>=bottom:continue
            left_text=page.crop((left,top,split,bottom),strict=False).extract_text() or ''
            if left_text.strip():general.append({'page':p['page'],'text':left_text});identity.append(left_text)
            # Restore paired numeric-column values to their actual table rows.
            numeric=[]
            if body_start>split+12:
                for t in p['tables']:
                    for c in t['cells']:
                        x0,y0,x1,y1=c['bbox'];s=c['text'].strip()
                        if y0>=top-1 and x0>=split-1 and x1<=body_start+1 and re.search(r'\d',s) and len(s)<150:
                            numeric.append(c)
                # Keep outer cells, not embedded text-box duplicates.
                numeric=[c for c in numeric if not any(c is not z and z['bbox'][1]<=c['bbox'][1] and z['bbox'][3]>=c['bbox'][3] and z['bbox'][3]-z['bbox'][1]>c['bbox'][3]-c['bbox'][1]+1 for z in numeric)]
            if numeric:
                chunks=[];y=top
                for c in sorted(numeric,key=lambda c:c['bbox'][1]):
                    y0,y1=c['bbox'][1],c['bbox'][3]
                    if y0<y-1:continue
                    if y0>y+1:chunks.append(page.crop((split,y,right,y0),strict=False).extract_text() or '')
                    body=page.crop((body_start,y0,right,min(y1,bottom)),strict=False).extract_text() or ''
                    chunks.append('[Min CGPA / PNGK / MUET: '+c['text'].replace('\n',' ')+']\n'+body);y=y1
                if bottom>y+1:chunks.append(page.crop((split,y,right,bottom),strict=False).extract_text() or '')
                right_text='\n'.join(chunks)
            else:right_text=page.crop((split,top,right,bottom),strict=False).extract_text() or ''
            lines=right_text.splitlines()
            for line in lines:
                line=line.strip()
                if re.match(r'^(?:LEPASAN|LULUSAN)\s+(?:SPM|STPM|STAM|MATRIK|DIPLOMA|ASASI|PRA|SIJIL)',line) or re.match(r'^APEL\s*\(',line):
                    current={'label':line,'pages':[p['page']],'text':[]};blocks.append(current)
                elif current:
                    current['text'].append(line)
                    if p['page'] not in current['pages']:current['pages'].append(p['page'])
                elif line:issues.append({'kind':'UNASSIGNED_RIGHT_TEXT','file':d['file'],'page':p['page'],'text':line})
    for b in blocks:
        # Long route headings wrap into the first body lines. Read only the
        # uppercase heading continuation, not later academic requirements.
        heading=b['label']
        for line in b['text']:
            if line.startswith('[Min') or not line or re.search(r'\b(DAN|ATAU)\b',line) or line!=line.upper() and not re.search(r'^(?:KPM/|ASASI|MATRIKULASI)',line):break
            heading+=' '+line
        b['routes']=routes(heading);b['text']='\n'.join(b['text']).strip()
    left_all='\n'.join(identity)
    durations=re.findall(r'\([^()\n]*(?:tahun|semester)[^()]*\)',left_all,re.I)
    duration=next((re.sub(r'\s+',' ',v).strip('() ') for v in durations if len(v)<130),None)
    if not duration:
        duration=next((re.sub(r'\s+',' ',v).strip() for v in left_all.splitlines() if re.search(r'\d.*(?:tahun|semester)',v,re.I) and len(v)<100 and not re.search(r'SPM|Sejarah|MUET|tahun\s+pengalaman',v,re.I)),None)
    records.append({'codes':entry['codes'],'file':d['file'],'url':d['url'],'sha256':d['sha256'],'general':general,'duration':duration,'identityText':general[0]['text'] if general else None,'blocks':blocks,'skippedPages':skipped,'updated':re.findall(r'Dikemaskini[^\n]+','\n'.join(p['text'] for p in d['pages']))})
(root/'structured.json').write_text(json.dumps({'programmes':records,'campuses':campuses,'legend':legends,'issues':issues},ensure_ascii=False,indent=2),encoding='utf8')
print('Programme PDFs',len(records),'route blocks',sum(len(r['blocks']) for r in records),'campus rows',len(campuses),'legend',len(legends),'issues',len(issues))
print('Issue types',{k:sum(i['kind']==k for i in issues)for k in set(i['kind'] for i in issues)})
