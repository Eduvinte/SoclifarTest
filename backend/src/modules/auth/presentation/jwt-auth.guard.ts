import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UnauthorizedError } from '../../../shared/domain/errors';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../application/ports/user-repository.port';
import {
  TOKEN_SERVICE,
  TokenServicePort,
} from '../application/ports/token-service.port';
import { AuthenticatedRequest, IS_PUBLIC_KEY } from './decorators';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenServicePort,
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Se requiere autenticación');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const payload = await this.tokens.verifyAccessToken(token);
    if (!payload) {
      throw new UnauthorizedError('Token inválido o expirado');
    }
    // El usuario se carga de la DB: el rol vigente es el real, no el del token.
    const user = await this.users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedError('Usuario no encontrado');
    }
    request.user = user;
    return true;
  }
}
