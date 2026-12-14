import { Inject, Injectable } from '@nestjs/common';
import { NO_SHOW_GRACE_MINUTES } from '../../domain/reservation.entity';
import { NO_SHOW_BATCH_SIZE } from '../../domain/check-in-policy';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

@Injectable()
export class MarkNoShowsUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  execute(now = new Date()) {
    const cutoff = new Date(now.getTime() - NO_SHOW_GRACE_MINUTES * 60_000);
    return this.reservations.markNoShows(cutoff, NO_SHOW_BATCH_SIZE);
  }
}
