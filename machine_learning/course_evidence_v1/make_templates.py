"""Generate blank JSON worksheets, never reviews or labels. Refuses overwrites."""
import argparse
import json
from pathlib import Path
from prepare import read, digest, validate_mapping

def main():
    p=argparse.ArgumentParser();p.add_argument('--mapping',required=True);p.add_argument('--out',required=True);a=p.parse_args()
    mapping=read(a.mapping);lookup=validate_mapping(mapping)
    first=next(iter(lookup.values()))
    reviewer={'reviewerRef':None,'rubricHash':None,'status':'NOT_STARTED','label':None,'rationale':'','subjectEvidence':'','uncertainty':'','mappingReviewRef':None}
    pair={'pairRef':None,'studentRef':None,'origin':None,'collectedAt':None,'consentRef':None,'mappingKey':first['mappingKey'],'identity':first['identity'],'evidenceHash':first['evidenceHash'],'grades':{s['code']:None for s in first['subjects']},'missingEvidence':'','reviews':[dict(reviewer),dict(reviewer)],'resolution':{'coordinatorRef':None,'status':'DEFERRED','target':None,'rationale':''}}
    approval={'status':'DRAFT','bundleDigest':None,'mappingDigest':None,'rubricHash':None,'validUntil':None,'exportEnabled':False,'protocol':None,'reviewers':[],'coordinator':None,'attestation':{'path':None,'sha256':None},'consents':{}}
    out=Path(a.out);out.mkdir()
    for name,value in [('pair-review.json',{'version':'course-pairs-v1','mappingDigest':digest(mapping),'pairs':[pair]}),('approval-DRAFT.json',approval)]:
        with (out/name).open('x',encoding='utf-8') as f:json.dump(value,f,ensure_ascii=False,indent=2)
if __name__=='__main__':main()
