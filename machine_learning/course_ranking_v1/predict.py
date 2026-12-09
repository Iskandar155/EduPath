"""Local stdin-only inference. Never stores or logs student grades."""
import hashlib
import json
import sys
from pathlib import Path
import joblib
import sklearn
from sklearn.tree import DecisionTreeClassifier
from model_contract import FEATURES, LABELS, VERSION, SUBJECTS, features

ROOT = Path(__file__).resolve().parent
def predict(payload):
    manifest = json.loads((ROOT/'bundle-v1/manifest.json').read_text())
    artifact = ROOT/'bundle-v1/model.joblib'
    if (manifest['version'] != VERSION or manifest['sklearnVersion'] != sklearn.__version__ or
        manifest['modelSha256'] != hashlib.sha256(artifact.read_bytes()).hexdigest() or
        manifest['contractSha256'] != hashlib.sha256((ROOT/'model_contract.py').read_bytes()).hexdigest() or
        manifest['features'] != FEATURES):
        raise ValueError('Model integrity/runtime mismatch')
    # Only this fixed, local, generated artifact is accepted; never client paths.
    model = joblib.load(artifact)
    if not isinstance(model, DecisionTreeClassifier) or set(model.classes_) != set(LABELS):
        raise ValueError('Unexpected model')
    if set(payload) != {'items'} or len(payload['items']) > 2000:
        raise ValueError('Invalid payload')
    output = []
    for item in payload['items']:
        if set(item) != {'key','grades','subjects'}:
            raise ValueError('Invalid item')
        if len(item['subjects']) > 2 or len(item['subjects']) == 2 and not set(item['subjects']) <= set(SUBJECTS[:6]):
            raise ValueError('Course mask outside experimental training domain')
        x = features(item['grades'], item['subjects'])
        label = str(model.predict([x])[0]) if x is not None else None
        output.append({'key':item['key'],'label':label,'priority':LABELS.index(label) if label else None,
                       'status':'PREDICTED' if label else 'MISSING_MAPPED_GRADES'})
    return {'version':VERSION,'modelSha256':manifest['modelSha256'],'invoked':True,'predictions':output}

if __name__ == '__main__':
    try:
        raw=sys.stdin.read(1000001)
        if len(raw)>1000000: raise ValueError('Payload too large')
        print(json.dumps(predict(json.loads(raw))))
    except Exception:
        print(json.dumps({'error':'EXPERIMENTAL_MODEL_UNAVAILABLE'}))
        sys.exit(1)
