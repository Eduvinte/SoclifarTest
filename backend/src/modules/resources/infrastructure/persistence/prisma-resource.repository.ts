import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import {
  CreateResourceData,
  ResourceRepositoryPort,
  UpdateResourceData,
} from '../../domain/resource-repository.interface';
import { Resource, ResourceType } from '../../domain/resource.entity';

const rowToDomain = (row: {
  id: string;
  name: string;
  type: string;
  site: string;
  description: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}): Resource =>
  new Resource(
    row.id,
    row.name,
    row.type as ResourceType,
    row.site,
    row.active,
    row.createdAt,
    row.updatedAt,
    row.description ?? undefined,
  );

@Injectable()
export class PrismaResourceRepository implements ResourceRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const row = await this.prisma.resource.findUnique({ where: { id } });
    return row ? rowToDomain(row) : null;
  }

  async findActive() {
    const rows = await this.prisma.resource.findMany({
      where: { active: true },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    return rows.map(rowToDomain);
  }

  async findAll() {
    const rows = await this.prisma.resource.findMany({
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    return rows.map(rowToDomain);
  }

  async create(data: CreateResourceData) {
    const row = await this.prisma.resource.create({
      data: {
        name: data.name,
        type: data.type,
        site: data.site,
        description: data.description,
      },
    });
    return rowToDomain(row);
  }

  async update(id: string, data: UpdateResourceData) {
    const row = await this.prisma.resource.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.site !== undefined ? { site: data.site } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
      },
    });
    return rowToDomain(row);
  }
}
