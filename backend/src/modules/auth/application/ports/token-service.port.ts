import { UserRole } from '../../domain/user.entity';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

export interface NewRefreshToken {
  token: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface TokenServicePort {
  signAccessToken(user: { id: string; role: UserRole }): Promise<string>;
  verifyAccessToken(token: string): Promise<AccessTokenPayload | null>;
  generateRefreshToken(): Promise<NewRefreshToken>;
  hashToken(token: string): string;
}

export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');
