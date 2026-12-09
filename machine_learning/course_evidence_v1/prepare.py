"""Research-only JSON preparation. No DB, network, training or model imports.
Attestation integrity checks cannot prove that an approval/review is genuine.
"""
import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re

LABELS = {'STRONG_FOUNDATION', 'DEVELOPING_FOUNDATION', 'PREPARATION_PRIORITY'}
GRADES = {'A+', 'A', 'A-', 'B+', 'B', 'C+', 'C', 'D', 'E', 'F'}
SUBJECTS = ['MATH', 'SCI', 'BI', 'BM', 'HIST', 'CS', 'DT', 'ADDMATH', 'GEO', 'ISL', 'PJPK', 'PSV']
FIELDS = {'COMPUTING', 'ICT', 'BUSINESS_STUDIES', 'ACCOUNTING', 'ENGINEERING'}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()).hexdigest()

def file_hash(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def read(path):
    def unique(items):
        obj = {}
        for k, v in items:
            require(k not in obj, 'Duplicate JSON property')
            obj[k] = v
        return obj
    return json.loads(Path(path).read_text(encoding='utf-8-sig'), object_pairs_hook=unique,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError('Nonfinite JSON value')))

def exact(obj, keys):
    require(isinstance(obj, dict) and set(obj) == set(keys.split()), 'Unexpected or missing properties')

def nonempty(value):
    require(isinstance(value, str) and bool(value.strip()), 'Written evidence/reference is required')

def pseudonym(value):
    require(isinstance(value, str) and re.fullmatch(r'R-[A-F0-9]{16}', value), 'Use a random stable pseudonym R-<16 hex characters>')

def local_attestation(ref, root):
    exact(ref, 'path sha256')
    path = (root / ref['path']).resolve()
    require(path.is_relative_to(root.resolve()) and path.is_file(), 'Attestation must be a local file inside approval directory')
    require(file_hash(path) == ref['sha256'], 'Attestation hash mismatch')

