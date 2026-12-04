import { http } from '@/shared/infra/http-client';
import type { User } from '@/shared/types/api';

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export const authService = {
  register(name: string, email: string, password: string) {
    return http<{ user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  login(email: string, password: string) {
    return http<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  refresh() {
    return http<AuthResponse>('/auth/refresh', { method: 'POST' });
  },

  logout() {
    return http<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },

  me() {
    return http<{ user: User }>('/auth/me');
  },
};
