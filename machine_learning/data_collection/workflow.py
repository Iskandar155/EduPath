"""Local research workflow. Standard library only; no DB, network or ML imports.

Checks structure, recorded attestations and local evidence hashes, not whether a
human identity/approval is genuine. Institutional verification remains manual.
"""
import argparse
from contextlib import contextmanager
import csv
from datetime import date
import hashlib
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent
FIELDS = ['Computing', 'ICT', 'Business', 'Accounting', 'Engineering']
SUBJECTS = ['mathematics', 'science', 'english', 'bahasa_melayu', 'history']
GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'C+', 'C', 'D', 'E', 'F']
FEATURES = SUBJECTS + ['interest_' + f.lower() for f in FIELDS]
ORIGINS = ['SYNTHETIC_DEMO', 'CONSENTED_REAL']
ACADEMIC_STATES = ['supported', 'mixed', 'needs_preparation', 'insufficient']


class Rejected(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise Rejected(message)


def exact(obj, keys, label):
    require(isinstance(obj, dict) and set(obj) == set(keys), f'{label}: missing or unexpected fields')


def text(value, label):
    require(isinstance(value, str) and 0 < len(value.strip()) <= 6000, f'{label}: nonempty text required')


def ident(value):
    require(isinstance(value, str) and re.fullmatch(r'[A-Z][A-Z0-9]{0,15}-[A-Z0-9]{3,24}', value), 'Use a pseudonymous ID such as R-00001; no personal identifiers')
    return value


def day(value):
    require(isinstance(value, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', value), 'Date must be YYYY-MM-DD')
    try:
        result = date.fromisoformat(value)
    except ValueError as exc:
        raise Rejected('Invalid calendar date') from exc
    require(result <= date.today(), 'Future dates are not accepted')
    return result


def canonical(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')


def digest(obj):
    return hashlib.sha256(canonical(obj)).hexdigest()


def file_hash(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def read(path):
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, 'Duplicate JSON key')
            result[key] = value
        return result
    return json.loads(Path(path).read_text(encoding='utf-8-sig'), object_pairs_hook=pairs,
                      parse_constant=lambda value: (_ for _ in ()).throw(Rejected('Non-finite JSON number')))


def write_new(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('x', encoding='utf-8', newline='\n') as handle:
        json.dump(value, handle, indent=2, ensure_ascii=False, allow_nan=False)
        handle.write('\n')


def field_set(value, label):
    require(isinstance(value, list) and all(isinstance(f, str) and f in FIELDS for f in value), f'{label}: unknown field')
    require(len(set(value)) == len(value), f'{label}: duplicate field')


def approval_template():
    return {'reference': '', 'path': '', 'sha256': '', 'valid_from': '', 'valid_until': '', 'checked_by': ''}


def policy_template():
    return {'schema_version': 1, 'real_collection_enabled': False, 'export_enabled': False,
            'institutional_approval': None, 'rubric': None, 'export_approval': None,
            'reviewers': {}, 'coordinators': {}, 'withdrawn_profile_ids': []}


def profile_template():
    return {'schema_version': 1, 'profile_id': '', 'data_origin': 'SYNTHETIC_DEMO',
            'grades': dict.fromkeys(SUBJECTS), 'interest_totals': dict.fromkeys(FIELDS),
            'missing_evidence': {}, 'participant_experience': None,
            'consent': {'status': 'NOT_APPLICABLE', 'evidence': None},
            'collection_date': '', 'source_reference': '', 'example_or_calibration_exposed': False}


def review_template():
    return {'schema_version': 1, 'review_id': '', 'profile_id': '', 'profile_sha256': '',
            'reviewer_ref': '', 'rubric_revision': '', 'rubric_sha256': '', 'review_date': '',
            'author_type': None, 'independent_review': False, 'ai_or_simulated_label_used': None,
            'field_reviews': {f: {'academic_state': '', 'observed_subjects': [], 'academic_rationale': '',
                                 'interest_total': None, 'interest_rationale': '', 'preparation_needs': ''} for f in FIELDS},
            'supported_fields': [], 'uncertainty': '', 'status': 'in_progress', 'rationale': '',
            'relied_on_nonfeature_evidence': None}


def resolution_template():
    return {'schema_version': 1, 'profile_id': '', 'profile_sha256': '', 'review_ids': [],
            'coordinator_ref': '', 'rubric_revision': '', 'resolution_date': '', 'status': 'unresolved',
            'supported_fields': [], 'final_target_field': None, 'academic_rationale': '',
            'interest_rationale': '', 'uncertainty_resolution': '', 'decision_rationale': '',
            'relied_on_nonfeature_evidence': None}


def validate_profile(profile):
    exact(profile, profile_template(), 'profile')
    require(type(profile['schema_version']) is int and profile['schema_version'] == 1, 'Unsupported schema')
    ident(profile['profile_id'])
    require(profile['data_origin'] in ORIGINS, 'Unknown data origin')
    day(profile['collection_date'])
    text(profile['source_reference'], 'source_reference')
    require(type(profile['example_or_calibration_exposed']) is bool, 'Exposure flag must be boolean')
    exact(profile['grades'], SUBJECTS, 'grades')
    exact(profile['interest_totals'], FIELDS, 'interest_totals')
    missing = []
    for subject, grade in profile['grades'].items():
        require(grade is None or (isinstance(grade, str) and grade in GRADES), 'Invalid grade; missing must be null, never zero/F')
        if grade is None:
            missing.append(subject)
    for field, score in profile['interest_totals'].items():
        require(score is None or (type(score) is int and 3 <= score <= 15), 'Interest totals must be integer 3..15 or null')
        if score is None:
            missing.append('interest_' + field.lower())
    require(len(missing) < 10, 'No observed academic or interest evidence')
    reasons = profile['missing_evidence']
    require(isinstance(reasons, dict) and set(reasons) <= set(FEATURES + ['context']), 'Invalid missing_evidence keys')
    require(set(missing) <= set(reasons), 'Explain every missing value in missing_evidence')
    require(not (set(reasons) & set(FEATURES)) - set(missing), 'Missing-evidence reason conflicts with an observed value')
    for reason in reasons.values():
        text(reason, 'missing evidence reason')
    if profile['participant_experience'] is not None:
        text(profile['participant_experience'], 'participant experience')
    exact(profile['consent'], ['status', 'evidence'], 'consent')
    if profile['data_origin'] == 'SYNTHETIC_DEMO':
        require(profile['consent'] == {'status': 'NOT_APPLICABLE', 'evidence': None}, 'Synthetic data must not claim real consent')
    else:
        require(profile['consent']['status'] == 'GRANTED', 'Real collection requires recorded consent; pending/declined/withdrawn rejected')
    return missing


class Workflow:
    def __init__(self, workspace):
        self.root = Path(workspace).resolve()

    def policy(self):
        result = read(self.root / 'policy.json')
        exact(result, policy_template(), 'policy')
        require(type(result['schema_version']) is int and result['schema_version'] == 1, 'Unsupported policy')
        for flag in ['real_collection_enabled', 'export_enabled']:
            require(type(result[flag]) is bool, 'Policy flags must be booleans')
        require(isinstance(result['withdrawn_profile_ids'], list), 'Invalid withdrawal list')
        for identifier in result['withdrawn_profile_ids']:
            ident(identifier)
        for name in ['reviewers', 'coordinators']:
            require(isinstance(result[name], dict), 'Invalid reviewer/coordinator registry')
        return result

    @contextmanager
    def locked(self):
        lock = self.root / '.write-lock'
        try:
            lock.mkdir()
        except FileExistsError as exc:
            raise Rejected('Workspace busy; never remove a lock while another process is running') from exc
        try:
            yield
        finally:
            lock.rmdir()

    def evidence(self, item, on_date=None):
        exact(item, approval_template(), 'approval/consent evidence')
        text(item['reference'], 'approval reference')
        text(item['checked_by'], 'actual approval verifier reference')
        require(isinstance(item['path'], str) and item['path'] and not Path(item['path']).is_absolute(), 'Evidence path must be relative and local')
        path = (self.root / item['path']).resolve()
        require(path.is_relative_to(self.root) and path.is_file(), 'Evidence file missing or outside workspace')
        require(file_hash(path) == item['sha256'], 'Approval evidence SHA-256 mismatch')
        start = day(item['valid_from'])
        try:
            end = date.fromisoformat(item['valid_until'])
        except (ValueError, TypeError) as exc:
            raise Rejected('Evidence expiry date required') from exc
        require(start <= date.today() <= end, 'Approval/consent is not currently valid')
        if on_date:
            require(start <= day(on_date) <= end, 'Approval/consent did not cover recorded date')

    def rubric(self, policy):
        rubric = policy['rubric']
        exact(rubric, ['revision', 'path', 'sha256', 'approval'], 'approved rubric')
        text(rubric['revision'], 'rubric revision')
        require(isinstance(rubric['path'], str) and not Path(rubric['path']).is_absolute(), 'Rubric path must be local and relative')
        path = (self.root / rubric['path']).resolve()
        require(path.is_relative_to(self.root) and path.is_file(), 'Frozen reviewed rubric missing')
        require(file_hash(path) == rubric['sha256'], 'Rubric changed after approval')
        self.evidence(rubric['approval'])
        return rubric

    def actor(self, policy, kind, ref, on_date):
        ident(ref)
        require(ref in policy[kind], f'Actual {kind} reference must be registered')
        self.evidence(policy[kind][ref], on_date)

    def collection_gate(self, profile, policy):
        validate_profile(profile)
        require(profile['profile_id'] not in policy['withdrawn_profile_ids'], 'Profile withdrawn: collection/export blocked')
        if profile['data_origin'] == 'CONSENTED_REAL':
            require(policy['real_collection_enabled'] is True, 'Real student collection is disabled')
            self.evidence(policy['institutional_approval'], profile['collection_date'])
            self.evidence(profile['consent']['evidence'], profile['collection_date'])

    def load(self, kind, identifier):
        ident(identifier)
        value = read(self.root / kind / (identifier + '.json'))
        exact(value, ['record', 'sha256'], 'stored envelope')
        require(digest(value['record']) == value['sha256'], 'Stored record changed; preserve snapshots')
        key = 'review_id' if kind == 'reviews' else 'profile_id'
        require(value['record'].get(key) == identifier, 'Stored filename/record identifier mismatch')
        return value['record']

    def save(self, kind, identifier, value):
        ident(identifier)
        write_new(self.root / kind / (identifier + '.json'), {'record': value, 'sha256': digest(value)})

    def submit_profile(self, profile):
        with self.locked():
            self.collection_gate(profile, self.policy())
            ident(profile['profile_id'])
            require(not (self.root / 'profiles' / (profile['profile_id'] + '.json')).exists(), 'Duplicate profile ID')
            fingerprint = lambda p: digest([p['grades'], p['interest_totals']])
            for path in (self.root / 'profiles').glob('*.json'):
                old = self.load('profiles', path.stem)
                require(fingerprint(old) != fingerprint(profile), 'Duplicate academic/interest evidence; quarantine and investigate, do not resubmit under another ID')
            self.save('profiles', profile['profile_id'], profile)

    def packet(self, identifier):
        profile = self.load('profiles', identifier)
        policy = self.policy()
        self.collection_gate(profile, policy)
        rubric = self.rubric(policy)
        template = review_template()
        template.update(profile_id=identifier, profile_sha256=digest(profile),
                        rubric_revision=rubric['revision'], rubric_sha256=rubric['sha256'])
        for field in FIELDS:
            template['field_reviews'][field]['interest_total'] = profile['interest_totals'][field]
        # No consent documents, identities, review decisions or example labels in packet.
        evidence = {k: profile[k] for k in ['profile_id', 'data_origin', 'grades', 'interest_totals',
                                          'missing_evidence', 'participant_experience', 'collection_date',
                                          'source_reference', 'example_or_calibration_exposed']}
        return {'evidence': evidence, 'profile_sha256': digest(profile), 'rubric_sha256': rubric['sha256'],
                'rubric_text': (self.root / rubric['path']).read_text(encoding='utf-8'), 'review_form': template}

    def validate_review(self, review, profile, policy):
        exact(review, review_template(), 'review')
        require(type(review['schema_version']) is int and review['schema_version'] == 1, 'Unsupported review schema')
        ident(review['review_id'])
        require(review['profile_id'] == profile['profile_id'] and review['profile_sha256'] == digest(profile), 'Review evidence snapshot mismatch')
        self.actor(policy, 'reviewers', review['reviewer_ref'], review['review_date'])
        require(day(review['review_date']) >= day(profile['collection_date']), 'Review predates collection')
        rubric = self.rubric(policy)
        require(review['rubric_revision'] == rubric['revision'] and review['rubric_sha256'] == rubric['sha256'], 'Review rubric mismatch')
        require(review['author_type'] == 'HUMAN' and review['independent_review'] is True and review['ai_or_simulated_label_used'] is False, 'Requires explicit genuine independent human attestation, not AI/simulated labels')
        require(review['status'] in ['independently_reviewed', 'deferred'], 'Incomplete reviewer record')
        require(type(review['relied_on_nonfeature_evidence']) is bool, 'Declare use of evidence outside model inputs')
        exact(review['field_reviews'], FIELDS, 'five field reviews')
        field_set(review['supported_fields'], 'supported fields')
        for key in ['uncertainty', 'rationale']:
            text(review[key], key)
        for field, item in review['field_reviews'].items():
            exact(item, review_template()['field_reviews'][field], 'field review')
            require(item['academic_state'] in ACADEMIC_STATES, 'Academic evidence state missing')
            require(isinstance(item['observed_subjects'], list) and all(isinstance(s, str) and s in SUBJECTS and profile['grades'][s] is not None for s in item['observed_subjects']), 'Academic citations must reference observed subjects')
            require(len(item['observed_subjects']) == len(set(item['observed_subjects'])), 'Duplicate subject citation')
            require(item['academic_state'] == 'insufficient' or item['observed_subjects'], 'Academic state requires observed evidence')
            score = item['interest_total']
            require((score is None or type(score) is int) and score == profile['interest_totals'][field], 'Interest evidence differs from recorded total')
            for key in ['academic_rationale', 'interest_rationale', 'preparation_needs']:
                text(item[key], key)

    def submit_review(self, review):
        with self.locked():
            profile = self.load('profiles', review['profile_id'])
            policy = self.policy()
            self.collection_gate(profile, policy)
            self.validate_review(review, profile, policy)
            existing = [self.load('reviews', p.stem) for p in (self.root / 'reviews').glob('*.json')]
            relevant = [r for r in existing if r['profile_id'] == profile['profile_id']]
            require(len(relevant) < 2, 'Two review slots already recorded; preserve both')
            require(all(r['reviewer_ref'] != review['reviewer_ref'] for r in relevant), 'Reviewers must be distinct; original review cannot be overwritten')
            self.save('reviews', review['review_id'], review)

    def validate_resolution(self, result, profile, policy):
        exact(result, resolution_template(), 'resolution')
        require(type(result['schema_version']) is int and result['schema_version'] == 1, 'Unsupported resolution schema')
        require(result['profile_id'] == profile['profile_id'] and result['profile_sha256'] == digest(profile), 'Resolution snapshot mismatch')
        self.actor(policy, 'coordinators', result['coordinator_ref'], result['resolution_date'])
        rubric = self.rubric(policy)
        require(result['rubric_revision'] == rubric['revision'], 'Resolution rubric mismatch')
        refs = result['review_ids']
        require(isinstance(refs, list) and len(refs) == 2 and all(isinstance(r, str) for r in refs) and len(set(refs)) == 2, 'Resolution needs two actual review references')
        reviews = [self.load('reviews', ref) for ref in refs]
        for review in reviews:
            self.validate_review(review, profile, policy)
            require(day(result['resolution_date']) >= day(review['review_date']), 'Resolution predates a review')
        require(len({r['reviewer_ref'] for r in reviews}) == 2, 'Two distinct human reviewers required')
        require(result['coordinator_ref'] not in {r['reviewer_ref'] for r in reviews}, 'Use a separate coordinator')
        field_set(result['supported_fields'], 'resolved supported fields')
        require(result['status'] in ['consensus', 'adjudicated', 'unresolved', 'deferred'], 'Invalid resolution status')
        require(type(result['relied_on_nonfeature_evidence']) is bool, 'Declare resolution evidence outside features')
        for key in ['academic_rationale', 'interest_rationale', 'uncertainty_resolution', 'decision_rationale']:
            text(result[key], key)
        target = result['final_target_field']
        if result['status'] in ['unresolved', 'deferred']:
            require(target is None, 'Unresolved/deferred cases must retain null final targets')
        else:
            require(target in FIELDS and result['supported_fields'] == [target], 'A resolved single label requires exactly one justified supported field')
            require(all(r['status'] == 'independently_reviewed' for r in reviews), 'Deferred reviews cannot produce a final label')
            support = [set(r['supported_fields']) for r in reviews]
            require(target in set.union(*support), 'Final field not supported by either review')
            if result['status'] == 'consensus':
                require(all(s == {target} for s in support), 'Consensus requires both reviewers to independently support exactly the final field; otherwise adjudicate or defer')
            for review in reviews:
                item = review['field_reviews'][target]
                require(item['observed_subjects'] and item['academic_state'] != 'insufficient' and item['interest_total'] is not None, 'Final target lacks recorded academic/interest evidence')
        return reviews

    def submit_resolution(self, result):
        with self.locked():
            profile = self.load('profiles', result['profile_id'])
            policy = self.policy()
            self.collection_gate(profile, policy)
            self.validate_resolution(result, profile, policy)
            self.save('resolutions', profile['profile_id'], result)

    def audit(self):
        """Read-only workspace validation, including orphan reviews/resolutions."""
        policy = self.policy()
        profiles, reviews, resolutions, errors, cases = {}, [], [], [], []
        fingerprints = set()
        for path in sorted((self.root / 'profiles').glob('*.json')):
            try:
                p = self.load('profiles', path.stem)
                self.collection_gate(p, policy)
                fingerprint = digest([p['grades'], p['interest_totals']])
                require(fingerprint not in fingerprints, 'Duplicate academic/interest evidence')
                fingerprints.add(fingerprint)
                profiles[path.stem] = p
            except (Rejected, OSError, ValueError, TypeError, KeyError) as exc:
                errors.append({'record': path.name, 'reason': str(exc) if isinstance(exc, Rejected) else 'Malformed profile'})
        for kind, destination in [('reviews', reviews), ('resolutions', resolutions)]:
            for path in sorted((self.root / kind).glob('*.json')):
                try:
                    r = self.load(kind, path.stem)
                    require(r['profile_id'] in profiles, 'Missing or invalid parent profile')
                    p = profiles[r['profile_id']]
                    if kind == 'reviews':
                        self.validate_review(r, p, policy)
                    else:
                        self.validate_resolution(r, p, policy)
                    destination.append(r)
                except (Rejected, OSError, ValueError, TypeError, KeyError) as exc:
                    errors.append({'record': path.name, 'reason': str(exc) if isinstance(exc, Rejected) else 'Missing or malformed linked record'})
        for identifier, profile in profiles.items():
            rs = [r for r in reviews if r['profile_id'] == identifier]
            if len(rs) > 2 or len({r['reviewer_ref'] for r in rs}) != len(rs):
                errors.append({'record': identifier, 'reason': 'More than two reviews or repeated reviewer'})
            resolution = next((r for r in resolutions if r['profile_id'] == identifier), None)
            cases.append({'profile_id': identifier, 'data_origin': profile['data_origin'],
                          'missing_features': validate_profile(profile), 'recorded_reviews': len(rs),
                          'resolution_status': resolution['status'] if resolution else 'not_recorded'})
        return {'valid_record_structure': not errors, 'profile_count': len(profiles),
                'review_count': len(reviews), 'resolution_count': len(resolutions),
                'cases': cases, 'errors': errors,
                'notice': 'Valid records do not mean approved labels, completed workflow or export permission.'}

    def export_plan(self, selection):
        exact(selection, ['dataset_revision', 'profile_ids'], 'export selection')
        ident(selection['dataset_revision'])
        ids = selection['profile_ids']
        require(isinstance(ids, list) and ids and all(isinstance(i, str) for i in ids) and len(ids) == len(set(ids)), 'Explicit unique nonempty profile selection required')
        policy = self.policy()
        bundles, errors = [], []
        for identifier in ids:
            try:
                profile = self.load('profiles', identifier)
                self.collection_gate(profile, policy)
                require(not validate_profile(profile), 'Incomplete features: retain missing values; export deferred, not imputed')
                result = self.load('resolutions', identifier)
                reviews = self.validate_resolution(result, profile, policy)
                require(result['status'] in ['consensus', 'adjudicated'], 'Unresolved/deferred target excluded')
                require(not result['relied_on_nonfeature_evidence'] and all(not r['relied_on_nonfeature_evidence'] for r in reviews), 'Label depends on evidence outside proposed predictors; revise task before export')
                bundles.append({'profile': profile, 'reviews': reviews, 'resolution': result})
            except (Rejected, OSError, ValueError) as exc:
                errors.append({'profile_id': identifier, 'reason': str(exc) if isinstance(exc, Rejected) else 'Missing or malformed stored record'})
        fingerprint = lambda b: digest([b['profile']['grades'], b['profile']['interest_totals']])
        if len({fingerprint(b) for b in bundles}) != len(bundles):
            errors.append({'reason': 'Duplicate feature evidence in selected records'})
        try:
            rubric = self.rubric(policy)
            bundle_hash = digest({'selection': selection, 'records': bundles, 'rubric_sha256': rubric['sha256']}) if not errors else None
            require(policy['export_enabled'], 'Research training export is disabled')
            grant = policy['export_approval']
            exact(grant, ['evidence', 'dataset_revision', 'bundle_sha256'], 'export approval')
            self.evidence(grant['evidence'])
            require(grant['dataset_revision'] == selection['dataset_revision'] and bundle_hash == grant['bundle_sha256'] and bundle_hash, 'Export approval must match exact selection and reviewed bundle hash')
        except (Rejected, OSError, ValueError) as exc:
            if 'bundle_hash' not in locals():
                bundle_hash = None
            errors.append({'reason': str(exc) if isinstance(exc, Rejected) else 'Missing or malformed approval'})
        return {'eligible': not errors, 'bundle_sha256': bundle_hash, 'errors': errors, 'selected_count': len(ids)}, bundles

    def export(self, selection):
        with self.locked():
            report, bundles = self.export_plan(selection)
            require(report['eligible'], 'Export rejected: ' + json.dumps(report['errors']))
            output = self.root / 'exports' / selection['dataset_revision']
            output.mkdir(parents=True, exist_ok=False)
            # Exact whitelist only: no names, IDs, dates, consent or review metadata.
            with (output / 'training.csv').open('x', encoding='utf-8', newline='') as handle:
                writer = csv.DictWriter(handle, fieldnames=FEATURES + ['target_field'])
                writer.writeheader()
                for bundle in bundles:
                    p = bundle['profile']
                    writer.writerow({**p['grades'], **{'interest_' + f.lower(): p['interest_totals'][f] for f in FIELDS},
                                     'target_field': bundle['resolution']['final_target_field']})
            provenance = []
            for index, bundle in enumerate(bundles, 1):
                p = bundle['profile']
                provenance.append({'csv_data_row': index, 'profile_id': p['profile_id'], 'data_origin': p['data_origin'],
                                   'profile_sha256': digest(p), 'review_sha256': {r['review_id']: digest(r) for r in bundle['reviews']},
                                   'reviewer_refs': [r['reviewer_ref'] for r in bundle['reviews']],
                                   'resolution_sha256': digest(bundle['resolution']), 'rubric_revision': bundle['resolution']['rubric_revision'],
                                   'example_or_calibration_exposed': p['example_or_calibration_exposed']})
            all_ids = {p.stem for p in (self.root / 'profiles').glob('*.json')}
            write_new(output / 'provenance.json', {'research_only': True, 'not_real_outcome_validation': True,
                      'dataset_revision': selection['dataset_revision'], 'bundle_sha256': report['bundle_sha256'],
                      'policy_sha256': digest(self.policy()), 'training_sha256': file_hash(output / 'training.csv'),
                      'authorization_snapshot': self.policy(),
                      'consent_evidence': {b['profile']['profile_id']: b['profile']['consent'] for b in bundles},
                      'rows': provenance, 'not_selected_profile_ids': sorted(all_ids - set(selection['profile_ids']))})
            # Consumers must require this marker. A partial export is never ready.
            write_new(output / 'COMPLETE.json', {'training_sha256': file_hash(output / 'training.csv'),
                      'provenance_sha256': file_hash(output / 'provenance.json')})
            return output


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace', type=Path, default=ROOT / 'local_workspace')
    sub = parser.add_subparsers(dest='command', required=True)
    sub.add_parser('init')
    sub.add_parser('audit')
    for name in ['validate-profile', 'submit-profile', 'submit-review', 'submit-resolution', 'export-check', 'export']:
        command = sub.add_parser(name)
        command.add_argument('file', type=Path)
    packet = sub.add_parser('packet')
    packet.add_argument('profile_id')
    packet.add_argument('output', type=Path)
    args = parser.parse_args(argv)
    work = Workflow(args.workspace)
    try:
        if args.command == 'init':
            work.root.mkdir(parents=True, exist_ok=False)
            write_new(work.root / 'policy.json', policy_template())
            for folder in ['profiles', 'reviews', 'resolutions', 'evidence', 'exports']:
                (work.root / folder).mkdir()
            print('Initialized empty local workspace. Real collection and exports DISABLED.')
        elif args.command == 'packet':
            write_new(args.output, work.packet(args.profile_id))
            print('Packet created without other reviewer decisions.')
        elif args.command == 'audit':
            report = work.audit()
            print(json.dumps(report, indent=2))
            return 0 if report['valid_record_structure'] else 2
        else:
            record = read(args.file)
            if args.command == 'validate-profile':
                work.collection_gate(record, work.policy())
                print(json.dumps({'valid': True, 'missing_features': validate_profile(record), 'saved': False}))
            elif args.command == 'export-check':
                report, _ = work.export_plan(record)
                print(json.dumps(report, indent=2))
                return 0 if report['eligible'] else 2
            elif args.command == 'export':
                print(work.export(record))
            else:
                getattr(work, args.command.replace('-', '_'))(record)
                print('Recorded locally; no production changes.')
        return 0
    except (Rejected, OSError, ValueError, TypeError, KeyError) as exc:
        # Do not echo input data, identifiers, consent documents or personal details.
        print('REJECTED: ' + (str(exc) if isinstance(exc, Rejected) else 'Invalid input, missing file or destination already exists'), file=sys.stderr)
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
