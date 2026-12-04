import { Inject, Injectable } from '@nestjs/common';
import { User, UserRole } from '../../domain/user.entity';
import {
  REFRESH_TOKEN_STORE,
  RefreshTokenStorePort,
} from '../ports/refresh-token-store.port';
import { TOKEN_SERVICE, TokenServicePort } from '../ports/token-service.port';

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: { id: string; name: string; email: string; role: UserRole };
}

@Injectable()
export class SessionIssuer {
  constructor(
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenServicePort,
    @Inject(REFRESH_TOKEN_STORE)
    private readonly refreshStore: RefreshTokenStorePort,
  ) {}

  async issue(user: User): Promise<AuthResult> {
    const accessToken = await this.tokens.signAccessToken(user);
    const refresh = await this.tokens.generateRefreshToken();
    await this.refreshStore.save(user.id, refresh.tokenHash, refresh.expiresAt);
    return {
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      user: user.toSafe(),
    };
  }
}
