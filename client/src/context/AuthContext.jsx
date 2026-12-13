import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // While a stored token is being checked we don't know yet whether the user is logged in.
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Set when the stored token couldn't be checked because the server was unreachable.
  // We keep the token in that case: being offline shouldn't log the user out.
  const [sessionError, setSessionError] = useState('');

  const restoreSession = useCallback(() => {
    if (!tokenStore.get()) return;
    setChecking(true);
    setSessionError('');
    api
      .me()
      .then(({ user }) => setUser(user))
      .catch((err) => (err.status === 401 ? logout() : setSessionError(err.message)))
      .finally(() => setChecking(false));
  }, [logout]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    restoreSession();
  }, [logout, restoreSession]);

  const handleAuth = useCallback(({ token, user }) => {
    tokenStore.set(token);
    setUser(user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      checking,
      sessionError,
      retrySession: restoreSession,
      login: async (creds) => handleAuth(await api.login(creds)),
      register: async (data) => handleAuth(await api.register(data)),
      logout,
    }),
    [user, checking, sessionError, restoreSession, handleAuth, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
