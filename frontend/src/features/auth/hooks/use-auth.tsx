'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { tokenStore } from '@/shared/infra/token-store';
import type { User } from '@/shared/types/api';
import { authService } from '../services/auth.service';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  setSession: (accessToken: string, user: User) => void;
  clearSession: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  // Bootstrap: el access token vive en memoria; al recargar la página se
  // restaura la sesión con el refresh token (cookie httpOnly).
  useEffect(() => {
    let active = true;
    authService
      .refresh()
      .then((res) => {
        if (!active) {
          return;
        }
        tokenStore.set(res.accessToken);
        setUser(res.user);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!active) {
          return;
        }
        tokenStore.clear();
        setUser(null);
        setStatus('anonymous');
      });
    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback((accessToken: string, nextUser: User) => {
    tokenStore.set(accessToken);
    setUser(nextUser);
    setStatus('authenticated');
  }, []);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
      router.replace('/login');
    }
  }, [clearSession, router]);

  const value = useMemo(
    () => ({ user, status, setSession, clearSession, logout }),
    [user, status, setSession, clearSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  }
  return context;
}
