"""Generate blank research forms and schema; never load student/profile data."""
from workflow import (ROOT, SUBJECTS, FIELDS, FEATURES, GRADES, ORIGINS,
                      approval_template, policy_template, profile_template,
                      review_template, resolution_template, write_new)


def schema():
    """Machine-readable field contract plus cross-record validation specification."""
    return {
        'schema_version': 1,
        'format': 'EduPath research contract; cross-record validator: workflow.py (not JSON Schema)',
        'unknown_fields': 'rejected at every validated record/object boundary',
        'profile': {
            'required_keys': list(profile_template()),
            'profile_id': 'Pseudonym matching [A-Z][A-Z0-9]{0,15}-[A-Z0-9]{3,24}; one collection per participant ID',
            'data_origin': ORIGINS,
            'grades': {'required_subjects': SUBJECTS, 'values': GRADES + [None]},
            'interest_totals': {'required_fields': FIELDS, 'integer_min': 3, 'integer_max': 15, 'nullable': True},
            'missing_evidence': 'Map each null feature name to its reason; optional context reason. No false missing flags.',
            'participant_experience': 'null or participant-supplied redacted text; never infer skills',
            'consent': 'SYNTHETIC_DEMO: NOT_APPLICABLE/null; CONSENTED_REAL: GRANTED + verified local evidence',
            'collection_date': 'Actual ISO YYYY-MM-DD, not future. Never substitute current date for unknown collection date.',
            'source_reference': 'Non-identifying source lineage reference, not a student name or contact detail',
            'example_or_calibration_exposed': 'Boolean; true for prior examples/calibration. Not a model input.'
        },
        'review': {
            'required_keys': list(review_template()), 'field_keys': list(review_template()['field_reviews']['Computing']),
            'status': ['independently_reviewed', 'deferred'],
            'academic_state': ['supported', 'mixed', 'needs_preparation', 'insufficient'],
            'supported_fields': 'Unique subset of five fields, including empty/multiple',
            'attestation': 'Actual registered HUMAN reviewer; independent_review=true; ai_or_simulated_label_used=false',
            'snapshot': 'Profile digest + approved rubric revision/digest must match frozen records',
            'field_evidence': 'All five fields: observed non-missing subjects, academic rationale, exact interest total, interest rationale, preparation needs',
            'nonfeature_evidence': 'Explicit boolean; reliance on experience/context not in proposed predictors blocks export'
        },
        'resolution': {
            'required_keys': list(resolution_template()), 'statuses': ['consensus', 'adjudicated', 'unresolved', 'deferred'],
            'review_ids': 'Exactly two stored reviews by distinct registered humans; third coordinator reference',
            'unresolved_or_deferred': 'final_target_field=null; uncertainty and both evidence rationales required',
            'consensus': 'Both reviews independently support exactly one identical field; no deferred reviews',
            'adjudicated': 'Coordinator documents narrowed single field from reviewer-supported candidates and resolves disagreements',
            'final_target_field': 'No automatic assignment; one of five fields only after documented resolution',
            'academic_interest_evidence': 'Final field needs actual academic citations and interest evidence in both reviews'
        },
        'policy': {'required_keys': list(policy_template()), 'default_real_collection': False, 'default_export': False,
                   'evidence_required_keys': list(approval_template()),
                   'rubric_keys': ['revision', 'path', 'sha256', 'approval'],
                   'export_approval_keys': ['evidence', 'dataset_revision', 'bundle_sha256'],
                   'actor_registries': 'reviewers/coordinators maps: actual pseudonymous reference -> evidence object',
                   'evidence_paths': 'Existing local file relative to workspace, SHA256 matched, current validity and covered action date',
                   'withdrawn_profile_ids': 'Pseudonyms blocked from new use/export, never deleted automatically'},
        'export': {'training_columns_in_order': FEATURES + ['target_field'],
                   'provenance_only': ['profile_id', 'data_origin', 'reviewer_refs', 'rubric_revision', 'hashes', 'exposure', 'row_number'],
                   'requirements': ['complete features', 'two complete genuine human reviews', 'single justified resolution',
                                    'current approval/consent', 'approved rubric', 'explicit exact-bundle export approval',
                                    'no reliance on evidence outside predictors', 'new output revision'],
                   'default': 'blocked; no training or integration'},
        'security_limit': 'Local research process, not an authenticated multi-user service. Hashes/attestations do not prove genuine people, documents or independence.'
    }


def main():
    assets = {'profile.json': profile_template(), 'review.json': review_template(),
              'resolution.json': resolution_template(), 'policy.json': policy_template(),
              'approval-evidence.json': approval_template(),
              'selection.json': {'dataset_revision': '', 'profile_ids': []}}
    for name, value in assets.items():
        write_new(ROOT / 'templates' / name, value)
    write_new(ROOT / 'research-schema.json', schema())
    print('Blank templates created. No approvals, people, profile observations or labels supplied.')


if __name__ == '__main__':
    main()
