import json
from pathlib import Path
import pdfplumber
root=Path('tmp/uitm-esyarat-2026-11-08')
for code,pages in {'EE270':[1,2,3],'AC240':[1,6],'AC110':[1],'PI020':[2],'BE127':[3],'BE267':[3],'TABURAN-DIPLOMA':[4,5,6,7],'TABURAN-SARJANA-MUDA':[3,4,5]}.items():
    file=next(root.glob('*-'+code+'.pdf'))
    with pdfplumber.open(file) as pdf:
        for n in pages:pdf.pages[n-1].to_image(resolution=115).save(root/f'review-{code}-{n}.png')
