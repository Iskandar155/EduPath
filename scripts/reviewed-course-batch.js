import assert from 'node:assert/strict';
import { offeringInclude } from '../server/catalogue.js';
import { previewCourseDetails, applyCourseDetails, publicCourse } from '../server/courseDetails.js';
import { isApproved, previewApproval, applyApproval } from '../server/catalogueApproval.js';

// Uses an existing outer transaction. All facts + previously granted display
// approvals commit together. Never grants first-time approval to pending rows.
export async function applyReviewedCourseBatch(tx, bundle) {
  const proxy = new Proxy(tx, { get(target, key) {
    if (key === '$transaction') return fn => fn(proxy);
    const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
  } });
  const before = await tx.programmeOffering.findMany({ include: offeringInclude, orderBy: { id: 'asc' } });
  const oldApprovals = before.filter(isApproved).map(o => o.id);
  const ids = bundle.manifest.records.map(r => r.offeringId);
  assert.deepEqual(before.filter(o => ids.includes(o.id) && isApproved(o)).map(o => o.id), [...bundle.retainedApprovals].sort((a,b) => a-b), 'Approved selection changed; preview again');
  const fresh = await previewCourseDetails(tx, bundle.manifest);
  assert.equal(fresh.previewHash, bundle.preview.previewHash, 'Preview is stale; do not apply');
  for (const row of fresh.rows) for (const change of row.changes) {
    assert.ok(['campus', 'duration'].includes(change.field), 'Only reviewed campus/duration enrichment is allowed');
    assert.equal(change.before, null, 'This batch must not replace existing facts');
  }
  const changed = await applyCourseDetails(proxy, bundle.manifest, fresh.previewHash, 'user-approved-four-university-facts', true);
  let revalidated = 0;
  if (bundle.retainedApprovals.length) {
    const selection = { ids: bundle.retainedApprovals }, review = await previewApproval(tx, selection);
    assert.equal(review.blocked, 0, 'Cannot retain approval; rollback entire enrichment');
    revalidated = (await applyApproval(proxy, selection, review.previewHash, 'user-approved-retain-existing-display', true)).approved;
  }
  const after = await tx.programmeOffering.findMany({ include: offeringInclude, orderBy: { id: 'asc' } });
  assert.deepEqual(after.filter(isApproved).map(o => o.id), oldApprovals, 'No pending offerings may be approved, and no approved offerings may disappear');
  for (const r of bundle.manifest.records) {
    const c = publicCourse(after.find(o => o.id === r.offeringId));
    for (const [field, value] of Object.entries(r.facts)) assert.equal(c.facts[field], value);
  }
  return { ...changed, revalidated, totalApprovedUnchanged: oldApprovals.length, studentRecordsTouched: 0 };
}
