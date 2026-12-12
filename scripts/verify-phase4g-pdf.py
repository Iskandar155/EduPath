"""Check the actual synthetic roadmap PDF downloaded after API process restart."""
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location('pdf_checks', Path(__file__).with_name('verify-phase4f-pdfs.py'))
checks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checks)
directory = Path('docs/phase4g')
result = checks.inspect(directory / 'persistent-course.pdf', [
    'Synthetic Demo 1', 'Student ID: DEMO-1', 'Programme ID: 414 / Offering ID: 376',
    'UT6481002', 'UTM Johor Bahru', 'minimum CGPA 2.8', 'At least 1 of:',
    'Matriculation', 'Foundation', 'Appendix - Full Recorded Requirements',
    'No sourced course-specific career information', *[f'Stage {n} -' for n in range(1, 7)]
])
report = {'status': 'PASS', 'origin': 'ISOLATED_COMMITTED_SYNTHETIC_DATABASE_AFTER_API_RESTART', **result,
          'visualInspection': 'Separate rendered-page review required.'}
(directory / 'pdf-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf8', newline='\n')
print(json.dumps(report, indent=2))
