// Presentation only: do not classify, score, infer prerequisites, or mutate snapshots.
const supported = new Set(['UiTM', 'UTM', 'UTHM', 'UPSI']);
const list = (value) => Array.isArray(value) ? value : [];
export function roadmapModel(saved) {
  const trace = saved?.decisionTrace || {};
  const catalogue = trace.catalogueSnapshot || saved || {};
  const options = list(trace.programmeOptions);
  const selected = catalogue.programme;
  const candidates = trace.catalogueVersion ? [] : [...(selected ? [{ programme: selected, eligibility: trace.eligibility }] : []), ...options];
  const seen = new Set();
  const programmes = candidates.filter((option) => {
    const p = option?.programme;
    if (!p || !supported.has(p.university?.universityCode) || seen.has(p.id ?? p.programmeCode)) return false;
    seen.add(p.id ?? p.programmeCode);
    return true;
  });
  const pathways = new Map();
  for (const pathway of [catalogue.pathway, ...programmes.map(({ programme }) => programme.pathway)]) {
    if (pathway) pathways.set(pathway.id ?? pathway.pathwayId ?? pathway.name, pathway);
  }
  return {
    trace, subjectPackage: catalogue.subjectPackage, programmes, pathways: [...pathways.values()],
    preUniversityOptions:list(trace.verifiedOfferings).filter(o=>['FOUNDATION','MATRICULATION','STPM','DIPLOMA'].includes(o.programme?.level)),
    generalPathways:list(trace.generalPathways).filter(p=>!pathways.has(p.id??p.pathwayId??p.name)),
    analysis: trace.inputSnapshot?.analysis || trace.assessmentInputs || null,
    academics: list(trace.inputSnapshot?.academicResults),
    careers: [...new Set([...list(saved?.careers), ...programmes.flatMap(({ programme }) => list(programme.careers))])]
  };
}
export function latestCompleted(attempts) {
  return list(attempts).filter((a) => a.completedAt).sort((a, b) =>
    new Date(b.completedAt) - new Date(a.completedAt) || String(b.id).localeCompare(String(a.id)))[0] || null;
}
export function recordedPrerequisite(programme) {
  const requirements = programme?.university?.entryRequirements;
  return list(requirements?.programmes).find((r) => r.programmeCode === programme.programmeCode) || null;
}
export function safeSource(url) {
  try { return new URL(url).protocol === 'https:' ? url : null; } catch { return null; }
}
export function legacyRoadmapLocation(id, search = '', hash = '') {
  return '/student/roadmap' + (id ? '/' + encodeURIComponent(id) : '') + search + hash;
}
