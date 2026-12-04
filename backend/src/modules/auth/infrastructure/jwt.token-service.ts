import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'crypto';
import { addDays } from 'date-fns';
import {
  AccessTokenPayload,
  NewRefreshToken,
  TokenServicePort,
} from '../application/ports/token-service.port';
import { UserRole } from '../domain/user.entity';

@Injectable()
export class JwtTokenService implements TokenServicePort {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async signAccessToken(user: { id: string; role: UserRole }): Promise<string> {
    return this.jwtService.signAsync(
      { sub: user.id, role: user.role },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: Number(this.config.get<string>('JWT_ACCESS_TTL', '900')),
      },
    );
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: string;
        role?: string;
        iat?: number;
        exp?: number;
      }>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
      if (typeof payload.sub !== 'string' || typeof payload.role !== 'string') {
        return null;
      }
      return { sub: payload.sub, role: payload.role as UserRole };
    } catch {
      return null;
    }
  }

  generateRefreshToken(): Promise<NewRefreshToken> {
    const token = randomBytes(48).toString('hex');
    const days = Number(this.config.get<string>('JWT_REFRESH_TTL_DAYS', '7'));
    return Promise.resolve({
      token,
      tokenHash: this.hashToken(token),
      expiresAt: addDays(new Date(), days),
    });
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
