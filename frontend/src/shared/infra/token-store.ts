let accessToken: string | null = null;

/**
 * Access token JWT en memoria (nunca en localStorage).
 * Al recargar la página se pierde: el AuthProvider lo restaura
 * llamando a /auth/refresh (cookie httpOnly).
 */
export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string): void {
    accessToken = token;
  },
  clear(): void {
    accessToken = null;
  },
};
