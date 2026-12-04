import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { User, UserRole } from '../domain/user.entity';
import {
  CreateUserData,
  UserRepositoryPort,
} from '../application/ports/user-repository.port';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

const roleToPrisma = (role: UserRole): Role =>
  role === UserRole.ADMIN ? Role.ADMIN : Role.USER;

@Injectable()
export class PrismaUserRepository implements UserRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(row: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): User {
    return new User(
      row.id,
      row.name,
      row.email,
      row.passwordHash,
      row.role === Role.ADMIN ? UserRole.ADMIN : UserRole.USER,
    );
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { email } });
    return row ? this.toDomain(row) : null;
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async create(data: CreateUserData): Promise<User> {
    const row = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: roleToPrisma(data.role),
      },
    });
    return this.toDomain(row);
  }
}
