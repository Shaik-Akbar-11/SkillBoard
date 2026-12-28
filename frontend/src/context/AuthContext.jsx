import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { authApi, ApiError, request } from '../features/auth/auth.api.js';
import { roleHome } from '../features/auth/auth.validation.js';

export const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('checking');
  const [error, setError] = useState('');
  const sessionRef = useRef(null);
  const generation = useRef(0);
  const accept = useCallback(result => {
    if (!result?.accessToken || !result?.user || roleHome(result.user.role)==='/login' || !Number.isFinite(result.expiresIn)) throw new ApiError('Invalid sign-in response.');
    sessionRef.current = result; setSession(result); setStatus('authenticated'); setError('');
    return result;
  }, []);
  const clear = useCallback(() => { sessionRef.current = null; setSession(null); setStatus('anonymous'); setError(''); }, []);
  const restore = useCallback(async ({ initial = false } = {}) => {
    const version = generation.current;
    if (initial) { setStatus('checking'); setError(''); }
    try {
      const result = await authApi.refresh();
      if (version !== generation.current) return null;
      return accept(result);
    } catch(e) {
      if (version !== generation.current) return null;
      if (e.status===401) { clear(); return null; }
      setError(e.message || 'Could not restore session.');
      if(initial) setStatus('unavailable');
      throw e;
    }
  }, [accept, clear]);
  useEffect(() => { restore({ initial:true }).catch(()=>{}); }, [restore]);
  useEffect(() => {
    if (!session) return;
    const delay = Math.max(1000, (session.expiresIn - 60) * 1000);
    const timer = setTimeout(() => restore().catch(()=>{}), delay);
    return () => clearTimeout(timer);
  }, [session, restore]);
  const login = useCallback(async body => {
    generation.current++;
    const result = await authApi.login(body);
    const expectedRole = String(body?.role || '').trim().toUpperCase();
    if (expectedRole && result?.user?.role && result.user.role !== expectedRole) {
      await authApi.logout(result.accessToken).catch(() => {});
      const label = { STUDENT: 'Student', HOD: 'HOD', ADMIN: 'Admin' }[result.user.role] || result.user.role;
      throw new ApiError(`Use the ${label} tab to sign in with this account.`, 403);
    }
    return accept(result);
  }, [accept]);
  const logout = useCallback(async () => {
    generation.current++;
    // Do not claim logout until the server revokes the refresh session.
    await authApi.logout(sessionRef.current?.accessToken); clear();
  }, [clear]);
  const authorized = useCallback(async (path, options = {}) => {
    let active = sessionRef.current;
    try { return await request(path, { ...options, token:active?.accessToken }); }
    catch (e) {
      if (e.status !== 401) throw e;
      active = await restore();
      if (!active) throw new ApiError('Sign in again.',401);
      return request(path, { ...options, token:active.accessToken });
    }
  }, [restore]);
  const authorizedFetch = useCallback(async (path, options = {}) => {
    const baseUrl = import.meta.env?.VITE_API_URL || '/api/v1';
    const doFetch = async token => fetch(baseUrl.replace(/\/$/, '') + path, {
      ...options,
      credentials: 'include',
      headers: { ...(options.headers || {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    });
    let active = sessionRef.current;
    let res = await doFetch(active?.accessToken);
    if (res.status === 401) {
      active = await restore();
      if (!active) throw new ApiError('Sign in again.', 401);
      res = await doFetch(active.accessToken);
    }
    return res;
  }, [restore]);
  const changePassword = useCallback(async body => {
    generation.current++;
    await authApi.changePassword(body,sessionRef.current?.accessToken);
    clear();
  }, [clear]);
  return <AuthContext.Provider value={{ user:session?.user, status, error, login, logout, restore, authorized, authorizedFetch, changePassword }}>{children}</AuthContext.Provider>;
}
