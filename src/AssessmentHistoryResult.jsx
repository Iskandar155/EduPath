import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {supportedSubfields} from '../shared/studentScope.js';
import StudentScopeNotice from './StudentScopeNotice';
import { CATEGORY_NAMES } from '../shared/assessment.js';

export function historyCategoryName(category, language) {
  if (category === 'CREATIVE') return language === 'bm' ? 'Reka Bentuk Kreatif' : 'Creative Design';
  return CATEGORY_NAMES[category]?.[language] || (language === 'bm' ? 'Tidak direkodkan' : 'Not recorded');
}

export default function AssessmentHistoryResult({ result, language, heading }) {
  const t = (bm, en) => language === 'bm' ? bm : en;
  const text = (value) => typeof value?.[language] === 'string' && value[language].trim() ? value[language] : null;
  const name = (category) => historyCategoryName(category, language);
  const date = result.assessmentDate && !Number.isNaN(Date.parse(result.assessmentDate))
    ? new Date(result.assessmentDate).toLocaleString(language === 'bm' ? 'ms-MY' : 'en-MY')
    : t('Tidak direkodkan', 'Not recorded');
  return <div className="assessment-history-result">{result.primary&&!supportedSubfields(result.primary).length&&<StudentScopeNotice historical/>}
    <section className="panel career-panel">
      <h2 tabIndex="-1" ref={heading}>{t('Ringkasan Penilaian', 'Assessment Overview')}</h2>
      <dl className="history-overview">
        <div><dt>{t('Tarikh Penilaian', 'Assessment Date')}</dt><dd>{date}</dd></div>
        <div><dt>{t('Nombor Percubaan', 'Assessment Attempt Number')}</dt><dd>{result.attemptNumber}</dd></div>
        <div><dt>{t('Bidang Minat Utama', 'Primary Field of Interest')}</dt><dd>{name(result.primary)}</dd></div>
        <div><dt>{t('Bidang Minat Kedua', 'Secondary Field of Interest')}</dt><dd>{result.secondary ? name(result.secondary) : result.secondaryRecorded ? t('Tiada minat kedua dinyatakan', 'No secondary interest expressed') : t('Tidak direkodkan', 'Not recorded')}</dd></div>
      </dl>
    </section>
    <section className="panel career-panel">
      <h2>{t('Taburan Minat', 'Interest Distribution')}</h2>
      <p>{t('Ini ialah skor asal yang disimpan untuk percubaan ini. Peratusan menerangkan taburan minat, bukan ukuran kemahiran objektif.', 'These are the original scores saved for this attempt. Percentages describe interest distribution, not objective skill measurements.')}</p>
      <div className="career-chart" aria-label={t('Carta taburan minat', 'Interest distribution chart')}>
        {result.distribution.map((row) => <div className="career-bar-row" key={row.category}>
          <div><span>{name(row.category)} {row.tied ? t('(seri)', '(tie)') : ''}</span><strong>{row.percentage === null ? t('Tidak direkodkan', 'Not recorded') : `${row.percentage}%`}</strong></div>
          {row.percentage !== null && <progress max="100" value={row.percentage} aria-label={name(row.category)} />}
          {row.score !== null && <small>{t('Skor tersimpan', 'Saved score')}: {row.score}</small>}
        </div>)}
      </div>
    </section>
    <section className="panel career-panel">
      <h2>{t('Kekuatan Diri Berdasarkan Penilaian Kendiri', 'Self-Reported Strengths')}</h2>
      <p>{t('Pilihan kendiri daripada soalan 4–7, bukan keputusan ujian kemahiran objektif.', 'Self-reported selections from questions 4–7, not objective skill test results.')}</p>
      {result.skills.length ? <ul className="career-skills">{result.skills.map((skill, i) => <li key={skill.answerId || i}>{text(skill.text) || t('Terjemahan kemahiran tersimpan tidak tersedia.', 'The saved skill translation is unavailable.')}</li>)}</ul>
        : <p>{result.skillsAvailable ? t('Tiada kekuatan kendiri direkodkan.', 'No self-reported strengths recorded.') : t('Rekod kekuatan kendiri untuk percubaan ini tidak tersedia.', 'Saved strengths for this attempt are unavailable.')}</p>}
    </section>
    <section className="panel career-panel">
      <h2>{t('Jawapan Penilaian', 'Assessment Answers')}</h2>
      {result.questionSource === 'archive' && <p>{t('Teks soalan dan pilihan dipaparkan daripada arkib penilaian terdahulu; skor dan jawapan diambil daripada percubaan tersimpan.', 'Question and option text comes from the previous assessment archive; scores and selections come from the saved attempt.')}</p>}
      {result.questions.map((q, index) => <article className="career-review" key={q.id}>
        <h3>{t('Soalan', 'Question')} {index + 1}: {text(q.text) || t('Teks soalan sejarah tidak tersedia.', 'Historical question text is unavailable.')}</h3>
        {q.selectedAnswers.length ? <ul>{q.selectedAnswers.map((answer, i) => <li key={`${answer.id}-${i}`}>{text(answer.text) || <>{t('Teks jawapan sejarah tidak tersedia.', 'Historical answer text is unavailable.')} ({answer.id})</>}</li>)}</ul>
          : <p>{t('Jawapan bagi soalan ini tidak tersedia dalam rekod percubaan.', 'Answers for this question are unavailable in the saved attempt.')}</p>}
      </article>)}
    </section>
    <div className="career-actions"><Link className="btn button outline" to="/student/career-assessment#assessment-history"><ArrowLeft size={18} />{t('Kembali ke Sejarah Penilaian', 'Back to Assessment History')}</Link></div>
  </div>;
}
