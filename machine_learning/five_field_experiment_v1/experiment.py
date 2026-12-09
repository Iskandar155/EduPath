"""Offline five-field extension. Reuses Phase 4D.3 features/policy, not its fitted model."""
import sys
import json
from pathlib import Path
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'course_profile_experiment_v1'))
from contract import SUBJECTS, FEATURES, LABELS, WARNING, features, inspect, matrix, sha, predict_courses
from dataset import generate, simulate, POLICY, group_key
from train import metrics, write

FIELDS=['COMPUTING','ICT','BUSINESS_STUDIES','ACCOUNTING','ENGINEERING']
FEATURE_SETS={'grade_only':list(range(5))+list(range(10,15)), 'course_only':list(range(5,10)), 'combined':list(range(17))}

def load_input(folder):
    folder=Path(folder);m=json.loads((folder/'manifest.json').read_text(encoding='utf8'))
    if sha(folder/'source.json')!=m['sourceSha256']:raise ValueError('Source integrity mismatch')
    s=json.loads((folder/'source.json').read_text(encoding='utf8'))
    if s['version']!='five-field-experiment-source-v1' or s['productionEnabled'] or not s['experimentalOnly']:raise ValueError('Offline source required')
    if len({p['recordedFacts']['programmeId'] for p in s['profiles']})!=len(s['profiles']):raise ValueError('Duplicate programme')
    for p in s['profiles']:
        if p['recordedFacts']['field'] not in FIELDS or p['recordedFacts']['level']!='BACHELOR_DEGREE':raise ValueError('Out of scope')
        if p['review']['status']=='PROPOSED' and any(v is not None for k,v in p['review'].items() if k!='status'):raise ValueError('Fabricated adoption')
    return s

def scenarios():
    cases=[('math-focused',['A','C','C','C','B']),('science-focused',['C','A','C','C','B']),
           ('language-focused',['C','C','A','A','B']),('balanced-strong',['A']*5),
           ('balanced-developing',['B']*5),('weak',['E']*5),('missing-math',[None,'B','A','A','B'])]
    return [(n,dict(zip(SUBJECTS,v))) for n,v in cases]

def dataset(source):
    d=generate(source,1200)
    # Reserve expanded demo/counterfactual groups before fitting; no holdout tuning.
    reserved=set()
    for _,g in scenarios():
        reserved.add(group_key(g))
        for s in SUBJECTS:
            for grade in source['grades']:reserved.add(group_key({**g,s:grade}))
    d['students']=[s for s in d['students'] if s['studentGroup'] not in reserved]
    d['pairs']=[r for r in d['pairs'] if r['studentGroup'] not in reserved]
    d['version']='five-field-synthetic-v1';d['policy']={**POLICY,'scope':'Phase4D.4 experimental extension to 13 course assumptions, NOT validation of policy transfer.'}
    d['reservedDemonstrationGroups']=sorted(set(d['reservedDemonstrationGroups'])|reserved)
    return d

def rank(model,source,grades,field,mode='CUSTOM',level='BACHELOR_DEGREE'):
    if field not in FIELDS or mode not in ['CUSTOM','ASSESSMENT']:raise ValueError('Explicit supported field/mode required')
    selected=[p for p in source['profiles'] if p['recordedFacts']['field']==field and p['recordedFacts']['level']==level]
    result=predict_courses(model,{**source,'profiles':selected},grades)
    result.update(field=field,mode=mode,qualificationLevel=level,
        fieldSelection='Provided externally by manual choice or completed assessment/tie resolver. Never inferred or overridden by academic ranking.',
        outsidePilot=[c for c in source['catalogue'] if c['field']==field and c['level']==level and c['programmeId'] not in {p['recordedFacts']['programmeId'] for p in selected}])
    # This pilot has <=3 distinct courses/field; no arbitrary cutoff or score filler.
    return result

def signature(result):return {str(c['programmeId']):{'label':c['label'],'rank':c['rank']} for c in result['courses']}
