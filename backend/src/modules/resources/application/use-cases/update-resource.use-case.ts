import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/errors';
import {
  RESOURCE_REPOSITORY,
  ResourceRepositoryPort,
  UpdateResourceData,
} from '../../domain/resource-repository.interface';

@Injectable()
export class UpdateResourceUseCase {
  constructor(
    @Inject(RESOURCE_REPOSITORY)
    private readonly resources: ResourceRepositoryPort,
  ) {}

  async execute(id: string, data: UpdateResourceData) {
    const existing = await this.resources.findById(id);
    if (!existing) {
      throw new NotFoundError('El recurso no existe');
    }
    const update: UpdateResourceData = {};
    if (data.name !== undefined) {
      update.name = data.name.trim();
    }
    if (data.type !== undefined) {
      update.type = data.type;
    }
    if (data.site !== undefined) {
      update.site = data.site.trim();
    }
    if (data.description !== undefined) {
      update.description = data.description.trim() || undefined;
    }
    if (data.active !== undefined) {
      update.active = data.active;
    }
    return this.resources.update(id, update);
  }
}
