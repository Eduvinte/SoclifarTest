import { Inject, Injectable } from '@nestjs/common';
import { CredentialsError } from '../../../../shared/domain/errors';
import {
  PASSWORD_HASHER,
  PasswordHasherPort,
} from '../ports/password-hasher.port';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../ports/user-repository.port';
import { AuthResult, SessionIssuer } from '../services/session-issuer.service';

export interface LoginInput {
  email: string;
  password: string;
}

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: LoginInput): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new CredentialsError('Credenciales inválidas');
    }
    const matches = await this.hasher.compare(
      input.password,
      user.passwordHash,
    );
    if (!matches) {
      throw new CredentialsError('Credenciales inválidas');
    }
    return this.sessions.issue(user);
  }
}
