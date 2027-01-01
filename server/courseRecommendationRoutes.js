import { previewCourseRecommendations } from './courseRecommendation.js';
import { generateCourseRoadmap, saveCourseRoadmap } from './courseRoadmap.js';
import { createDeepSeek } from './deepseek.js';
import { generateUnifiedRoadmap,saveUnifiedRoadmap } from './unifiedRoadmap.js';

export const coursePreviewEnabled = (env = process.env) => env.COURSE_RECOMMENDATION_PREVIEW_ENABLED === 'true';

export function registerCourseRecommendationRoutes(app, db, authenticate, allow, asyncRoute, { enabled = coursePreviewEnabled(), activity,bridge } = {}) {
  const engine=createDeepSeek({bridge});
  for (const [path, operation] of [['generate', generateCourseRoadmap], ['save', saveCourseRoadmap]]) {
    app.post('/api/student/course-recommendations/' + path, authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
      res.set('Cache-Control', 'private, no-store');
      // The student planner is independent of the legacy preview. Turning
      // preview off must not open a new path to external inference.
      const unified=req.body?.format==='unified-v1';
      if (!unified && enabled !== true) return res.status(404).json({ code: 'COURSE_PREVIEW_DISABLED', message: 'Course workflow is not enabled.' });
      try {
        if(req.body?.request?.experimentalRanking===true)return res.status(422).json({message:'Legacy ranking is unavailable.'});
        const result = unified
          ? await (path==='save'?saveUnifiedRoadmap:generateUnifiedRoadmap)(db,req.user.id,req.body,
            enabled === true ? await engine.forStudent(db,req.user) : null)
          : await operation(db,req.user.id,req.body);
        const snapshot=result.snapshot??result;
        if(path==='generate'&&snapshot.revision&&snapshot.academicEvidence?.results)
          await activity?.(req.user.id,snapshot);
        if(path==='save'&&!result.reused)await activity?.(req.user.id);
        if(req.body?.format==='unified-v1')return res.status(path==='save'&&!result.reused?201:200).json(result);
        res.status(path === 'save' && !result.reused ? 201 : 200).json(path === 'generate' ? { snapshot: result } : result);
      } catch (error) {
        if(error.code?.startsWith('AI_'))return res.status(error.status).json({code:error.code,message:'Recommendation unavailable.'});
        if (error.code === 'P2034') return res.status(409).json({ message: 'Concurrent changes detected. Refresh and try again.' });
        if(error.code?.startsWith('COURSE_PREVIEW_'))return res.status(error.status).json({code:error.code,message:error.message});
        throw error;
      }
    }));
  }
  // Capability discovery is only for the separate legacy course preview.
  // No second Vite flag and no academic/catalogue queries are needed.
  app.get('/api/student/course-recommendations/capabilities', authenticate, allow('STUDENT'), (_req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.json({enabled:enabled===true});
  });
  app.post('/api/student/course-recommendations/preview', authenticate, allow('STUDENT'), asyncRoute(async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (enabled !== true) return res.status(404).json({ code: 'COURSE_PREVIEW_DISABLED', message: 'Course recommendation preview is not enabled.' });
    try {
      if(req.body?.experimentalRanking===true)return res.status(422).json({message:'Legacy ranking is unavailable.'});
      const preview = await previewCourseRecommendations(db, req.user.id, req.body);
      return res.json({ preview });
    } catch (error) {
      if (error.code?.startsWith('COURSE_PREVIEW_')) return res.status(error.status).json({ code: error.code, message: error.message });
      throw error;
    }
  }));
}
