"""Validate only the synthetic PDFs downloaded by tests/integration/phase4f.test.js.

Visual inspection of rendered PNGs is still required; text checks are not a
substitute for that inspection. No MySQL access and no training/model changes.
"""
import json
from pathlib import Path
import sys

import pdfplumber
from pypdf import PdfReader


def inspect(path, required):
    reader = PdfReader(path)
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    # PDF kerning can be extracted as a spurious space (e.g. TEST -...).
    # Compare content independent of extraction whitespace, not punctuation.
    compact = ''.join(text.split())
    for value in required:
        assert ''.join(value.split()) in compact, f"Missing expected content: {value}"
    assert "@example.invalid" not in text, "Unnecessary account email in PDF"
    assert "JWT" not in text and "password" not in text.lower()
    with pdfplumber.open(path) as pdf:
        for number, page in enumerate(pdf.pages, 1):
            assert page.chars, f"Blank page {number}"
            for char in page.chars:
                assert char['x0'] >= 0 and char['x1'] <= page.width + 1, f"Horizontal clipping on page {number}"
                assert char['top'] >= 0 and char['bottom'] <= page.height + 1, f"Vertical clipping on page {number}"
    return {"pages": len(reader.pages), "requiredContentPresent": True, "textWithinPageBounds": True}


def main():
    directory = Path(sys.argv[1] if len(sys.argv) > 1 else 'docs/phase4f')
    course = inspect(directory / 'course-roadmap.pdf', [
        'Synthetic Phase 4F Student', 'Student ID: TEST-', 'Programme ID: 414 / Offering ID: 376',
        'UT6481002', 'UTM Johor Bahru', 'Matriculation', 'Foundation',
        'minimum CGPA 2.8', 'At least 1 of:', 'Appendix - Full Recorded Requirements',
        'No sourced course-specific career information',
        *[f'Stage {n} -' for n in range(1, 7)],
    ])
    legacy = inspect(directory / 'legacy-roadmap.pdf', ['Synthetic Phase 4F Student', 'Synthetic legacy course', 'Future planning guidance only'])
    report = {"status": "PASS", "dataOrigin": "SYNTHETIC_ROLLBACK_FIXTURES", "course": course, "legacy": legacy,
              "visualInspection": "Separate rendered-page review required; not inferred from these checks."}
    (directory / 'pdf-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf8', newline='\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
