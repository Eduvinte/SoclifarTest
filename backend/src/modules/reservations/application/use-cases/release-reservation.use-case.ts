import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/errors';
import {
  ReservationEventType,
  ReservationEventActorType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

@Injectable()
export class ReleaseReservationUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  async execute(adminUserId: string, reservationId: string) {
    const reservation = await this.reservations.findById(reservationId);
    if (!reservation) {
      throw new NotFoundError('La reserva no existe');
    }
    reservation.release();
    return this.reservations.transitionStatusWithEvent(
      reservationId,
      [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN],
      ReservationStatus.RELEASED,
      {
        actorUserId: adminUserId,
        actorType: ReservationEventActorType.USER,
        eventType: ReservationEventType.RELEASED,
      },
    );
  }
}
