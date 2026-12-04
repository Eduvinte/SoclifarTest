import { Inject, Injectable } from '@nestjs/common';
import { ReservationStatus } from '../../domain/reservation.entity';
import {
  ReservationFilter,
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

export interface AdminReservationsInput {
  resourceId?: string;
  status?: ReservationStatus;
  from?: Date;
  to?: Date;
}

@Injectable()
export class GetAdminReservationsUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  execute(input: AdminReservationsInput) {
    const filter: ReservationFilter = {};
    if (input.resourceId) {
      filter.resourceId = input.resourceId;
    }
    if (input.status) {
      filter.status = input.status;
    }
    if (input.from) {
      filter.from = input.from;
    }
    if (input.to) {
      filter.to = input.to;
    }
    return this.reservations.findAll(filter);
  }
}
