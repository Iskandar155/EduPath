"""Build a draft-only, read-only-catalogue pilot. No labels, training, or DB access."""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CATALOGUE = ROOT.parent / 'course_evidence_v1/catalogue-2026-12-07/mapping.json'
CAPTURE = ROOT / 'sources-2026-12-08'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def assemble(catalogue=None, definition=None, captures=None):
    catalogue = read(CATALOGUE) if catalogue is None else catalogue
    definition = read(ROOT / 'pilot_definition.json') if definition is None else definition
    captures = read(CAPTURE / 'capture.json') if captures is None else captures
    indexed = {(x['identity']['programmeId'], x['identity']['offeringId']): x for x in catalogue['mappings']}
    sources = {x['id']: dict(x, **definition['sourceNotes'][x['id']]) for x in captures}
    if len(sources) != len(captures):
        raise ValueError('Duplicate source IDs')
    course_keys = [(c['programmeId'], c['offeringId']) for c in definition['courses']]
    if len(course_keys) != len(set(course_keys)):
        raise ValueError('Duplicate programme/offering selection')
    result = {'version': definition['version'], 'status': 'DRAFT_PENDING_HUMAN_REVIEW',
              'evidenceDate': definition['evidenceDate'], 'purpose': 'RESEARCH_ONLY_NOT_TRAINING',
              'originalSnapshotSha256': digest(CATALOGUE), 'sources': list(sources.values()),
              'mappings': [], 'conflictRegister': definition['conflictRegister'],
              'notSelected': definition['notSelected']}
    for course in definition['courses']:
        key = (course['programmeId'], course['offeringId'])
        original = indexed[key]  # No fuzzy matching or fallback to another campus.
        if original['identity']['field'] != course['field']:
            raise ValueError('Field identity mismatch')
        proposals = {p['subject']: p for p in course['proposals']}
        if len(proposals) != len(course['proposals']):
            raise ValueError('Duplicate subject proposal')
        if not set(proposals).issubset({s['code'] for s in catalogue['subjects']}):
            raise ValueError('Unknown subject code')
        rows = []
        for subject in catalogue['subjects']:
            p = proposals.get(subject['code'])
            refs = p['references'] if p else []
            if p and p['evidenceStatus'] not in {'EVIDENCE_SUPPORTED_CANDIDATE', 'INSUFFICIENT_EVIDENCE', 'CONFLICTING_EVIDENCE'}:
                raise ValueError('Unrecognised evidence status')
            if p and p['evidenceStatus'] == 'EVIDENCE_SUPPORTED_CANDIDATE':
                authorities = {sources[r]['authority'] for r in refs}
                if not {'OFFICIAL_UNIVERSITY', 'KPM_AUTHORED_SCHOOL_HOSTED_COPY'} <= authorities:
                    raise ValueError('A candidate needs both curriculum evidence sources')
                if not p['rationale'] or not p['missing']:
                    raise ValueError('Candidate rationale and unresolved review limitations required')
            for ref in refs:
                src = sources[ref]
                if src['status'] != 'FETCHED' or digest(CAPTURE / src['file']) != src['sha256']:
                    raise ValueError('Missing or changed source: ' + ref)
            rows.append({'subjectCode': subject['code'], 'subjectName': subject['name'],
                         'relevance': 'UNKNOWN', 'humanReviewStatus': 'PENDING', 'reviewRef': None,
                         'evidenceStatus': p['evidenceStatus'] if p else 'INSUFFICIENT_EVIDENCE',
                         'sourceRefs': refs,
                         'rationale': p['rationale'] if p else 'No direct course-content/Form-3 bridge established in this pilot; not evidence of irrelevance.',
                         'missingEvidence': course['gaps'] + (p['missing'] if p else ['Locate actual module and Form 3 outcomes before proposing relevance.'])})
        result['mappings'].append({'mappingKey': original['mappingKey'], 'identity': original['identity'],
                                  'programmeName': original['evidence']['programme']['name'],
                                  'originalEvidenceHash': original['evidenceHash'],
                                  'selectionReason': course['selectionReason'], 'subjects': rows})
    return result

