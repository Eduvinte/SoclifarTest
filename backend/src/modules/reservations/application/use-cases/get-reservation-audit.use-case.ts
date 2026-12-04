import { Inject, Injectable } from '@nestjs/common';
import { ReservationEventType } from '../../domain/reservation.entity';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

@Injectable()
export class GetReservationAuditUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  execute(eventType?: ReservationEventType) {
    return this.reservations.findEvents(eventType ? { eventType } : {});
  }
}
