import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { comparePathwayProfile, pathwayDisplayName, buildPathwayAlignment } from '../../src/pathwayCompare.js';
import { registerRoadmapRoutes } from '../../server/roadmapRoutes.js';

test('pathway comparison profiles stay neutral, bilingual and free of fabricated metrics or Decision Tree wording', () => {
  const pathways = [
    { id: 'PW002', key: 'MATRICULATION', name: 'Matriculation', type: 'Pre-University', programmeCount: 0, supportedFields: [] },
    { id: 'PW004', key: 'DIPLOMA', name: 'Diploma', type: 'Vocational', programmeCount: 4, supportedFields: ['COMPUTING', 'ICT'] },
    { id: 'PW001', key: 'STPM', name: 'STPM', type: 'Pre-University', programmeCount: 0, supportedFields: [] },
    { id: 'PW003', key: 'FOUNDATION', name: 'Foundation', type: 'Pre-University', programmeCount: 2, supportedFields: ['COMPUTING'] },
    { id: 'CUSTOM', key: 'CUSTOM_ROUTE', name: 'Custom Route', type: 'Other', description: 'Recorded DB description.', programmeCount: 0, supportedFields: [] }
  ];
  const assessment = {
    status: 'COMPLETED',
    version: 'academic-interest-v2',
    primaryTies: ['COMPUTING'],
    ranking: [{ category: 'COMPUTING', score: 14, percentage: 93.3, rank: 1 }]
  };
  for (const lang of ['en', 'bm']) {
    for (const pathway of pathways) {
      const info = comparePathwayProfile(pathway, assessment, lang);
      const text = [info.strengths, info.weaknesses, info.challenges, info.alignment, info.note].join(' ');
      assert.ok(info.strengths && info.weaknesses && info.challenges && info.alignment);
      assert.doesNotMatch(text, /decision tree|pokok keputusan/i);
      assert.doesNotMatch(text, /\bbest option\b|\bpilihan terbaik\b|\brecommended winner\b/i);
      assert.doesNotMatch(text, /\d+\s*%/);
      assert.ok(pathwayDisplayName(pathway, lang).length > 0);
    }
  }
  const incomplete = buildPathwayAlignment(pathways[1], { status: 'NOT_COMPLETED' }, 'en');
  assert.match(incomplete, /Complete your Career Assessment/);
  const incompleteBm = buildPathwayAlignment(pathways[1], { status: 'NOT_COMPLETED' }, 'bm');
  assert.match(incompleteBm, /Lengkapkan Penilaian Kerjaya/);
});

test('GET /api/student/pathways returns DB pathways, catalogue counts and owner-scoped assessment without writing', async t => {
  const secret = randomUUID();
  let queriedOwner;
  const db = {
    educationPathway: {
      findMany: async () => [
        { id: 1, pathwayId: 'PW002', name: 'Matriculation', type: 'Pre-University', description: 'KPM programme' },
        { id: 2, pathwayId: 'PW004', name: 'Diploma', type: 'Vocational', description: 'Diploma route' }
      ]
    },
    programmeOffering: { findMany: async () => [
      {id: 8, programme: {id: 999999, name: 'Unclassified fixture', level: 'DIPLOMA'}}
    ] },
    assessmentAttempt: { findFirst: async ({where}) => {
      queriedOwner = where.userId;
      return null;
    } }
  };
  const app = express();
  const authenticate = (req, _res, next) => {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    req.user = { id: Number(jwt.verify(token, secret).sub), role: 'STUDENT' };
    next();
  };
  const allow = role => (req, res, next) => req.user.role === role ? next() : res.status(403).end();
  const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  registerRoadmapRoutes(app, db, authenticate, allow, asyncRoute);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));

  const token = jwt.sign({ sub: 77 }, secret);
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/student/pathways`, {
    headers: { Authorization: 'Bearer ' + token }
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.pathways.length, 2);
  assert.deepEqual(body.pathways.map(p => p.key), ['MATRICULATION', 'DIPLOMA']);
  assert.equal(body.pathways[0].source, 'DATABASE');
  assert.equal(body.pathways[0].programmeCount, 0);
  assert.equal(body.pathways[1].programmeCount, 0);
  assert.deepEqual(body.pathways[1].examples, []);
  assert.equal(queriedOwner, 77);
  assert.equal(body.careerAssessment.status, 'NOT_COMPLETED');
});
