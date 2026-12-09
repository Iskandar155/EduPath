// Read-only projections of recorded evidence, shared by the course roadmap and
// its PDF. Never parse prose, evaluate admission, or rewrite saved snapshots.
import { GRADE_SCALES } from './entryRequirements.js';
import { QUALIFICATION_ROUTES } from './qualificationRoutes.js';

export function officialCourseSource(value, provider) {
  const domain = { UiTM: 'uitm.edu.my', UTM: 'utm.my', UTHM: 'uthm.edu.my', UPSI: 'upsi.edu.my', KPM: 'moe.gov.my' }[provider];
  try {
    const u = new URL(value), domains = provider === 'KPM' ? ['moe.gov.my', 'mpm.edu.my'] : [domain];
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && domains.some(d => d && (u.hostname === d || u.hostname.endsWith('.' + d))) ? value : null;
  } catch { return null; }
}

export function sourceBackedRequirements(offering, provider, officialCode) {
  const id = offering?.offeringId ?? offering?.id;
  return (offering?.requirements || []).filter(r => id != null && r.offeringId === id &&
    officialCourseSource(r.sourceUrl, provider) &&
    (r.academicSession == null || r.academicSession === offering.academicSession) &&
    (!r.conditions?.programmeCode || r.conditions.programmeCode === officialCode) &&
    !['ARCHIVED', 'DELETED', 'HIDDEN', 'INACTIVE'].includes(r.verificationStatus));
}

export function qualificationRouteName(route, t) {
  const names = { STPM: ['STPM / Tingkatan 6', 'STPM / Form 6'], MATRICULATION: ['Matrikulasi', 'Matriculation'], FOUNDATION: ['Asasi', 'Foundation'], DIPLOMA: ['Diploma', 'Diploma'], OTHER: ['Kelayakan lain', 'Other qualifications'] };
  return names[route] ? t(...names[route]) : route;
}

export function recordedQualificationRoutes(offering, provider, officialCode) {
  const records = sourceBackedRequirements(offering, provider, officialCode).filter(r =>
    r.conditions?.rules || r.conditions?.subjectGroups?.length || r.conditions?.officialText?.trim());
  return QUALIFICATION_ROUTES.filter(route => route !== 'SPM').flatMap(route => {
    const requirements = records.filter(r => r.qualificationRoute === route);
    return requirements.length ? [{ route, requirements, fullyVerified: requirements.every(r => r.verificationStatus === 'VERIFIED'), sources: [...new Set(requirements.map(r => r.sourceUrl))] }] : [];
  });
}

// Retain unknown branches in place: removing a branch of ANY/AT_LEAST would
// turn alternatives into compulsory conditions. Only typed, valid leaves are
// summarised. The untouched original is available for expandable details.
export function requirementPresentationTree(rule, depth = 0) {
  const detail = () => ({ type: 'DETAIL', original: rule ?? null });
  if (!rule || typeof rule !== 'object' || depth > 8) return detail();
  if (['ALL', 'ANY', 'AT_LEAST'].includes(rule.type)) {
    if (!Array.isArray(rule.children) || !rule.children.length || rule.children.length > 50 ||
      (rule.type === 'AT_LEAST' && !(Number.isInteger(rule.count) && rule.count > 0 && rule.count <= rule.children.length))) return detail();
    return { ...rule, original: rule, children: rule.children.map(n => requirementPresentationTree(n, depth + 1)) };
  }
  const grade = GRADE_SCALES[rule.qualification]?.includes(rule.minimum);
  const count = Number.isInteger(rule.count) && rule.count > 0 && rule.count <= 20;
  const valid = rule.type === 'GRADE' && grade && typeof rule.subject === 'string' && rule.subject.trim() ||
    rule.type === 'SUBJECT_COUNT' && grade && count ||
    rule.type === 'CREDITS' && rule.qualification === 'SPM' && rule.minimum === 'C' && count ||
    rule.type === 'CGPA' && GRADE_SCALES[rule.qualification] && rule.qualification !== 'SPM' && typeof rule.minimum === 'number' && rule.minimum >= 0 && rule.minimum <= 4 ||
    rule.type === 'MUET' && ['CEFR', 'LEGACY'].includes(rule.scale) && typeof rule.minimum === 'number' && rule.minimum >= 1 && rule.minimum <= (rule.scale === 'CEFR' ? 5 : 6) && (rule.scale !== 'LEGACY' || Number.isInteger(rule.minimum)) ||
    rule.type === 'QUALIFICATION' && typeof rule.value === 'string' && rule.value.trim();
  return valid ? { ...rule } : detail();
}
export function identifiableConditions(tree) {
  return tree.children ? tree.children.reduce((n, c) => n + identifiableConditions(c), 0) : tree.type === 'DETAIL' ? 0 : 1;
}
export function hasDetailConditions(tree) {
  return tree.type === 'DETAIL' || !!tree.children?.some(hasDetailConditions);
}

export function recordedCareerExamples(snapshot) {
  // Existing builder already requires sourced catalogue enrichment. Older
  // snapshots have no status property: preserve their official-source examples.
  return (snapshot.careers || []).filter(c => typeof c.name === 'string' && c.name.trim() &&
    officialCourseSource(c.sourceUrl, snapshot.programme.university.code) &&
    (!c.verificationStatus || c.verificationStatus === 'VERIFIED'));
}
