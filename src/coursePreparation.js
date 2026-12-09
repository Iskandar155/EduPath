import { sourceBackedRequirements } from '../shared/courseRoadmapPresentation.js';
import { GRADE_SCALES } from '../shared/entryRequirements.js';

// Read-only presentation projection. Never parse officialText or trust an old
// flattened preparationSubjects list as evidence of mandatory school subjects.
export function preparationEvidence(offering, provider, officialCode) {
  return sourceBackedRequirements(offering, provider, officialCode).flatMap(r => {
    const c = r.conditions || {};
    const subjects = new Set(); let count = 0;
    function walk(n) {
      if (!n || typeof n !== 'object') return { type: 'DETAIL' };
      if (['ALL','ANY','AT_LEAST'].includes(n.type) && Array.isArray(n.children) && n.children.length &&
        (n.type !== 'AT_LEAST' || Number.isInteger(n.count) && n.count > 0 && n.count <= n.children.length)) {
        return { type: n.type, ...(n.type === 'AT_LEAST' ? { count: n.count } : {}), children: n.children.map(walk) };
      }
      if (n.qualification === 'SPM' && GRADE_SCALES.SPM.includes(n.minimum)) {
        if (n.type === 'GRADE' && typeof n.subject === 'string' && n.subject.trim()) {
          subjects.add(n.subject); count++; return structuredClone(n);
        }
        if (['CREDITS','SUBJECT_COUNT'].includes(n.type) && Number.isInteger(n.count) && n.count > 0) {
          count++; return structuredClone(n);
        }
      }
      // Keep a placeholder for omitted leaves, including branches of OR and
      // AT_LEAST. Dropping them would falsely make remaining SPM leaves compulsory.
      return { type: 'DETAIL' };
    }
    let rules = c.rules;
    // Legacy typed groups have no qualification property: only an explicit SPM
    // route supports interpreting them as SPM. Unknown operators stay unavailable.
    if (!rules && r.qualificationRoute === 'SPM' && Array.isArray(c.subjectGroups) && c.subjectGroups.length) {
      rules = { type: 'ALL', children: c.subjectGroups.map(g => {
        const children = (g.subjects || []).map(s => ({ type: 'GRADE', qualification: 'SPM', subject: s.name, minimum: s.minimumGrade }));
        const n = g.minimumCount ?? g.count ?? 1;
        if (g.operator === 'ALL' && (g.minimumCount == null || g.minimumCount === children.length)) return { type: 'ALL', children };
        if (g.operator === 'ANY') return { type: n === 1 ? 'ANY' : 'AT_LEAST', count: n, children };
        if (g.operator === 'AT_LEAST') return { type: 'AT_LEAST', count: n, children };
        return null;
      }) };
    }
    const tree = walk(rules);
    return [{ requirement: r, tree, subjects: [...subjects], hasSpm: count > 0 }];
  });
}
