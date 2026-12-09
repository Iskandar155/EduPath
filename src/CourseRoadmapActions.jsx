import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import CourseAnchoredJourney from './CourseAnchoredJourney';
export default function CourseRoadmapActions({ request, previewRevision, selection, t }) {
  const { token } = useAuth() || {}, lock = useRef(false);
  const [snapshot, setSnapshot] = useState(null), [saved, setSaved] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function run(save) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const result = await api('/student/course-recommendations/' + (save ? 'save' : 'generate'), { token, method: 'POST', body: { request, ...selection, revision: save ? snapshot.revision : previewRevision } });
      setSnapshot(result.snapshot); if (save) setSaved(result.id);
    } catch (e) { setError(e.status === 409 ? t('Bukti telah berubah. Muat semula pilihan kursus dan jana semula.', 'Evidence changed. Refresh course options and generate again.') : t('Operasi gagal. Cuba semula.', 'Operation failed. Please retry.')); if (e.status === 409) setSnapshot(null); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="panel career-panel">
    {error && <p role="alert">{error}</p>}
    {!saved && <button className="button" disabled={busy} onClick={() => run(false)}>{t('Jana Roadmap', 'Generate Roadmap')}</button>}
    {snapshot && <CourseAnchoredJourney snapshot={snapshot} t={t}/>}
    {snapshot && !saved && <button className="button" disabled={busy} onClick={() => run(true)}>{t('Simpan Roadmap', 'Save Roadmap')}</button>}
    {saved && <p role="status">{t('Roadmap disimpan.', 'Roadmap saved.')} <Link to={'/student/roadmap/' + saved}>{t('Lihat sejarah', 'View history')}</Link></p>}
  </section>;
}
