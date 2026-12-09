"""Experimental features only. No admissions, interests, IDs or human approvals."""
SUBJECTS = ['MATH', 'SCI', 'BI', 'BM', 'HIST', 'CS', 'DT', 'ADDMATH', 'GEO', 'ISL', 'PJPK', 'PSV']
POINTS = {'A+': 10, 'A': 9, 'A-': 8, 'B+': 7, 'B': 6, 'C+': 5.5, 'C': 5, 'D': 3, 'E': 1, 'F': 0}
LABELS = ['PREPARATION_FOCUS', 'MIXED_FOUNDATION', 'HIGHER_RECORDED_FOUNDATION']
FEATURES = ['relevant_mean', 'relevant_min', 'relevant_count'] + ['relevance_' + s for s in SUBJECTS]
VERSION = 'synthetic-course-alignment-v1'
WARNING = 'Experimental agreement with a provisional synthetic policy, NOT educational suitability, expert review or admission eligibility.'

def features(grades, subjects):
    if not isinstance(grades, dict) or not subjects or len(set(subjects)) != len(subjects) or not set(subjects) <= set(SUBJECTS):
        raise ValueError('Invalid academic evidence contract')
    values = []
    for s in subjects:
        grade = grades.get(s)
        if grade is None or grade == '':
            return None  # Missing is unknown, never an F or zero.
        if grade not in POINTS:
            raise ValueError('Invalid recorded grade')
        values.append(POINTS[grade])
    return [sum(values) / len(values), min(values), len(values)] + [int(s in subjects) for s in SUBJECTS]

def provisional_label(x):
    if x is None:
        return None
    # Simulation thresholds are a declared research assumption, not official
    # Form 3 minima or a course admission rule. No course-specific weights.
    if x[0] >= 7 and x[1] >= 5:
        return LABELS[2]
    if x[0] >= 5:
        return LABELS[1]
    return LABELS[0]
