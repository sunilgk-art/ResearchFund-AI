import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthAPI, getStoredUser, setStoredUser } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('rfp:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('rfp:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await AuthAPI.login(email, password);
    setUser(getStoredUser());
    return res;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await AuthAPI.register(payload);
    setUser(getStoredUser());
    return res;
  }, []);

  const logout = useCallback(async () => {
    await AuthAPI.logout();
    setUser(null);
  }, []);

  const refreshUser = useCallback((nextUser) => {
    const current = getStoredUser() || {};
    const merged = { ...current, ...nextUser };
    setStoredUser(merged);
    setUser(merged);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user?.token || user?.email),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
