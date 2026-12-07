import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { clearProfileCache } from '../components/Profile/usePublicProfile';
import {
  loginUser,
  logoutUser,
  restoreSession,
  setSessionExpiredHandler,
  type AuthUser,
  type LoginCredentials,
} from '../services/api';
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext';

const AUTH_CHANNEL = 'remarket-auth';
// Eski sürümler kimliği localStorage'da tutuyordu. Artık hiçbir karar buna dayanmaz; kalıntıları temizle.
const LEGACY_STORAGE_KEYS = ['user_id', 'user_name'];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const applyUser = useCallback((nextUser: AuthUser | null) => {
    clearProfileCache();
    setUser(nextUser);
    setStatus(nextUser ? 'authenticated' : 'anonymous');
  }, []);

  useEffect(() => {
    let active = true;
    LEGACY_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));

    // Refresh token da geçersizse (süre doldu / iptal edildi / çalıntı tespit edildi) oturumu düşür.
    setSessionExpiredHandler(() => { if (active) applyUser(null); });

    restoreSession()
      .then((session) => { if (active) applyUser(session?.user ?? null); })
      .catch(() => { if (active) applyUser(null); });

    // Sekmeler arası senkron: bir sekmede giriş/çıkış yapılınca diğerleri sunucudan durumu yeniden okur.
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(AUTH_CHANNEL) : null;
    if (channel) {
      channel.onmessage = () => {
        restoreSession()
          .then((session) => { if (active) applyUser(session?.user ?? null); })
          .catch(() => { if (active) applyUser(null); });
      };
    }

    return () => {
      active = false;
      setSessionExpiredHandler(null);
      channel?.close();
    };
  }, [applyUser]);

  const notifyOtherTabs = useCallback(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(AUTH_CHANNEL);
    channel.postMessage('changed');
    channel.close();
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const session = await loginUser(credentials);
    applyUser(session.user);
    notifyOtherTabs();
    return session.user;
  }, [applyUser, notifyOtherTabs]);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Sunucuya ulaşılamasa bile bu cihazda oturum kapatılır.
    }
    applyUser(null);
    notifyOtherTabs();
  }, [applyUser, notifyOtherTabs]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    status,
    isAdmin: user?.role === 'admin',
    isCorporate: Boolean(user?.is_corporate),
    login,
    logout,
    replaceUser: (nextUser) => { clearProfileCache(); setUser(nextUser); },
  }), [login, logout, status, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
