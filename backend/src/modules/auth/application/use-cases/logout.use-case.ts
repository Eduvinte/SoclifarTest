import { Inject, Injectable } from '@nestjs/common';
import {
  REFRESH_TOKEN_STORE,
  RefreshTokenStorePort,
} from '../ports/refresh-token-store.port';
import { TOKEN_SERVICE, TokenServicePort } from '../ports/token-service.port';

@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_STORE)
    private readonly refreshStore: RefreshTokenStorePort,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenServicePort,
  ) {}

  async execute(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }
    const record = await this.refreshStore.findByHash(
      this.tokens.hashToken(refreshToken),
    );
    if (record && !record.revokedAt) {
      await this.refreshStore.revoke(record.id);
    }
  }
}
