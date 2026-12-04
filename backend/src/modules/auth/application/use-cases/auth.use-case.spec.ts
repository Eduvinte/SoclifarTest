import {
  ConflictError,
  CredentialsError,
} from '../../../../shared/domain/errors';
import { User, UserRole } from '../../domain/user.entity';
import { PasswordHasherPort } from '../ports/password-hasher.port';
import { UserRepositoryPort } from '../ports/user-repository.port';
import { SessionIssuer } from '../services/session-issuer.service';
import { LoginUseCase } from './login.use-case';
import { RegisterUseCase } from './register.use-case';

const user = new User('u1', 'Ana', 'ana@demo.cl', 'hash', UserRole.USER);

describe('AuthUseCases', () => {
  describe('RegisterUseCase', () => {
    const users = {
      findByEmail: jest.fn(),
      create: jest.fn(),
    } as unknown as jest.Mocked<UserRepositoryPort>;
    const hasher = {
      hash: jest.fn(),
      compare: jest.fn(),
    } as unknown as jest.Mocked<PasswordHasherPort>;
    const useCase = new RegisterUseCase(users, hasher);

    beforeEach(() => {
      jest.clearAllMocks();
      hasher.hash.mockResolvedValue('hashed');
    });

    it('registra un usuario USER normalizando el email', async () => {
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue(user);
      await useCase.execute({
        name: 'Ana',
        email: '  ANA@demo.CL ',
        password: 'secret123',
      });
      expect(users.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'ana@demo.cl', role: UserRole.USER }),
      );
    });

    it('rechaza con 409 si el email ya existe', async () => {
      users.findByEmail.mockResolvedValue(user);
      await expect(
        useCase.execute({
          name: 'Ana',
          email: 'ana@demo.cl',
          password: 'secret123',
        }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('LoginUseCase', () => {
    const users = {
      findByEmail: jest.fn(),
    } as unknown as jest.Mocked<UserRepositoryPort>;
    const hasher = {
      hash: jest.fn(),
      compare: jest.fn(),
    } as unknown as jest.Mocked<PasswordHasherPort>;
    const sessions = {
      issue: jest.fn(),
    } as unknown as jest.Mocked<SessionIssuer>;
    const useCase = new LoginUseCase(users, hasher, sessions);

    beforeEach(() => {
      jest.clearAllMocks();
      sessions.issue.mockResolvedValue({ accessToken: 'token' } as never);
    });

    it('devuelve sesión con credenciales correctas', async () => {
      users.findByEmail.mockResolvedValue(user);
      hasher.compare.mockResolvedValue(true);
      await expect(
        useCase.execute({ email: 'ana@demo.cl', password: 'secret123' }),
      ).resolves.toEqual({
        accessToken: 'token',
      });
    });

    it('rechaza con 401 contraseña incorrecta', async () => {
      users.findByEmail.mockResolvedValue(user);
      hasher.compare.mockResolvedValue(false);
      await expect(
        useCase.execute({ email: 'ana@demo.cl', password: 'wrong' }),
      ).rejects.toThrow(CredentialsError);
    });

    it('rechaza con 401 usuario inexistente (sin revelar existencia)', async () => {
      users.findByEmail.mockResolvedValue(null);
      await expect(
        useCase.execute({ email: 'x@demo.cl', password: 'x' }),
      ).rejects.toThrow(CredentialsError);
    });
  });
});
