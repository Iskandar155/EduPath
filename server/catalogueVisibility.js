// Educational reference visibility is independent of admission verification.
// Keep explicit withdrawals and archive states private; never rewrite metadata.
export const hiddenStates = ['INACTIVE', 'HIDDEN', 'ARCHIVED', 'DELETED', 'DISABLED'];
export const referenceProgrammeWhere = {
  status: 'ACTIVE', verificationStatus: { notIn: hiddenStates },
  OR: [
    { university: { status: 'ACTIVE', universityCode: { in: ['UiTM', 'UPSI', 'UTHM', 'UTM'] } } },
    { universityId: null, provider: { code: 'KPM' } }
  ]
};
export const referenceOfferingWhere = {
  verificationStatus: { notIn: hiddenStates }, programme: referenceProgrammeWhere
};
export function isReferenceVisible(o) {
  const p = o?.programme;
  return Boolean(p && p.status === 'ACTIVE' && !hiddenStates.includes(p.verificationStatus) &&
    !hiddenStates.includes(o.verificationStatus) &&
    ((p.university?.status === 'ACTIVE' && ['UiTM','UPSI','UTHM','UTM'].includes(p.university.universityCode)) ||
      (p.universityId == null && p.provider?.code === 'KPM')));
}
// A stable read-only adapter for pre-offering catalogue records. Never inserts
// duplicate offerings just to make an existing programme visible.
export function legacyReference(programme) {
  return {id:`programme-${programme.id}`,programmeId:programme.id,programme,
    verificationStatus:programme.verificationStatus,requirements:[],nextSteps:[],
    academicSession:null,campus:null,studyMode:null,source:null};
}
