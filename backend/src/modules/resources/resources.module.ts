import { forwardRef, Module } from '@nestjs/common';
import { ReservationsModule } from '../reservations/reservations.module';
import { ListActiveResourcesUseCase } from './application/use-cases/list-active-resources.use-case';
import { ListAllResourcesUseCase } from './application/use-cases/list-all-resources.use-case';
import { CreateResourceUseCase } from './application/use-cases/create-resource.use-case';
import { UpdateResourceUseCase } from './application/use-cases/update-resource.use-case';
import { RESOURCE_REPOSITORY } from './domain/resource-repository.interface';
import { PrismaResourceRepository } from './infrastructure/persistence/prisma-resource.repository';
import { AdminResourcesController } from './presentation/admin-resources.controller';
import { ResourcesController } from './presentation/resources.controller';

@Module({
  imports: [forwardRef(() => ReservationsModule)],
  controllers: [ResourcesController, AdminResourcesController],
  providers: [
    ListActiveResourcesUseCase,
    ListAllResourcesUseCase,
    CreateResourceUseCase,
    UpdateResourceUseCase,
    { provide: RESOURCE_REPOSITORY, useClass: PrismaResourceRepository },
  ],
  exports: [RESOURCE_REPOSITORY],
})
export class ResourcesModule {}
