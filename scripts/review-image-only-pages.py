"""Render image-only handbook pages for visual classification; no DB writes."""
import json
from pathlib import Path
import pdfplumber
from PIL import Image, ImageDraw
root=Path('tmp/bulk-completion-2026-11-07')
inventory=json.loads((root/'pdf-inventory.json').read_text(encoding='utf8'))
entry=next(r for r in inventory if r['file'].endswith('upsi-handbook.pdf'))
with pdfplumber.open(entry['file']) as doc:
    thumbs=[]
    for number in entry['imageOnlyPages']:
        picture=doc.pages[number-1].to_image(resolution=75).original.convert('RGB')
        picture.thumbnail((390,540))
        panel=Image.new('RGB',(410,575),'white')
        panel.paste(picture,(10,25));ImageDraw.Draw(panel).text((10,5),f'PDF page {number}',fill='black')
        thumbs.append(panel)
    for start in range(0,len(thumbs),6):
        sheet=Image.new('RGB',(1230,1150),'#dddddd')
        for i,panel in enumerate(thumbs[start:start+6]):sheet.paste(panel,((i%3)*410,(i//3)*575))
        sheet.save(root/f'upsi-image-review-{start//6+1}.png')
print('Rendered',len(thumbs),'image-only pages')
