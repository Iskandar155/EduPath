// Real, frozen catalogue identity/requirements; synthetic academics only.
// No database reads or writes. The model and recommendation algorithm are not
// under test here; one real catalogue offering isolates presentation behaviour.
import { catalogueRows } from './fiveFieldIntegration.js';
import { mockRepository } from './courseRecommendation.js';
import { previewCourseRecommendations } from '../../server/courseRecommendation.js';
import { generateCourseRoadmap } from '../../server/courseRoadmap.js';
export function dataEngineeringFixture() {
  const row = structuredClone(catalogueRows.find(o => o.programmeId === 414 && o.id === 376));
  if (!row || row.programme.officialCode !== 'UT6481002') throw new Error('Frozen Data Engineering identity changed; inspect fixture.');
  const { db } = mockRepository({ offerings: [row] });
  const request = { mode: 'CUSTOM', selectedField: 'COMPUTING' };
  return { row, db, request, async generate() {
    const preview = await previewCourseRecommendations(db, 101, request);
    return generateCourseRoadmap(db, 101, { request, programmeId: 414, offeringId: 376, revision: preview.revision });
  } };
}
