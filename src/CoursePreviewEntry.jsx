import {Highlands,Trail} from './Explorer';
import {Compass,MapPinned} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { coursePreviewPath } from './coursePreviewModel.js';

export function useCoursePreviewCapability(token, retry = 0) {
  const [value, setValue] = useState({ loading: true, enabled: false, error: null });
  useEffect(() => {
    let active = true;
    if (!token) { setValue({ loading: false, enabled: false, error: null }); return; }
    setValue({ loading: true, enabled: false, error: null });
    api('/student/course-recommendations/capabilities', { token })
      .then(data => { if (active) setValue({ loading: false, enabled: data.enabled === true, legacyPreviewRanking:data.legacyPreviewRanking===true, error: null }); })
      .catch(error => { if (active) setValue({ loading: false, enabled: false, error }); });
    return () => { active = false; };
  }, [token, retry]);
  return value;
}
export function CoursePreviewLink({ enabled, mode, t }) {
  if (!enabled) return null;
  return <Link className={mode === 'ASSESSMENT' ? 'button primary' : 'button outline'} to={coursePreviewPath(mode)}>{mode === 'ASSESSMENT'
    ? t('Daripada Penilaian Kerjaya', 'From Career Assessment')
    : t('Bina Roadmap Sendiri', 'Create Custom Roadmap')}</Link>;
}
export function CourseChoices({ t }) {
  return <section className="panel career-panel field-launch">
    <div className="launch-scene"><Highlands/><div>
    <h2>{t('Bagaimana anda ingin memilih bidang?', 'How would you like to choose your field?')}</h2>
    <p>{t('Gunakan minat tertinggi daripada penilaian lengkap terkini. Jika seri, pilih satu bidang. Anda juga boleh memilih bidang sendiri tanpa penilaian.',
      'Use your latest completed assessment and choose between any tied top interests. Or pick a field yourself without an assessment.')}</p>
    </div></div>
    <Trail t={t}/>
    <div className="launch-links">
      <div><Compass aria-hidden/><CoursePreviewLink enabled mode="ASSESSMENT" t={t}/><p>{t("Mulakan dengan minat tertinggi anda.","Start with your strongest interests.")}</p></div>
      <div><MapPinned aria-hidden/><CoursePreviewLink enabled mode="CUSTOM" t={t}/><p>{t("Pilih bidang untuk diteroka tanpa penilaian.","Pick a field to explore without an assessment.")}</p></div>
    </div>
  </section>;
}
