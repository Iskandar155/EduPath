import { useSyncExternalStore } from 'react';

const key = 'edupath-assessment-language';
let fallback = 'bm';
function read() {
  try { return localStorage.getItem(key) === 'en' ? 'en' : 'bm'; } catch { return fallback; }
}
function subscribe(listener) {
  window.addEventListener('storage', listener);
  window.addEventListener('edupath-language', listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('edupath-language', listener);
  };
}
export function useEducationLanguage() {
  const language = useSyncExternalStore(subscribe, read, () => 'bm');
  function setLanguage(value) {
    fallback = value;
    try { localStorage.setItem(key, value); } catch { /* Preference storage is optional. */ }
    window.dispatchEvent(new Event('edupath-language'));
  }
  return [language, setLanguage];
}
