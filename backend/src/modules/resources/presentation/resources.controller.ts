import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ListActiveResourcesUseCase } from '../application/use-cases/list-active-resources.use-case';
import { GetAvailabilityUseCase } from '../../reservations/application/use-cases/get-availability.use-case';
import { AvailabilityQueryDto } from '../../reservations/presentation/dto/availability-query.dto';

@Controller('resources')
export class ResourcesController {
  constructor(
    private readonly listActiveResources: ListActiveResourcesUseCase,
    private readonly getAvailability: GetAvailabilityUseCase,
  ) {}

  @Get()
  list() {
    return this.listActiveResources.execute();
  }

  @Get(':id/availability')
  availability(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AvailabilityQueryDto,
  ) {
    return this.getAvailability.execute(id, query.from, query.to);
  }
}
