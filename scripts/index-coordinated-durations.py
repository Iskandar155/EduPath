"""Extract identity columns only; never import or infer admissions from PDF text."""
import logging, json, re, hashlib
from pathlib import Path
import pdfplumber
from PIL import Image, ImageDraw
logging.disable(logging.CRITICAL)
out=Path('tmp/coordinated-catalogue');out.mkdir(exist_ok=True)
rows=[];tiles=[]
with pdfplumber.open('tmp/pdfs/utm-requirements.pdf') as doc:
    for number,p in enumerate(doc.pages,1):
        if number<24: continue
        col=p.crop((30,145,140,760));text=col.extract_text() or ''
        matches=re.findall(r'(UT\d{7})\s+(\d+)\s+Semester',text,re.I)
        if not matches: continue
        for code,sem in matches:rows.append({'provider':'UTM','code':code,'semesters':int(sem),'page':number,'columnText':text})
        # Review one copy of each identity/duration, not every repeated route page.
        if any(not any(r['code']==code for r in rows[:-len(matches)]) for code,sem in matches):
            im=col.to_image(resolution=120).original.convert('RGB')
            tile=Image.new('RGB',(230,1060),'white');tile.paste(im,(8,24));ImageDraw.Draw(tile).text((8,5),'UTM page '+str(number),fill='black');tiles.append(tile)
Path('tmp/coordinated-catalogue/utm-duration-index.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
for start in range(0,len(tiles),8):
    canvas=Image.new('RGB',(230*8,1060),'#dddddd')
    for i,tile in enumerate(tiles[start:start+8]):canvas.paste(tile,(i*230,0))
    canvas.save(out/('utm-identity-'+str(start//8+1)+'.png'))
print(json.dumps({'rows':len(rows),'codes':len(set(r['code'] for r in rows)),'sheets':(len(tiles)+7)//8,'unique':{r['code']:r['semesters'] for r in rows}},indent=2))
rows=[];tiles=[]
bounds={'FPM':(72,146),'FSM':(54,121),'FSSK':(52,142),'FSKIK':(72,149)}
for file in sorted(Path('tmp/course-completion').glob('upsi-F*.pdf')):
    faculty=file.stem.removeprefix('upsi-');left,right=bounds.get(faculty,(72,162 if faculty!='FTV' else 164))
    with pdfplumber.open(file) as doc:
        for number,p in enumerate(doc.pages,1):
            if number==1:continue
            col=p.crop((left,45,right,745));text=col.extract_text() or ''
            matches=list(re.finditer(r'(?:IJAZAH\s+)?SARJANA.*?(A[A-Z]\d{2})\s+(UA\d{7})\s+(\d+)\s+Semester',text,re.S|re.I))
            for m in matches:
                name=re.sub(r'\s+',' ',m.group(0).split(m.group(1))[0]).strip()
                rows.append({'provider':'UPSI','file':str(file).replace('\\','/'),'faculty':faculty,'code':m.group(2),'localCode':m.group(1),'semesters':int(m.group(3)),'page':number,'name':name,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()})
            if matches:
                im=col.to_image(resolution=110).original.convert('RGB');tile=Image.new('RGB',(180,1110),'white');tile.paste(im,(3,25));ImageDraw.Draw(tile).text((3,5),faculty+' p'+str(number),fill='black');tiles.append(tile)
Path('tmp/coordinated-catalogue/upsi-duration-index.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
for start in range(0,len(tiles),8):
    canvas=Image.new('RGB',(180*8,1110),'#ddd')
    for i,tile in enumerate(tiles[start:start+8]):canvas.paste(tile,(i*180,0))
    canvas.save(out/('upsi-identity-'+str(start//8+1)+'.png'))
print(json.dumps({'UPSI':rows,'sheets':(len(tiles)+7)//8},indent=2))
