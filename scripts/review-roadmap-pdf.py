"""Visual contact sheet for the generated rollback-test PDF, not production data."""
from pathlib import Path
from PIL import Image, ImageDraw
from pypdf import PdfReader

root = Path('tmp/pdfs')
reader = PdfReader(root / 'roadmap-test.pdf')
pages = sorted(root.glob('roadmap-all-*.png'))
assert len(pages) == len(reader.pages)
assert all(page.extract_text().strip() for page in reader.pages)
for start in range(0, len(pages), 12):
    group = pages[start:start + 12]
    sheet = Image.new('RGB', (1200, 1680), '#dce2e8')
    draw = ImageDraw.Draw(sheet)
    for index, page in enumerate(group):
        picture = Image.open(page).convert('RGB')
        picture.thumbnail((290, 525))
        x, y = (index % 4) * 300, (index // 4) * 560
        sheet.paste(picture, (x, y + 25))
        draw.text((x + 10, y + 5), f'Page {start + index + 1}', fill='black')
    sheet.save(root / f'roadmap-contact-{start // 12 + 1}.png')
print({'pages':len(reader.pages), 'all_pages_have_text':True})
