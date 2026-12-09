"""Trusted local artifact only. Same academic engine for an externally chosen field."""
import argparse
import json
from pathlib import Path
import joblib
from experiment import rank,sha,FIELDS

def load_run(folder):
    folder=Path(folder);m=json.loads((folder/'manifest.json').read_text(encoding='utf8'))
    if m['version']!='five-field-experiment-v1' or m['productionEnabled']:raise ValueError('Offline artifact required')
    if sha(folder/'source.json')!=m['sourceSha256'] or sha(folder/'combined.joblib')!=m['models']['combined']:raise ValueError('Artifact integrity mismatch')
    return joblib.load(folder/'combined.joblib'),json.loads((folder/'source.json').read_text(encoding='utf8'))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--run',type=Path,required=True);p.add_argument('--grades',type=Path,required=True)
    p.add_argument('--field',choices=FIELDS,required=True);p.add_argument('--mode',choices=['CUSTOM','ASSESSMENT'],default='CUSTOM');p.add_argument('--level',choices=['BACHELOR_DEGREE','DIPLOMA'],default='BACHELOR_DEGREE')
    a=p.parse_args();model,source=load_run(a.run)
    print(json.dumps(rank(model,source,json.loads(a.grades.read_text(encoding='utf8')),a.field,a.mode,a.level),indent=2))
