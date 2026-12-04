'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './use-auth';
import { authService } from '../services/auth.service';

export function useLogin() {
  const { setSession } = useAuth();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login(email: string, password: string): Promise<boolean> {
    setPending(true);
    setError(null);
    try {
      const res = await authService.login(email, password);
      setSession(res.accessToken, res.user);
      router.push('/');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
      return false;
    } finally {
      setPending(false);
    }
  }

  return { login, pending, error };
}
