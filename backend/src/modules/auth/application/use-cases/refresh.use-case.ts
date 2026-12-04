import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedError } from '../../../../shared/domain/errors';
import {
  REFRESH_TOKEN_STORE,
  RefreshTokenStorePort,
} from '../ports/refresh-token-store.port';
import { TOKEN_SERVICE, TokenServicePort } from '../ports/token-service.port';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../ports/user-repository.port';
import { AuthResult, SessionIssuer } from '../services/session-issuer.service';

@Injectable()
export class RefreshUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    @Inject(REFRESH_TOKEN_STORE)
    private readonly refreshStore: RefreshTokenStorePort,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenServicePort,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken) {
      throw new UnauthorizedError('No hay sesión activa');
    }
    const tokenHash = this.tokens.hashToken(refreshToken);
    const record = await this.refreshStore.findByHash(tokenHash);
    const now = new Date();
    if (!record || record.revokedAt || record.expiresAt <= now) {
      throw new UnauthorizedError('Sesión expirada o inválida');
    }
    const user = await this.users.findById(record.userId);
    if (!user) {
      throw new UnauthorizedError('Sesión expirada o inválida');
    }

    // Rotación: revocar el refresh anterior ANTES de emitir el nuevo par.
    await this.refreshStore.revoke(record.id);
    return this.sessions.issue(user);
  }
}
