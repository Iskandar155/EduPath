import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken } from './api';
import { useEducationLanguage } from './useEducationLanguage';

const AuthContext = createContext(null);
export function useAuth() { return useContext(AuthContext); }

export function AuthProvider({ children }) {
  const [language] = useEducationLanguage();
  const [token, setToken] = useState(getToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const rotated = useRef(null);
  const clearSession = () => {
    for (const store of [localStorage, sessionStorage]) {
      if (store.getItem('edupath-token') === token) store.removeItem('edupath-token');
    }
    setToken(null); setUser(null);
  };
  const rotateToken = next => {
    const store = sessionStorage.getItem('edupath-token') === token ? sessionStorage : localStorage;
    if (!next || !token || store.getItem('edupath-token') !== token) return;
    store.setItem('edupath-token', next);
    rotated.current = next;
    setToken(next);
  };
  useEffect(() => {
    const expire = event => { if (event.detail(token) && !rotated.current) clearSession(); };
    window.addEventListener('edupath-session-expired', expire);
    return () => window.removeEventListener('edupath-session-expired', expire);
  }, [token]);
  useEffect(() => {
    if (!token) { setLoading(false); setError(''); return; }
    if (rotated.current === token) { rotated.current = null; return; }
    let cancelled = false;
    setLoading(true); setError('');
    api('/auth/me', { token }).then(({ user: currentUser }) => { if (!cancelled) setUser(currentUser); }).catch((e) => { if (!cancelled) { if (e.status === 401) clearSession(); else setError(e.message); } }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, retry]);
  const logout = async () => {
    // Always clear this browser, including offline. Never clear another login
    // sharing localStorage, or report a network failure as remote revocation.
    clearSession();
    if (!token) return;
    try {
      const result = await api('/auth/logout', {token, method:'POST', signal:AbortSignal.timeout(10000)});
      if (result !== null) throw new Error('Unexpected logout response');
    } catch (failure) {
      if (failure.status !== 401) window.alert(language === 'bm'
        ? 'Anda telah log keluar pada pelayar ini. Pelayan tidak dapat mengesahkan penamatan sesi. Tukar kata laluan apabila talian pulih jika perlu.'
        : 'Signed out in this browser. The server could not confirm session revocation. If needed, change your password when connected.');
    }
  };
  const value = useMemo(() => ({ token, user, loading, error, retrySession: () => setRetry((n) => n + 1), setUser, login: ({ token: nextToken, user: nextUser }, remember = false) => { localStorage.removeItem('edupath-token'); sessionStorage.removeItem('edupath-token'); (remember ? localStorage : sessionStorage).setItem('edupath-token', nextToken); setToken(nextToken); setUser(nextUser); }, logout }), [token, user, loading, error, language]);
  return <AuthContext.Provider value={{...value, rotateToken}}>{children}</AuthContext.Provider>;
}

