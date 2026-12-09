import { useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import StudentProgrammeView from './StudentProgrammeView';

// Both pages consume publicCourse. Roadmaps reload current facts by exact
// offering ID; saved recommendation snapshots remain untouched.
export default function StudentProgrammeCard({ course, offeringId, savedName, t = (bm,en)=>en }) {
  const { token } = useAuth();
  const [state, setState] = useState(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (course || !offeringId) return;
    let active = true;
    setState(null);
    api(`/courses/${offeringId}?view=planning`, { token }).then(result => {
      if (active) setState({ id: offeringId, course: result.course });
    }).catch(error => { if (active) setState({ id: offeringId, error: true, status:error.status }); });
    return () => { active = false; };
  }, [course, offeringId, token, reload]);
  const current = state?.id === offeringId ? state : null;
  if(!course&&!current?.course) {
    if(offeringId&&!current)return <p role="status">{t('Memuatkan maklumat program…','Loading programme information…')}</p>;
    if(!offeringId||current?.status===404)return <p className="career-notice" data-historical-programme={offeringId||'legacy'}>
      {savedName&&<strong>{savedName}. </strong>}{t('Rujukan sejarah dikekalkan. Program ini tidak tersedia dalam katalog lengkap semasa.','Historical reference preserved. This programme is not available in the current complete catalogue.')}</p>;
    return <p role="alert">{t('Maklumat program tidak dapat dimuatkan.','Programme information could not be loaded.')} <button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></p>;
  }
  return <StudentProgrammeView course={course || current?.course} savedName={savedName} t={t}
    loading={!course && Boolean(offeringId) && !current} error={!course && current?.error}
    onRetry={() => setReload(n => n + 1)}/>;
}
