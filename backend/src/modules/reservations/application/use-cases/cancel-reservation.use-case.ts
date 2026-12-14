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
export class CancelReservationUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  async execute(userId: string, reservationId: string) {
    const reservation = await this.reservations.findById(reservationId);
    if (!reservation) {
      throw new NotFoundError('La reserva no existe');
    }
    reservation.cancel(userId, new Date());
    return this.reservations.transitionStatusWithEvent(
      reservationId,
      [ReservationStatus.CONFIRMED],
      ReservationStatus.CANCELLED,
      {
        actorUserId: userId,
        actorType: ReservationEventActorType.USER,
        eventType: ReservationEventType.CANCELLED,
      },
    );
  }
}
