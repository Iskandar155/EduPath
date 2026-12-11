import test from 'node:test';
import assert from 'node:assert/strict';
import { dataEngineeringFixture } from '../fixtures/courseRoadmapPresentation.js';
import { writeCourseRoadmapReport } from '../../server/roadmapReport.js';

test('course PDF retains six stages, full additional conditions and source-backed preparation without changing history', async () => {
  const s = await dataEngineeringFixture().generate();
  // Older flattened lists are not sufficient source evidence.
  s.preparationSubjects = ['SYNTHETIC unsupported subject'];
  s.offering.requirements[0].conditions.additional = ['SYNTHETIC additional planning condition'];
  const before = JSON.stringify(s), lines = [];
  writeCourseRoadmapReport({ fontSize() { return this; }, text(v) { lines.push(v); return this; } }, s);
  const text = lines.join('\n');
  for (let n = 1; n <= 6; n++) assert.match(text, new RegExp('Stage ' + n + ' -'));
  assert.match(text, /SYNTHETIC additional planning condition/);
  assert.doesNotMatch(text, /SYNTHETIC unsupported subject/);
  assert.match(text, /At least 1 of:/);
  assert.match(text, /Matriculation/);
  assert.match(text, /Offering ID: 376/);
  assert.equal(JSON.stringify(s), before);
});
