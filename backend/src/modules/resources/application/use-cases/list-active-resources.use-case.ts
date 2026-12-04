import { Inject, Injectable } from '@nestjs/common';
import {
  RESOURCE_REPOSITORY,
  ResourceRepositoryPort,
} from '../../domain/resource-repository.interface';

@Injectable()
export class ListActiveResourcesUseCase {
  constructor(
    @Inject(RESOURCE_REPOSITORY)
    private readonly resources: ResourceRepositoryPort,
  ) {}

  execute() {
    return this.resources.findActive();
  }
}
