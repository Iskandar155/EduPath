import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken } from './api';

const AuthContext = createContext(null);
export function useAuth() { return useContext(AuthContext); }

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const clearSession = () => { localStorage.removeItem('edupath-token'); sessionStorage.removeItem('edupath-token'); setToken(null); setUser(null); };
  useEffect(() => { window.addEventListener('edupath-session-expired', clearSession); return () => window.removeEventListener('edupath-session-expired', clearSession); }, []);
  useEffect(() => {
    if (!token) { setLoading(false); setError(''); return; }
    let cancelled = false;
    setLoading(true); setError('');
    api('/auth/me', { token }).then(({ user: currentUser }) => { if (!cancelled) setUser(currentUser); }).catch((e) => { if (!cancelled) { if (e.status === 401) clearSession(); else setError(e.message); } }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, retry]);
  const value = useMemo(() => ({ token, user, loading, error, retrySession: () => setRetry((n) => n + 1), setUser, login: ({ token: nextToken, user: nextUser }, remember = false) => { localStorage.removeItem('edupath-token'); sessionStorage.removeItem('edupath-token'); (remember ? localStorage : sessionStorage).setItem('edupath-token', nextToken); setToken(nextToken); setUser(nextUser); }, logout: clearSession }), [token, user, loading, error]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

