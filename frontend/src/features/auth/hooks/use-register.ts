'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '../services/auth.service';

export function useRegister() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function register(name: string, email: string, password: string): Promise<boolean> {
    setPending(true);
    setError(null);
    try {
      await authService.register(name, email, password);
      router.push('/login');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta');
      return false;
    } finally {
      setPending(false);
    }
  }

  return { register, pending, error };
}
