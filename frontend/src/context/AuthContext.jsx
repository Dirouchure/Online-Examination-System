import { createContext, useContext, useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from '../api/client';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { setTheme, setVideoBackground } = useTheme();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  function syncUserPreferences(u) {
    if (!u || !u.preferences) return;
    if (u.preferences.theme) setTheme(u.preferences.theme);
    if (u.preferences.videoBackground !== undefined) {
      setVideoBackground(Boolean(u.preferences.videoBackground));
    }
  }

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    authApi
      .me()
      .then((res) => {
        setUser(res.user);
        syncUserPreferences(res.user);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await authApi.login({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    syncUserPreferences(res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await authApi.register(payload);
    setStoredToken(res.token);
    setUser(res.user);
    syncUserPreferences(res.user);
    return res.user;
  }

  async function updateUserProfile(payload) {
    const res = await authApi.updateProfile(payload);
    setUser(res.user);
    syncUserPreferences(res.user);
    return res.user;
  }

  function logout() {
    setStoredToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateUserProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
