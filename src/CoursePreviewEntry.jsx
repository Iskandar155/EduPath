import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { coursePreviewPath } from './coursePreviewModel.js';

export function useCoursePreviewCapability(token, retry = 0) {
  const [value, setValue] = useState({ loading: true, enabled: false, error: null });
  useEffect(() => {
    let active = true;
    if (!token) { setValue({ loading: false, enabled: false, error: null }); return; }
    setValue({ loading: true, enabled: false, error: null });
    api('/student/course-recommendations/capabilities', { token })
      .then(data => { if (active) setValue({ loading: false, enabled: data.enabled === true, experimentalRankingAvailable: data.experimentalRankingAvailable === true, error: null }); })
      .catch(error => { if (active) setValue({ loading: false, enabled: false, error }); });
    return () => { active = false; };
  }, [token, retry]);
  return value;
}
export function CoursePreviewLink({ enabled, mode, t }) {
  if (!enabled) return null;
  return <Link className="button outline" to={coursePreviewPath(mode)}>{mode === 'ASSESSMENT'
    ? t('Teroka kursus mengikut penilaian terkini', 'Explore courses from latest assessment')
    : t('Teroka pilihan kursus sendiri', 'Explore custom course options')}</Link>;
}
export default function CoursePreviewEntry({ mode, t }) {
  const { token } = useAuth() || {};
  const capability = useCoursePreviewCapability(token);
  return <CoursePreviewLink enabled={capability.enabled && !capability.loading} mode={mode} t={t} />;
}
