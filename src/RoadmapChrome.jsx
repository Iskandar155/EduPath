import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark, Check, GraduationCap, Heart, Laptop, Map, Scale, SquarePen, Target, X
} from 'lucide-react';
import { ACTIVE_STUDENT_FIELDS, scopeName } from '../shared/studentScope.js';
import { api } from './api';
import AccessibleDialog from './AccessibleDialog';

export function RoadmapHero({
  tab = 'roadmap',
  interestField = null,
  interestTies = [],
  hasAssessment = false,
  onChangeInterest,
  t,
  language
}) {
  const isCompare = tab === 'compare';
  const heroImg = isCompare ? '/images/compare-crossroads.webp' : '/images/roadmap-hero.webp';
  const title = t('Peta Laluan Pendidikan', 'Education Roadmap');
  const subtitle = isCompare
    ? t(
        'Bandingkan laluan pendidikan berbeza berdasarkan kekuatan dan minat anda.',
        'Compare different education pathways based on your strengths and interests.'
      )
    : t(
        'Perjalanan pendidikan peribadi anda berdasarkan keputusan dan minat kerjaya anda.',
        'Your personalised education journey based on your results and career interest.'
      );
  const pillText = interestField
    ? scopeName(interestField, language)
    : interestTies.length > 1
      ? interestTies.map(f => scopeName(f, language)).join(' / ')
      : hasAssessment
        ? t('Pilih bidang', 'Choose a field')
        : t('Belum dinilai', 'Not assessed');

  return (
    <header className={`ep-rm-hero${isCompare ? ' is-compare' : ''}`}>
      <img src={heroImg} alt="" fetchPriority="high" />
      <div className="ep-rm-hero-copy">
        <h1>
          <span className="ep-rm-hero-icon" aria-hidden="true">
            <GraduationCap size={34} />
          </span>
          <span>{title}</span>
        </h1>
        <p>{subtitle}</p>
      </div>
      <div className="ep-rm-interest-card" aria-label={t('Minat Kerjaya Anda', 'Your Career Interest')}>
        <div className="ep-rm-interest-head">
          <Target size={19} aria-hidden="true" />
          <span>{t('Minat Kerjaya Anda', 'Your Career Interest')}</span>
        </div>
        <div className="ep-rm-interest-body">
          <span className="ep-rm-interest-art" aria-hidden="true">
            <Laptop size={28} />
          </span>
          <div className="ep-rm-interest-actions">
            <strong className="ep-rm-interest-pill" data-interest-pill>{pillText}</strong>
            {onChangeInterest && (
              <button type="button" className="ep-rm-change-interest" onClick={onChangeInterest}>
                {t('Tukar Minat', 'Change Interest')} <SquarePen size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export function RoadmapTabs({ activeTab = 'roadmap', onSelectTab, t }) {
  return (
    <nav className="ep-rm-tabs" role="tablist" aria-label={t('Bahagian peta laluan pendidikan', 'Education roadmap sections')}>
      <button
        type="button"
        role="tab"
        id="ep-tab-roadmap"
        aria-selected={activeTab === 'roadmap'}
        aria-controls="ep-panel-roadmap"
        className={`ep-rm-tab${activeTab === 'roadmap' ? ' is-active' : ''}`}
        onClick={() => onSelectTab('roadmap')}
      >
        <Map size={19} aria-hidden="true" />
        <span>{t('Peta Laluan Saya', 'My Roadmap')}</span>
      </button>
      <button
        type="button"
        role="tab"
        id="ep-tab-compare"
        aria-selected={activeTab === 'compare'}
        aria-controls="ep-panel-compare"
        className={`ep-rm-tab${activeTab === 'compare' ? ' is-active' : ''}`}
        onClick={() => onSelectTab('compare')}
      >
        <Scale size={19} aria-hidden="true" />
        <span>{t('Bandingkan Laluan', 'Compare Pathways')}</span>
      </button>
    </nav>
  );
}

export function ChangeInterestDialog({
  open,
  currentField,
  assessmentTies = [],
  onChoose,
  onClose,
  t,
  language
}) {
  const [selected, setSelected] = useState(currentField || assessmentTies[0] || ACTIVE_STUDENT_FIELDS[0]);
  useEffect(() => {
    if (open) setSelected(currentField || assessmentTies[0] || ACTIVE_STUDENT_FIELDS[0]);
  }, [open, currentField, assessmentTies]);

  if (!open) return null;
  return (
    <AccessibleDialog
      title={t('Tukar Bidang Minat', 'Change Career Interest')}
      closeLabel={t('Tutup pilihan minat', 'Close interest selector')}
      onClose={onClose}
    >
      <form
        className="ep-rm-modal-form"
        onSubmit={e => {
          e.preventDefault();
          if (selected) onChoose(selected);
        }}
      >
        <p className="ep-rm-modal-note">
          {t(
            'Pilih bidang untuk meneroka peta laluan baharu. Penilaian kerjaya dan gred Tingkatan 3 asal anda tidak akan diubah.',
            'Choose a field to explore a roadmap. Your saved Career Assessment and Form 3 grades remain unchanged.'
          )}
        </p>
        {assessmentTies.length > 0 && (
          <p className="ep-rm-modal-hint">
            {t('Minat teratas penilaian anda', 'Top interest from your assessment')}:{' '}
            <strong>{assessmentTies.map(f => scopeName(f, language)).join(' / ')}</strong>
          </p>
        )}
        <div className="ep-rm-field-grid" role="radiogroup" aria-label={t('Pilih bidang', 'Select field')}>
          {ACTIVE_STUDENT_FIELDS.map(f => {
            const isTop = assessmentTies.includes(f);
            return (
              <label key={f} className={`ep-rm-field-choice${selected === f ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="ep-interest-field"
                  value={f}
                  checked={selected === f}
                  onChange={() => setSelected(f)}
                />
                <span>{scopeName(f, language)}</span>
                {isTop && <small>{t('Minat teratas', 'Top interest')}</small>}
              </label>
            );
          })}
        </div>
        <div className="ep-rm-modal-actions">
          <button type="button" className="ep-rm-btn-secondary" onClick={onClose}>
            <X size={16} aria-hidden="true" /> {t('Batal', 'Cancel')}
          </button>
          <button type="submit" className="ep-rm-btn-primary">
            <Check size={16} aria-hidden="true" /> {t('Teroka Bidang Ini', 'Explore This Field')}
          </button>
        </div>
      </form>
    </AccessibleDialog>
  );
}

export function RoadmapFavoritesDialog({ open, universityCodes = [], token, onClose, t }) {
  const [items, setItems] = useState([]);
  const [favIds, setFavIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open || !token) return;
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    Promise.all([
      api('/universities', { token }),
      api('/student/favorites', { token })
    ])
      .then(([uniData, favData]) => {
        if (!active) return;
        const codeSet = new Set(universityCodes.map(c => String(c || '').toUpperCase()).filter(Boolean));
        const allUnis = uniData.universities || [];
        const matched = codeSet.size
          ? allUnis.filter(u => codeSet.has(String(u.universityCode || '').toUpperCase()))
          : allUnis;
        setItems(matched.length ? matched : allUnis);
        setFavIds(new Set((favData.favorites || []).map(f => f.universityId)));
      })
      .catch(e => {
        if (active) setError(e.message || t('Gagal memuatkan kegemaran.', 'Unable to load favorites.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [open, token, universityCodes.join(',')]);

  async function toggle(uni) {
    if (busyId) return;
    setBusyId(uni.id);
    setError('');
    setNotice('');
    try {
      const res = await api('/student/favorites/' + uni.id, { token, method: 'POST' });
      setFavIds(old => {
        const next = new Set(old);
        if (res.favorite) next.add(uni.id);
        else next.delete(uni.id);
        return next;
      });
      setNotice(
        res.favorite
          ? t(`${uni.universityCode} disimpan ke Kegemaran Saya.`, `${uni.universityCode} saved to My Favorites.`)
          : t(`${uni.universityCode} dibuang daripada Kegemaran Saya.`, `${uni.universityCode} removed from My Favorites.`)
      );
    } catch (e) {
      setError(e.message || t('Tidak dapat mengemas kini kegemaran.', 'Unable to update favorites.'));
    } finally {
      setBusyId(null);
    }
  }

  if (!open) return null;
  return (
    <AccessibleDialog
      title={t('Simpan Universiti ke Kegemaran', 'Save Universities to Favorites')}
      closeLabel={t('Tutup dialog kegemaran', 'Close favorites dialog')}
      onClose={onClose}
    >
      <div className="ep-rm-modal-form">
        <p className="ep-rm-modal-note">
          {t(
            'Simpan universiti daripada peta laluan ini ke senarai Kegemaran Saya untuk rujukan pantas.',
            'Save universities from this roadmap to My Favorites for quick reference.'
          )}
        </p>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="ep-rm-modal-status" role="status">{notice}</p>}
        {loading ? (
          <p role="status">{t('Memuatkan senarai universiti…', 'Loading universities…')}</p>
        ) : !items.length ? (
          <p>{t('Tiada universiti tersedia dalam peta laluan ini.', 'No universities available from this roadmap.')}</p>
        ) : (
          <ul className="ep-rm-fav-list">
            {items.map(uni => {
              const saved = favIds.has(uni.id);
              const disabled = busyId === uni.id || (!saved && !uni.programmeCount);
              return (
                <li key={uni.id}>
                  <div>
                    <strong>{uni.universityCode}</strong>
                    <span>{uni.name}</span>
                  </div>
                  <button
                    type="button"
                    className={saved ? 'ep-rm-btn-secondary' : 'ep-rm-btn-primary'}
                    disabled={disabled}
                    aria-pressed={saved}
                    onClick={() => toggle(uni)}
                  >
                    <Heart size={15} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                    {saved ? t('Disimpan', 'Saved') : t('Simpan', 'Save')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="ep-rm-modal-actions">
          <Link className="ep-rm-btn-secondary" to="/student/favorites" onClick={onClose}>
            <Bookmark size={16} aria-hidden="true" /> {t('Buka Kegemaran Saya', 'Open My Favorites')}
          </Link>
          <button type="button" className="ep-rm-btn-primary" onClick={onClose}>
            {t('Selesai', 'Done')}
          </button>
        </div>
      </div>
    </AccessibleDialog>
  );
}
