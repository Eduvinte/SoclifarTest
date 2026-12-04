import { tokenStore } from './token-store';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    const message =
      typeof body === 'object' && body !== null && 'message' in body
        ? String((body as { message: unknown }).message)
        : `Error HTTP ${status}`;
    super(message);
    this.name = 'ApiError';
  }
}

export class UnauthorizedError extends ApiError {}

let refreshInFlight: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) {
          return false;
        }
        const body = (await res.json()) as { accessToken: string };
        tokenStore.set(body.accessToken);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T;
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body as T;
}

async function fetchWithAuth(path: string, options: RequestInit): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = tokenStore.get();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });
}

/**
 * ÚNICA capa que toca fetch, cookies, headers y errores HTTP.
 * Ante 401 intenta refresh silencioso (cookie httpOnly) y reintenta UNA vez.
 */
export async function http<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetchWithAuth(path, options);

  if (res.status === 401) {
    const refreshed = await refreshSession();
    if (refreshed) {
      const retry = await fetchWithAuth(path, options);
      return parse<T>(retry);
    }
    tokenStore.clear();
    throw new UnauthorizedError(401, { message: 'Sesión expirada' });
  }

  return parse<T>(res);
}