def validate_mapping(mapping):
    require(mapping['version'] == 'course-evidence-v1', 'Unsupported mapping version')
    keys = set()
    for m in mapping['mappings']:
        i = m['identity']; key = f"{i['programmeId']}:{i['offeringId']}"
        require(key == m['mappingKey'] and key not in keys, 'Ambiguous/duplicate course identity')
        keys.add(key)
        p, o = m['evidence']['programme'], m['evidence']['offering']
        # Exporter hashes the compact stored JSON in its recorded key order.
        raw = json.dumps(m['evidence'], ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
        require(hashlib.sha256(raw).hexdigest() == m['evidenceHash'], 'Catalogue evidence hash mismatch')
        require(i['programmeId'] == p['id'] == o['programmeId'] and i['offeringId'] == o['id'], 'Course identity mismatch')
        require(i['university'] == p['university']['universityCode'] and i['university'] in {'UPSI','UiTM','UTM','UTHM'}, 'University mismatch')
        require(i['officialCode'] == p['officialCode'] and i['level'] == p['level'] and i['field'] in FIELDS, 'Course code/level/field mismatch')
        require(i['academicSession'] == o['academicSession'] and i['campus'] == o['campus'], 'Offering context mismatch')
        codes = [s['code'] for s in m['subjects']]
        require(len(codes) == len(set(codes)) and set(codes) <= set(SUBJECTS), 'Unknown/duplicate subject mapping')
        for s in m['subjects']:
            require(s['relevance'] in {'RELEVANT','NOT_ESTABLISHED','UNKNOWN'}, 'Invalid relevance')
            nonempty(s['rationale'])
            if s['relevance'] == 'RELEVANT':
                require(m['humanReviewStatus'] == 'APPROVED' and m['reviewRef'], 'Unapproved relevance')
                require(s['sourceRefs'], 'Missing subject provenance')
                for ref in s['sourceRefs']:
                    require(ref.get('kind') == 'CURRICULUM_TO_FORM3_BRIDGE' and ref.get('verificationStatus') == 'VERIFIED_REFERENCE', 'Admission requirement is not a curriculum bridge')
                    for k in ['url','locator','contentHash','bridgeRationale','reviewRef']:
                        nonempty(ref.get(k))
                    require(re.fullmatch('[a-f0-9]{64}', ref['contentHash']), 'Invalid source content hash')
                    from urllib.parse import urlparse
                    host = {'UPSI':'upsi.edu.my','UiTM':'uitm.edu.my','UTM':'utm.my','UTHM':'uthm.edu.my'}[i['university']]
                    url = urlparse(ref['url'])
                    require(url.scheme == 'https' and not url.username and (url.hostname == host or (url.hostname or '').endswith('.'+host)), 'Official curriculum source required')
    return {m['mappingKey']: m for m in mapping['mappings']}

def prepare(bundle, mapping, grant=None, approval_root=None, rubric_path=None):
    """Preflight and feature preparation; never assigns a target or writes files."""
    exact(bundle, 'version mappingDigest pairs')
    require(bundle['version'] == 'course-pairs-v1' and bundle['mappingDigest'] == digest(mapping), 'Mapping changed or wrong bundle version')
    lookup = validate_mapping(mapping)
    require(grant is not None, 'Training export disabled: explicit approval bundle required')
    exact(grant, 'status bundleDigest mappingDigest rubricHash validUntil exportEnabled protocol reviewers coordinator attestation consents')
    require(grant['status'] == 'APPROVED' and grant['exportEnabled'] is True, 'Approval/export disabled')
    require(grant['bundleDigest'] == digest(bundle) and grant['mappingDigest'] == digest(mapping), 'Approval does not bind this exact evidence bundle')
    require(date.fromisoformat(grant['validUntil']) >= date.today(), 'Approval expired')
    require(rubric_path and file_hash(rubric_path) == grant['rubricHash'], 'Unapproved rubric revision')
    local_attestation(grant['attestation'], approval_root)
    nonempty(grant['protocol']); nonempty(grant['coordinator'])
    require(len(set(grant['reviewers'])) == len(grant['reviewers']) and len(grant['reviewers']) >= 2 and grant['coordinator'] not in grant['reviewers'], 'Independent registered reviewers/coordinator required')
    rows, manifest, seen, observations = [], [], set(), {}
    for pair in bundle['pairs']:
        exact(pair, 'pairRef studentRef origin collectedAt consentRef mappingKey identity evidenceHash grades missingEvidence reviews resolution')
        pseudonym(pair['studentRef']); nonempty(pair['pairRef'])
        require(pair['pairRef'] not in seen, 'Duplicate pair ID'); seen.add(pair['pairRef'])
        require(pair['origin'] == 'CONSENTED_REAL', 'Synthetic/AI examples cannot be exported as reviewed training data')
        require(date.fromisoformat(pair['collectedAt']) <= date.today(), 'Invalid collection date')
        nonempty(pair['consentRef']); nonempty(pair['missingEvidence'])
        consent = grant['consents'].get(pair['consentRef'])
        require(isinstance(consent, dict) and consent.get('studentRef') == pair['studentRef'] and consent.get('status') == 'ACTIVE', 'Missing, withdrawn or mismatched consent')
        require(date.fromisoformat(consent['validFrom']) <= date.fromisoformat(pair['collectedAt']) <= date.fromisoformat(consent['validUntil']) and date.fromisoformat(consent['validUntil']) >= date.today(), 'Consent does not cover collection/export')
        m = lookup.get(pair['mappingKey']); require(m is not None, 'Course mapping not found')
        require(pair['identity'] == m['identity'] and pair['evidenceHash'] == m['evidenceHash'], 'Stale or mismatched course evidence')
        require(m['humanReviewStatus'] == 'APPROVED' and m['reviewRef'], 'Mapping not human approved')
        require(any(s['relevance'] == 'RELEVANT' for s in m['subjects']), 'No established academic evidence; defer')
        for subject in m['subjects']:
            if subject['relevance'] == 'RELEVANT':
                for source in subject['sourceRefs']:
                    local_attestation(source['evidenceFile'], approval_root)
                    require(source['contentHash'] == source['evidenceFile']['sha256'], 'Source content differs from reviewed evidence')
        require(isinstance(pair['grades'], dict) and set(pair['grades']) <= set(SUBJECTS), 'Unknown grade fields; no identity or interest features permitted')
        for grade in pair['grades'].values():
            require(grade is None or grade in GRADES, 'Invalid grade')
        require(any(s['relevance'] == 'RELEVANT' and pair['grades'].get(s['code']) is not None for s in m['subjects']), 'No observed relevant foundation; defer')
        # Conflicting duplicate snapshots for the same student/date need resolution.
        key = (pair['studentRef'], pair['collectedAt'])
        require(key not in observations or observations[key] == pair['grades'], 'Ambiguous student evidence on same date')
        observations[key] = pair['grades']
        require(len(pair['reviews']) == 2, 'Two independent reviews required')
        refs=[]
        for r in pair['reviews']:
            exact(r, 'reviewerRef rubricHash status label rationale subjectEvidence uncertainty mappingReviewRef')
            require(r['reviewerRef'] in grant['reviewers'] and r['reviewerRef'] not in refs, 'Unknown/duplicate reviewer')
            refs.append(r['reviewerRef'])
            require(r['rubricHash'] == grant['rubricHash'] and r['status'] == 'COMPLETED_HUMAN' and r['label'] in LABELS, 'Unapproved/incomplete/AI/deferred review')
            require(r['mappingReviewRef'] == m['reviewRef'], 'Wrong reviewed mapping')
            nonempty(r['rationale']); nonempty(r['uncertainty']); nonempty(r['subjectEvidence'])
        r = pair['resolution']; exact(r, 'coordinatorRef status target rationale')
        require(r['coordinatorRef'] == grant['coordinator'] and r['status'] == 'RESOLVED' and r['target'] in LABELS, 'Unresolved or deferred target')
        require(r['target'] in [r['label'] for r in pair['reviews']], 'Target unsupported by either review')
        nonempty(r['rationale'])
        relevance={s['code']:s['relevance'] for s in m['subjects']}
        features={'selected_field':m['identity']['field'],'qualification_level':m['identity']['level']}
        for code in SUBJECTS:
            features[code+'_grade']=pair['grades'].get(code)
            features[code+'_observed']=pair['grades'].get(code) is not None
            features[code+'_course_relevance']=relevance.get(code,'UNKNOWN')
        rows.append({'features':features,'target':r['target']})
        manifest.append({'row':len(rows)-1,'studentRef':pair['studentRef'],'pairRef':pair['pairRef'],'mappingKey':pair['mappingKey'],'evidenceHash':pair['evidenceHash'],'reviewers':refs})
    require(rows, 'No approved labelled pairs')
    students=sorted({m['studentRef'] for m in manifest},key=lambda s:hashlib.sha256(('course-pairs-v1:'+s).encode()).hexdigest())
    require(len(students)>=2,'Need at least two independent students for a proposed split')
    holdout=set(students[:max(1,len(students)//5)])
    for m in manifest:
        m['partition']='HOLDOUT' if m['studentRef'] in holdout else 'TRAIN'
        m['cvGroup']=m['studentRef']
    return rows, manifest

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['audit','check','export'])
    parser.add_argument('--mapping',required=True);parser.add_argument('--bundle');parser.add_argument('--approval');parser.add_argument('--rubric');parser.add_argument('--out')
    args=parser.parse_args();mapping=read(args.mapping)
    if args.command=='audit':
        lookup=validate_mapping(mapping)
        print(json.dumps({'offerings':len(lookup),'approved':sum(m['humanReviewStatus']=='APPROVED' for m in lookup.values()),'trainingExported':False}));return
    require(args.bundle,'Provide --bundle')
    grant=read(args.approval) if args.approval else None
    rows,manifest=prepare(read(args.bundle),mapping,grant,Path(args.approval).resolve().parent if args.approval else None,args.rubric)
    if args.command=='export':
        require(args.out,'Provide a NEW --out directory')
        out=Path(args.out);out.mkdir()  # Refuse overwrite even after a partial run.
        for name,value in [('training.json',rows),('provenance.json',manifest)]:
            with (out/name).open('x',encoding='utf-8') as f:json.dump(value,f,ensure_ascii=False,indent=2,allow_nan=False)
        with (out/'COMPLETE.json').open('x',encoding='utf-8') as f:json.dump({'bundleDigest':digest(read(args.bundle)),'files':{n:file_hash(out/n) for n in ['training.json','provenance.json']}},f,indent=2)
    print(json.dumps({'approvedPairs':len(rows),'exported':args.command=='export'}))

if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,TypeError,OSError) as e:
        raise SystemExit('REJECTED: '+str(e))
