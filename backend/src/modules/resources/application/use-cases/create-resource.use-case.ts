import { Inject, Injectable } from '@nestjs/common';
import {
  RESOURCE_REPOSITORY,
  ResourceRepositoryPort,
} from '../../domain/resource-repository.interface';
import { CreateResourceData } from '../../domain/resource-repository.interface';

@Injectable()
export class CreateResourceUseCase {
  constructor(
    @Inject(RESOURCE_REPOSITORY)
    private readonly resources: ResourceRepositoryPort,
  ) {}

  execute(data: CreateResourceData) {
    return this.resources.create({
      name: data.name.trim(),
      type: data.type,
      site: data.site.trim(),
      description: data.description?.trim() || undefined,
    });
  }
}
