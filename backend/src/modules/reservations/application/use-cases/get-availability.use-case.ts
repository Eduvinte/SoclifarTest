import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/errors';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';
import {
  RESOURCE_REPOSITORY,
  ResourceRepositoryPort,
} from '../../../resources/domain/resource-repository.interface';

@Injectable()
export class GetAvailabilityUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
    @Inject(RESOURCE_REPOSITORY)
    private readonly resources: ResourceRepositoryPort,
  ) {}

  async execute(resourceId: string, from: Date, to: Date) {
    const resource = await this.resources.findById(resourceId);
    if (!resource || !resource.active) {
      throw new NotFoundError('El recurso no existe');
    }
    const busyIntervals = await this.reservations.findBusyIntervals(
      resourceId,
      from,
      to,
    );
    return {
      resource: {
        id: resource.id,
        name: resource.name,
        type: resource.type,
        site: resource.site,
      },
      from,
      to,
      busyIntervals,
    };
  }
}
