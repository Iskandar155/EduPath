"""Train new offline ablations with shared grouped splits; never load the old fitted model."""
import argparse
from collections import Counter
import json
from pathlib import Path
import joblib
import numpy as np
import sklearn
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from sklearn.impute import SimpleImputer
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier,plot_tree,export_text
from sklearn.dummy import DummyClassifier
from sklearn.model_selection import GroupShuffleSplit,GroupKFold,GridSearchCV
from sklearn.metrics import make_scorer,f1_score,ConfusionMatrixDisplay
from experiment import *

SEED=4409
def run(source_folder,out):
    source=load_input(source_folder);out.mkdir(parents=True,exist_ok=False)
    d=dataset(source);write(out/'dataset.json',d);write(out/'source.json',source)
    students=d['students'];sg=np.array([s['studentGroup'] for s in students])
    a,b=next(GroupShuffleSplit(n_splits=1,test_size=.2,random_state=SEED).split(students,groups=sg))
    tg,hg=set(sg[a]),set(sg[b]);rows=[r for r in d['pairs'] if r['targetLabel'] is not None]
    X=np.array(matrix(rows));y=np.array([r['targetLabel'] for r in rows]);g=np.array([r['studentGroup'] for r in rows])
    tr=np.array([i for i in range(len(rows)) if g[i] in tg]);te=np.array([i for i in range(len(rows)) if g[i] in hg])
    folds=list(GroupKFold(5).split(X[tr],y[tr],g[tr]))
    report={'warning':WARNING,'classCounts':dict(Counter(r['targetLabel'] or 'DEFERRED' for r in d['pairs'])),
            'students':len(students),'pairs':len(d['pairs']),'labelled':len(rows),'deferred':len(d['pairs'])-len(rows),
            'split':{'trainGroups':sorted(tg),'holdoutGroups':sorted(hg),'trainRows':tr.tolist(),'holdoutRows':te.tolist(),
                     'cv':[{'trainGroups':sorted(set(g[tr][a])),'validationGroups':sorted(set(g[tr][b]))} for a,b in folds]},'models':{}}
    for name,cols in FEATURE_SETS.items():
        pipe=Pipeline([('select',ColumnTransformer([('features','passthrough',cols)],remainder='drop')),
                       ('imputer',SimpleImputer(strategy='median',keep_empty_features=True)),
                       ('tree',DecisionTreeClassifier(random_state=SEED))])
        search=GridSearchCV(pipe,{'tree__max_depth':[3,4,6],'tree__min_samples_leaf':[5,15]},
                            scoring=make_scorer(f1_score,labels=LABELS,average='macro',zero_division=0),cv=folds,n_jobs=1,return_train_score=True)
        search.fit(X[tr],y[tr]);model=search.best_estimator_;tree=model.named_steps['tree']
        train_metrics=metrics(y[tr],model.predict(X[tr]));test_metrics=metrics(y[te],model.predict(X[te]))
        report['models'][name]={'features':[FEATURES[i] for i in cols],'training':train_metrics,'holdout':test_metrics,
            'bestParameters':search.best_params_,'cvMeanMacroF1':search.best_score_,
            'cvCandidates':[{'params':p,'meanMacroF1':float(m),'stdMacroF1':float(s)} for p,m,s in zip(search.cv_results_['params'],search.cv_results_['mean_test_score'],search.cv_results_['std_test_score'])],
            'depth':int(tree.get_depth()),'leaves':int(tree.get_n_leaves()),
            'featureImportance':dict(zip([FEATURES[i] for i in cols],tree.feature_importances_.tolist())),
            'trainHoldoutAccuracyGap':train_metrics['accuracy']-test_metrics['accuracy'],
            'perField':{field:metrics(y[te][mask],model.predict(X[te][mask])) for field in FIELDS if (mask:=np.array([next(p for p in source['profiles'] if p['profileId']==rows[i]['context']['profileId'])['recordedFacts']['field']==field for i in te])).any()}}
        joblib.dump(model,out/f'{name}.joblib')
    dummy=DummyClassifier(strategy='most_frequent').fit(np.zeros((len(tr),1)),y[tr])
    report['models']['dummy']={'training':metrics(y[tr],dummy.predict(np.zeros((len(tr),1)))), 'holdout':metrics(y[te],dummy.predict(np.zeros((len(te),1)))),
                             'depth':None,'leaves':None,'featureImportance':{},'features':[]}
    joblib.dump(dummy,out/'dummy.joblib');write(out/'evaluation.json',report)
    model=joblib.load(out/'combined.joblib')
    demos=[];counter=[]
    for field in FIELDS:
        for name,grades in scenarios():demos.append({'scenario':name,**rank(model,source,grades,field)})
        for name,grades in scenarios()[:6]:
            before=signature(rank(model,source,grades,field))
            for subject in SUBJECTS:
                for grade in source['grades']:
                    if grade==grades[subject]:continue
                    altered={**grades,subject:grade};after=signature(rank(model,source,altered,field))
                    counter.append({'field':field,'scenario':name,'changedSubject':subject,'beforeGrades':grades,'afterGrades':altered,'before':before,'after':after,
                        'predictionChanged':any(before[k]['label']!=after[k]['label'] for k in before),
                        'rankingChanged':any(before[k]['rank']!=after[k]['rank'] for k in before)})
    write(out/'demonstrations.json',demos)
    cf={'cases':counter,'perField':{f:{'cases':sum(c['field']==f for c in counter),'predictionChanges':sum(c['predictionChanged'] for c in counter if c['field']==f),'rankingChanges':sum(c['rankingChanged'] for c in counter if c['field']==f)} for f in FIELDS}}
    write(out/'counterfactuals.json',cf)
    coverage={'inventory':'Frozen 2026-12-08 snapshot, not fresh MySQL','programmes':len(source['catalogue']),'pilot':len(source['profiles']),
      'perField':{f:{'catalogue':sum(c['field']==f for c in source['catalogue']),'degrees':sum(c['field']==f and c['level']=='BACHELOR_DEGREE' for c in source['catalogue']),
                    'pilot':[p['recordedFacts'] for p in source['profiles'] if p['recordedFacts']['field']==f],
                    'distinctEmphasisProfiles':len({tuple(p['academicProfile'][s]['emphasis'] for s in SUBJECTS) for p in source['profiles'] if p['recordedFacts']['field']==f})} for f in FIELDS},
      'outsidePilot':'All 107 other programmes remain in source catalogue and in unchanged application browsing. No prediction claimed.',
      'limitations':'ICT/Accounting/Engineering profiles are internally identical; all their within-field predictions tie. This is not full-catalogue Top3 retrieval.'}
    write(out/'coverage.json',coverage)
    tree=model.named_steps['tree'];(out/'tree.txt').write_text(export_text(tree,feature_names=FEATURES),encoding='utf8')
    fig,ax=plt.subplots(figsize=(16,9));plot_tree(tree,feature_names=FEATURES,class_names=tree.classes_.tolist(),filled=True,rounded=True,fontsize=8,ax=ax)
    ax.set_title('Five-field synthetic-policy Decision Tree — not admission eligibility');fig.tight_layout();fig.savefig(out/'tree.png',dpi=150);plt.close(fig)
    fig,axes=plt.subplots(2,2,figsize=(12,10))
    for ax,(name,m) in zip(axes.flat,report['models'].items()):
        ConfusionMatrixDisplay(np.array(m['holdout']['confusionMatrix']),display_labels=['Priority','Developing','Strong']).plot(ax=ax,colorbar=False,cmap='Blues');ax.set_title(name)
    fig.suptitle('Shared student-group holdout: synthetic-policy agreement only');fig.tight_layout();fig.savefig(out/'confusion-matrices.png',dpi=150);plt.close(fig)
    preservation=json.loads((source_folder/'manifest.json').read_text(encoding='utf8'))
    for path,h in preservation['preservedFiles'].items():
        if sha(path)!=h:raise ValueError('Original artifact changed: '+path)
    write(out/'manifest.json',{'version':'five-field-experiment-v1','productionEnabled':False,'labelOrigin':'SYNTHETIC_POLICY_GENERATED',
      'sklearnVersion':sklearn.__version__,'sourceSha256':sha(out/'source.json'),'datasetSha256':sha(out/'dataset.json'),
      'models':{name:sha(out/f'{name}.joblib') for name in report['models']},'preservedFileCount':len(preservation['preservedFiles']),
      'codeHashes':{str(p):sha(p) for folder in [HERE,HERE.parent/'course_profile_experiment_v1'] for p in folder.glob('*.py')}})
    print(json.dumps({'students':len(students),'pairs':len(d['pairs']),'models':{k: {'accuracy':v['holdout']['accuracy'],'macroF1':v['holdout']['macroF1']} for k,v in report['models'].items()},'counterfactuals':cf['perField']}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);args=p.parse_args();run(args.source,args.out)