def write_outputs(out):
    result = assemble()
    out.mkdir(parents=True, exist_ok=False)
    def save(name, data):
        (out / name).write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    save('proposed-mapping.json', result)
    missing = [{'mappingKey': m['mappingKey'], 'subject': s['subjectCode'],
                'evidenceStatus': s['evidenceStatus'], 'missingEvidence': s['missingEvidence']}
               for m in result['mappings'] for s in m['subjects']]
    save('missing-evidence.json', missing)
    worksheet = {'status': 'DRAFT_PENDING_HUMAN_REVIEW', 'instructions':
                 'Two independent humans inspect the cited evidence, confirm exact offering applicability and school subject identity. Keep approvals and targets blank until genuinely justified. This pilot is not accepted training evidence.',
                 'rows': [{'mappingKey': m['mappingKey'], 'identity': m['identity'], 'subjectCode': s['subjectCode'],
                           'proposalEvidenceStatus': s['evidenceStatus'], 'sourceRefs': s['sourceRefs'],
                           'reviews': [{'reviewerRef': None, 'reviewDate': None, 'rubricRevision': None,
                                        'courseEvidence': None, 'form3Evidence': None, 'offeringApplicability': None,
                                        'subjectIdentityConfirmed': None, 'rationale': None, 'uncertainty': None,
                                        'decision': None} for _ in range(2)],
                           'resolution': {'coordinatorRef': None, 'decision': None, 'rationale': None, 'approvalRef': None}}
                          for m in result['mappings'] for s in m['subjects']]}
    save('review-worksheet.json', worksheet)
    counts = Counter(x['evidenceStatus'] for x in missing)
    save('audit.json', {'programmes': len(result['mappings']), 'offerings': len(result['mappings']),
                       'subjectRows': len(missing), 'evidenceCounts': dict(counts),
                       'humanApprovedMappings': 0, 'trainingLabels': 0,
                       'baselineSnapshotSha256': digest(CATALOGUE),
                       'sourceFiles': len(result['sources'])})
    lines = ['EDUPATH PHASE 4B PILOT CURRICULUM REVIEW', 'Evidence date: 2026-12-08',
             'DRAFT / PENDING HUMAN REVIEW. AI-assisted synthesis, not expert validation.',
             'No student data, readiness labels, training exports or production changes.', '',
             f'5 programmes / 5 exact offerings / {len(missing)} subject rows.',
             f'Evidence classifications: {dict(counts)}. All relevance decisions remain UNKNOWN.',
             'Candidate means a documented topic overlap worth reviewing, NOT approved relevance.',
             'No grade cutoffs, weights, eligibility or predictive accuracy are supplied.', '', 'PILOT SELECTION']
    for m in result['mappings']:
        lines += ['', f"{m['identity']['field']}: {m['programmeName']}", json.dumps(m['identity'], ensure_ascii=False), m['selectionReason']]
        for s in m['subjects']:
            if s['sourceRefs']:
                lines += [f"  {s['subjectCode']}: {s['evidenceStatus']} [{', '.join(s['sourceRefs'])}]", '  ' + s['rationale']]
        lines += ['  Other subjects: UNKNOWN; see missing-evidence.json for all subject-specific rows.']
    lines += ['', 'SOURCE / VERIFICATION AUDIT', 'Locators use one-based physical PDF pages; printed numbering is stated separately.']
    for s in result['sources']:
        lines += ['', s['id'] + ' | ' + s['authority'], s['requestedUrl'], 'Period: ' + s['documentPeriod'],
                  'Retrieved: ' + s.get('retryRetrievedAt', s['retrievedAt']), 'Locator: ' + s['locator'],
                  s['finding'], 'Status: ' + s['verification'], 'Limitation: ' + s['limitation'],
                  'SHA256: ' + s['sha256']]
    lines += ['', 'IDENTITY AMBIGUITY / NOT SELECTED']
    for r in result['conflictRegister'] + result['notSelected']:
        lines += [json.dumps(r, ensure_ascii=False)]
    lines += ['', 'LIMITATIONS / NEXT REVIEW',
              'This is a small, evidence-led search, not an exhaustive comparison of every university.',
              'UPSI was considered but not selected; stronger module evidence is still needed.',
              'No source proves a minimum Form 3 grade or a causal readiness relationship.',
              'Confirm current curricula and campus/session applicability; do not fill null identities.',
              'Authenticate school-hosted KPM copies against the Ministry master. The documents state April 2017.',
              'CS in the catalogue is generic; confirm actual ASK study before applying the proposed ICT bridge.',
              'Core English/BM/History and other subject bridges remain UNKNOWN where unestablished.',
              'No conflicting subject evidence was established; the older UTM award-name ambiguity remains unresolved.',
              'Obtain two genuine educator/course-expert reviews and document disagreements separately.',
              'Only a separately approved revision may later enter Phase 4A; this draft has no approval path or exporter.',
              'Use missing-evidence.json and review-worksheet.json. Never fabricate reviewer references or decisions.']
    (out / 'pilot-report.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(json.dumps({'output': str(out), 'evidenceCounts': dict(counts)}))

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out', type=Path, required=True)
    write_outputs(p.parse_args().out)
