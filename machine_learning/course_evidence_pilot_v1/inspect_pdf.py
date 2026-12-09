"""Optional local PDF page inspection helper (pypdf and pypdfium2)."""
import argparse
from pathlib import Path

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('pdf', type=Path)
    p.add_argument('pages', type=int, nargs='+', help='One-based physical PDF pages')
    p.add_argument('--render', type=Path)
    args = p.parse_args()
    if args.render:
        import pypdfium2
        args.render.mkdir(parents=True, exist_ok=True)
        doc = pypdfium2.PdfDocument(args.pdf)
        for page in args.pages:
            path = args.render / f'{args.pdf.stem}-{page}.png'
            if path.exists():
                raise FileExistsError(path)
            doc[page - 1].render(scale=1.5).to_pil().save(path)
            print(path)
    else:
        from pypdf import PdfReader
        doc = PdfReader(args.pdf)
        for page in args.pages:
            print(f'PHYSICAL PAGE {page}\n{doc.pages[page - 1].extract_text()}')
