import { previewCourseRecommendations } from './courseRecommendation.js';
import { generateCourseRoadmap, saveCourseRoadmap } from './courseRoadmap.js';
import { courseRankingEnabled } from './courseRanking.js';
import { generateUnifiedRoadmap,saveUnifiedRoadmap } from './unifiedRoadmap.js';
import {expandedEnabled} from './roadmapCandidates.js';

export const coursePreviewEnabled = (env = process.env) => env.COURSE_RECOMMENDATION_PREVIEW_ENABLED === 'true';

export function registerCourseRecommendationRoutes(app, db, authenticate, allow, asyncRoute, { enabled = coursePreviewEnabled(), activity } = {}) {
  for (const [path, operation] of [['generate', generateCourseRoadmap], ['save', saveCourseRoadmap]]) {
    app.post('/api/student/course-recommendations/' + path, authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
      res.set('Cache-Control', 'private, no-store');
      if (enabled !== true) return res.status(404).json({ code: 'COURSE_PREVIEW_DISABLED', message: 'Course workflow is not enabled.' });
      try {
        const run = req.body?.format==='unified-v1'
          ? (path==='save'?saveUnifiedRoadmap:generateUnifiedRoadmap) : operation;
        const result = await run(db, req.user.id, req.body);
        const snapshot=result.snapshot??result;
        if(path==='generate'&&snapshot.revision&&snapshot.academicEvidence?.results)
          await activity?.(req.user.id,snapshot);
        if(path==='save'&&!result.reused)await activity?.(req.user.id);
        if(req.body?.format==='unified-v1')return res.status(path==='save'&&!result.reused?201:200).json(result);
        res.status(path === 'save' && !result.reused ? 201 : 200).json(path === 'generate' ? { snapshot: result } : result);
      } catch (error) {
        if (error.code === 'P2034') return res.status(409).json({ message: 'Concurrent changes detected. Refresh and try again.' });
        if(error.code?.startsWith('COURSE_PREVIEW_'))return res.status(error.status).json({code:error.code,message:error.message});
        throw error;
      }
    }));
  }
  // Read-only capability discovery keeps navigation behind the same server flag.
  // No second Vite flag and no academic/catalogue queries are needed.
  app.get('/api/student/course-recommendations/capabilities', authenticate, allow('STUDENT'), (_req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.json({ enabled: enabled === true, ...(enabled === true && courseRankingEnabled() ? {
      experimentalRankingAvailable:true, fiveFieldAvailable:process.env.COURSE_RECOMMENDATION_MODEL==='five-field-v1',
      catalogueTree:expandedEnabled(),
      // Only explicitly configured legacy test servers use the six-stage pilot.
      // A disabled or failed local catalogue check must never activate it.
      legacyPreviewRanking:process.env.EDUPATH_LEGACY_PREVIEW_RANKING==='true' &&
        !process.env.COURSE_RECOMMENDATION_CATALOGUE_ML_ENABLED &&
        !process.env.COURSE_RECOMMENDATION_CATALOGUE_VERSION && process.env.NODE_ENV!=='production'
    } : {}) });
  });
  app.post('/api/student/course-recommendations/preview', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (enabled !== true) return res.status(404).json({ code: 'COURSE_PREVIEW_DISABLED', message: 'Course recommendation preview is not enabled.' });
    try {
      const preview = await previewCourseRecommendations(db, req.user.id, req.body);
      return res.json({ preview });
    } catch (error) {
      if (error.code?.startsWith('COURSE_PREVIEW_')) return res.status(error.status).json({ code: error.code, message: error.message });
      throw error;
    }
  }));
}
