"""Offline CLI: load this trusted local artifact, never activate it in EduPath."""
import argparse
import json
from pathlib import Path
import joblib
from contract import FEATURES, predict_courses, sha

def load_run(folder):
    manifest = json.loads((folder/'manifest.json').read_text(encoding='utf8'))
    if manifest['version'] != 'business-course-experiment-v1' or manifest['features'] != FEATURES or manifest['productionEnabled'] is not False:
        raise ValueError('Not a compatible offline experiment')
    if sha(folder/'model.joblib') != manifest['modelSha256'] or sha(folder/'adopted-source.json') != manifest['sourceSha256']:
        raise ValueError('Artifact hash mismatch')
    source = json.loads((folder/'adopted-source.json').read_text(encoding='utf8'))
    # joblib is only safe for artifacts you trust. Never load uploaded/untrusted files.
    return joblib.load(folder/'model.joblib'), source

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path, required=True)
    parser.add_argument('--grades', type=Path, required=True, help='JSON object with MATH,SCI,BI,BM,HIST; missing is null')
    args = parser.parse_args()
    model, source = load_run(args.run)
    print(json.dumps(predict_courses(model, source, json.loads(args.grades.read_text(encoding='utf8'))), indent=2))
