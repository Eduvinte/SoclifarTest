import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/errors';
import {
  ReservationEventActorType,
  ReservationEventType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

@Injectable()
export class CheckInReservationUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  async execute(userId: string, reservationId: string, now = new Date()) {
    const reservation = await this.reservations.findById(reservationId);
    if (!reservation) {
      throw new NotFoundError('La reserva no existe');
    }
    reservation.checkIn(userId, now);
    return this.reservations.transitionStatusWithEvent(
      reservationId,
      [ReservationStatus.CONFIRMED],
      ReservationStatus.CHECKED_IN,
      {
        actorUserId: userId,
        actorType: ReservationEventActorType.USER,
        eventType: ReservationEventType.CHECKED_IN,
        details: { checkedInAt: now.toISOString() },
      },
    );
  }
}
