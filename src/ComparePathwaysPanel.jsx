import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {BookmarkButton,useBookmarks} from './BookmarkButton';
import {
  BookOpen, Check, GraduationCap, Laptop, Lightbulb, Minus, Scale, Target
} from 'lucide-react';
import { api } from './api';
import { useAuth } from './auth';
import { comparePathwayProfile, pathwayDisplayName } from './pathwayCompare.js';

function PathwayGlyph({ pathway, size = 28 }) {
  const key = pathway?.key;
  if (key === 'DIPLOMA' || key === 'CERTIFICATE') {
    return <BookOpen size={size} aria-hidden="true" />;
  }
  return <GraduationCap size={size} aria-hidden="true" />;
}

export default function ComparePathwaysPanel({
  language,
  t,
  selectedField = null,
  onAssessmentLoaded
}) {
  const { token } = useAuth();
  const bookmarks=useBookmarks();
  const [params]=useSearchParams();
  const requested=params.get('pathway');
  const [pathways, setPathways] = useState([]);
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const [draftA, setDraftA] = useState('');
  const [draftB, setDraftB] = useState('');
  const [activePair, setActivePair] = useState(null);
  const [selectionError, setSelectionError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api('/student/pathways', { token })
      .then(data => {
        if (!active) return;
        const list = data.pathways || [];
        setPathways(list);
        setAssessment(data.careerAssessment || null);
        onAssessmentLoaded?.(data.careerAssessment || null);
        if (list.length >= 2) {
          const prefer = keys => list.find(p => keys.includes(p.key));
          const first = list.find(p=>p.bookmarkKey===requested) || prefer(['MATRICULATION', 'STPM', 'FOUNDATION']) || list[0];
          const second = list.find(p => p.id !== first.id && p.key === 'DIPLOMA')
            || list.find(p => p.id !== first.id)
            || null;
          setDraftA(old => (list.some(p => p.id === old) ? old : first.id));
          setDraftB(old => (list.some(p => p.id === old) && old !== (first?.id) ? old : second?.id || ''));
          if (first && second) {
            setActivePair(old => old || [first.id, second.id]);
          }
        }
      })
      .catch(e => {
        if (active) setError(e.message || t('Tidak dapat memuatkan senarai laluan.', 'Unable to load pathways.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, reload, requested]);

  function handleCompare(e) {
    e.preventDefault();
    if (!draftA || !draftB) {
      setSelectionError(t('Sila pilih kedua-dua laluan pendidikan.', 'Please select both education pathways.'));
      return;
    }
    if (draftA === draftB) {
      setSelectionError(t(
        'Sila pilih dua laluan pendidikan yang berbeza untuk membuat perbandingan.',
        'Please choose two different education pathways to compare.'
      ));
      return;
    }
    setSelectionError('');
    setActivePair([draftA, draftB]);
  }

  function changeA(value) {
    setDraftA(value);
    if (value && value === draftB) {
      setSelectionError(t(
        'Laluan A dan Laluan B mestilah berbeza.',
        'Pathway A and Pathway B must be different.'
      ));
    } else {
      setSelectionError('');
    }
  }

  function changeB(value) {
    setDraftB(value);
    if (value && value === draftA) {
      setSelectionError(t(
        'Laluan A dan Laluan B mestilah berbeza.',
        'Pathway A and Pathway B must be different.'
      ));
    } else {
      setSelectionError('');
    }
  }

  const pairItems = activePair
    ? activePair.map(id => pathways.find(p => p.id === id)).filter(Boolean)
    : [];
  const canRenderCards = pairItems.length === 2 && pairItems[0].id !== pairItems[1].id;

  return (
    <section
      id="ep-panel-compare"
      role="tabpanel"
      aria-labelledby="ep-tab-compare"
      className="ep-compare-panel"
    >
      {loading ? (
        <div className="ep-rm-panel ep-rm-state" role="status">
          {t('Memuatkan maklumat laluan pendidikan…', 'Loading education pathways…')}
        </div>
      ) : error ? (
        <div className="ep-rm-panel ep-rm-state" role="alert">
          <p>{error}</p>
          <button type="button" className="ep-rm-btn-primary" onClick={() => setReload(n => n + 1)}>
            {t('Cuba Lagi', 'Retry')}
          </button>
        </div>
      ) : pathways.length < 2 ? (
        <div className="ep-rm-panel ep-rm-state">
          <p>
            {t(
              'Sekurang-kurangnya dua laluan pendidikan aktif diperlukan dalam katalog untuk perbandingan.',
              'At least two active education pathways are required in the catalogue for comparison.'
            )}
          </p>
        </div>
      ) : (
        <>
          <form className="ep-rm-panel ep-compare-bar" onSubmit={handleCompare}>
            <div className="ep-compare-select-group">
              <span className="ep-compare-select-icon is-a" aria-hidden="true">
                <GraduationCap size={26} />
              </span>
              <label htmlFor="ep-pathway-a">{t('Laluan A', 'Pathway A')}</label>
              <select
                id="ep-pathway-a"
                value={draftA}
                onChange={e => changeA(e.target.value)}
              >
                {pathways.map(p => (
                  <option key={p.id} value={p.id} disabled={p.id === draftB}>
                    {pathwayDisplayName(p, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="ep-compare-divider" aria-hidden="true" />

            <div className="ep-compare-select-group">
              <span className="ep-compare-select-icon is-b" aria-hidden="true">
                <BookOpen size={24} />
              </span>
              <label htmlFor="ep-pathway-b">{t('Laluan B', 'Pathway B')}</label>
              <select
                id="ep-pathway-b"
                value={draftB}
                onChange={e => changeB(e.target.value)}
              >
                {pathways.map(p => (
                  <option key={p.id} value={p.id} disabled={p.id === draftA}>
                    {pathwayDisplayName(p, language)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="ep-rm-btn-primary ep-compare-submit"
              disabled={!draftA || !draftB || draftA === draftB}
            >
              <Scale size={18} aria-hidden="true" />
              <span>{t('Bandingkan', 'Compare')}</span>
            </button>
          </form>

          {selectionError && (
            <div className="ep-compare-alert" role="alert">
              {selectionError}
            </div>
          )}

          {canRenderCards && (
            <div className="ep-compare-grid">
              {pairItems.map((pathway, index) => {
                const info = comparePathwayProfile(pathway, assessment, language, selectedField);
                const rows = [
                  {
                    key: 'strengths',
                    icon: Check,
                    label: t('Kelebihan', 'Strengths'),
                    value: info.strengths
                  },
                  {
                    key: 'weaknesses',
                    icon: Minus,
                    label: t('Kelemahan', 'Weaknesses'),
                    value: info.weaknesses
                  },
                  {
                    key: 'challenges',
                    icon: Target,
                    label: t('Cabaran', 'Challenges'),
                    value: info.challenges
                  },
                  {
                    key: 'alignment',
                    icon: Laptop,
                    label: t('Padanan Minat Kerjaya', 'Career Interest Alignment'),
                    value: info.alignment
                  }
                ];

                return (
                  <article
                    key={pathway.id}
                    className={`ep-rm-panel ep-compare-card${index === 1 ? ' is-secondary' : ''}`}
                    data-compare-pathway={pathway.key}
                  >
                    <header className="ep-compare-card-head">
                      <span className={`ep-compare-card-icon${index === 1 ? ' is-b' : ' is-a'}`} aria-hidden="true">
                        <PathwayGlyph pathway={pathway} size={30} />
                      </span>
                      <div>
                        <BookmarkButton store={bookmarks} target={pathway.bookmarkKey} t={t}/>
                        <h2>{pathwayDisplayName(pathway, language)}</h2>
                        <small>
                          {pathway.type}
                          {pathway.programmeCount > 0 && (
                            <> · {pathway.programmeCount} {t('program dalam katalog', pathway.programmeCount === 1 ? 'programme in catalogue' : 'programmes in catalogue')}</>
                          )}
                        </small>
                      </div>
                    </header>

                    <div className="ep-compare-rows">
                      {rows.map(({ key, icon: RowIcon, label, value }) => (
                        <div key={key} className={`ep-compare-row is-${key}`}>
                          <div className="ep-compare-row-label">
                            <i aria-hidden="true"><RowIcon size={17} strokeWidth={2.8} /></i>
                            <span>{label}</span>
                          </div>
                          <div className="ep-compare-row-value">{value}</div>
                        </div>
                      ))}
                    </div>

                    {info.note && (
                      <p className="ep-compare-note">{info.note}</p>
                    )}

                    {pathway.examples?.length > 0 && (
                      <details className="ep-compare-examples">
                        <summary>
                          {t('Contoh program dalam katalog', 'Sample programmes in catalogue')} ({pathway.examples.length})
                        </summary>
                        <ul>
                          {pathway.examples.map(ex => (
                            <li key={ex.programmeId}>
                              <strong>{ex.name}</strong>
                              {ex.provider && <span> · {ex.provider}{ex.code ? ` · ${ex.code}` : ''}</span>}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {assessment?.status !== 'COMPLETED' && (
            <div className="ep-rm-inline-guide">
              <p>
                {t(
                  'Penilaian kerjaya belum lengkap. Anda masih boleh membandingkan laluan ini dan melengkapkan penilaian untuk melihat padanan minat kerjaya peribadi anda.',
                  'Your Career Assessment is not completed yet. You can still compare these pathways, and complete the assessment to view personalised career interest alignment.'
                )}
              </p>
              <Link className="ep-rm-btn-secondary" to="/student/career-assessment">
                {t('Buka Penilaian Kerjaya', 'Open Career Assessment')}
              </Link>
            </div>
          )}

          <footer className="ep-rm-panel ep-compare-footer">
            <div className="ep-compare-footer-copy">
              <span className="ep-compare-bulb" aria-hidden="true">
                <Lightbulb size={26} />
              </span>
              <p>
                {t(
                  'Pilih laluan yang paling sesuai dengan kekuatan pembelajaran dan matlamat kerjaya anda.',
                  'Choose the pathway that best matches your learning strengths and career goals.'
                )}
              </p>
            </div>
            <img src="/images/compare-signpost.svg" alt="" aria-hidden="true" />
          </footer>
        </>
      )}
    </section>
  );
}
