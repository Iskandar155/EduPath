import {createHash} from 'node:crypto';

// A later edit to a condition, pathway or campus invalidates this review.
export function siteDigest(o,requirements) {
  const clauses=requirements.map(r=>[r.id,r.offeringId,r.qualificationRoute,r.scope,r.sourceUrl,
    r.academicSession,r.verificationStatus,r.conditions]).sort(([a],[b])=>a-b);
  return createHash('sha256').update(JSON.stringify([o.id,o.programmeId,o.identityKey,o.campus,
    o.studyMode,o.academicSession,clauses])).digest('hex');
}
